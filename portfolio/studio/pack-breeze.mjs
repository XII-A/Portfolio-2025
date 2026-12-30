// Offline only. Pack the clean room into RGB and the moving surfaces' coverage into alpha.
// The base photograph already contains all of the folds, fine leaf veins and reflected light.
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import sharp from 'sharp'

const studio = fileURLToPath(new URL('.', import.meta.url))
const input = resolve(process.argv[2] ?? resolve(studio, 'output'))
const output = resolve(process.argv[3] ?? resolve(studio, '../public/room'))

// Recover the transmitted part of high-contrast edges (the oak sill in particular).
// The coverage pass is linear, while both photographs have the AgX display curve.
// Fit the change of the veiled brightness against the clear one along the pleat.
function opacity(original, clear, i, stride, density) {
    let sum = 0,
        back = 0,
        square = 0,
        product = 0,
        count = 0
    const start = Math.max(i % stride, i - 13 * stride)
    const limit = Math.min(original.length - 1, i + 13 * stride)
    for (let p = start; p <= limit; p += stride) {
        const a = original[p],
            b = clear[p]
        sum += a
        back += b
        square += b * b
        product += a * b
        count++
    }
    const variance = (square - (back * back) / count) / count
    const covariance = (product - (sum * back) / count) / count
    const expected = (1 - density) * Math.min(1, (258 - original[i]) / (258 - clear[i]))
    const transmission = (covariance + 155 * expected) / (variance + 155)
    const reflected = (sum - transmission * back) / count
    const delta = original[i] - reflected - transmission * clear[i]
    // Constrain the fitted foreground at the sill's narrow specular highlights.
    const correction = (delta * clear[i]) / (clear[i] ** 2 + 1200)
    const confidence = variance / (variance + 280)
    return Math.max(0.2, Math.min(1, 1 - transmission - correction * confidence))
}

// Keep the neutral value exact where only the render noise changed.
function shadowDelta(a, b) {
    const diff = a - b
    return Math.abs(diff) < 4 ? 128 : Math.max(0, Math.min(255, 128 + diff))
}

for (const [name, file, width, height, left, bottom] of [
    ['landscape', 'breeze', 2000, 1125, 800, 1125],
    ['portrait', 'breeze-tall', 900, 1440, 135, 1080]
]) {
    const region = { left, top: 0, width: width - left, height: bottom }
    const layer = (pass) =>
        sharp(resolve(input, name + '-' + pass + '.png'))
            .resize(width, height)
            .extract(region)
    const coverage = await layer('coverage').blur(1.35).extractChannel(1).raw().toBuffer()
    // Keep a two-pixel skirt of clean colour around each silhouette. This prevents
    // a dark fringe from bilinear filtering against transparent black.
    const skirt = await layer('coverage').blur(2.65).extractChannel(1).raw().toBuffer()
    const still = resolve(output, file.replace('breeze', 'first-light') + '.webp')
    const original = await sharp(still).resize(width, height).extract(region).greyscale().raw().toBuffer()
    const clear = await layer('behind').greyscale().raw().toBuffer()
    for (let i = 0; i < coverage.length; ++i) {
        const x = left + (i % region.width)
        const cloth = name === 'landscape' ? x < 1210 || x > 1660 : x < 474 || x > 829
        const m = Math.max(0, (coverage[i] - 15) / 240)
        const density = m > 0.12 && cloth ? opacity(original, clear, i, region.width, m) : Math.min(1, m * 1.16)
        coverage[i] = skirt[i] < 28 ? 0 : 32 + Math.round(density * 14) * 15
    }
    const rgb = await layer('behind').removeAlpha().raw().toBuffer()
    const { width: w, height: h } = region
    // Store three successive changes of sun intensity in the empty area
    // between the panels. A neutral border keeps the mipmaps free of seams.
    const sun = await Promise.all(
        [0, 1, 2, 3].map((n) =>
            layer('sun-' + n)
                .blur(1.2)
                .greyscale()
                .raw()
                .toBuffer()
        )
    )
    const [x0, y0, x1, y1, scale] = name === 'portrait' ? [316, 335, 540, 410, 1.5] : [958, 634, 1240, 751, 1.25]
    for (let y = Math.floor(y0 * scale) - 4; y < y1 * scale + 4; y++) {
        for (let x = Math.floor(x0 * scale) - 4; x < x1 * scale + 4; x++) {
            const i = y * w + x - left
            if (coverage[i]) throw new Error('The shadow overlaps a moving surface')
            coverage[i] = 32
            for (let j = 0; j < 3; j++) {
                rgb[3 * i + j] = shadowDelta(sun[j + 1][i], sun[j][i])
            }
        }
    }
    // The empty pane between the ivy clusters stores three projections of
    // scattered sunlight. Alpha 32 leaves the room behind each tile unchanged.
    const tall = name === 'portrait'
    const [tx, ty, tw, th] = tall ? [354, 650, 200, 400] : [452, 275, 256, 256]
    for (const [channel, pass] of ['volume', 'offset-45', 'offset--45'].entries()) {
        const scatter = await sharp(resolve(input, name + '-' + pass + '.png'))
            .extract({ left: 0, top: 0, width: tall ? 280 : 450, height: tall ? 640 : 450 })
            .resize(tw, th, { fit: 'fill' })
            .removeAlpha()
            .blur(2.2)
            .raw()
            .toBuffer()
        for (let y = 0; y < th; y++) {
            for (let x = 0; x < tw; x++) {
                const i = (ty + y) * w + tx + x
                if (!channel && coverage[i]) throw new Error('Light field overlaps foreground')
                const k = (y * tw + x) * 3
                const flux = Math.hypot(scatter[k], scatter[k + 1], scatter[k + 2])
                rgb[3 * i + channel] = Math.min(255, Math.round(flux * (tall ? 1.25 : 2)))
                coverage[i] = 32
            }
        }
    }
    // The upper gap in the portrait view holds three shadow changes relative
    // to the still floor. Keep the wood itself out of the moving texture.
    if (tall) {
        const patch = { left: 0, top: 692, width: 224, height: 244 }
        const floor = await Promise.all(
            [0, 15, -15, -30].map((mm) =>
                sharp(resolve(input, name + '-floor-' + mm + '.png'))
                    .extract(patch)
                    .blur(1.6)
                    .greyscale()
                    .raw()
                    .toBuffer()
            )
        )
        // Leave one WebP block of neutral values around the patch. Chroma
        // from the transparent area would otherwise tint the first texels.
        for (let y = -16; y < patch.height + 16; y++) {
            for (let x = -16; x < patch.width + 16; x++) {
                const i = (48 + y) * w + 320 + x
                const inBounds = y >= 0 && y < patch.height && x < patch.width
                const k = y * patch.width + Math.max(x, 0)
                if (coverage[i]) throw new Error('Floor shadow overlaps foreground')
                coverage[i] = 32
                for (let j = 0; j < 3; j++) rgb[3 * i + j] = inBounds ? shadowDelta(floor[j + 1][k], floor[0][k]) : 128
            }
        }
    }
    const image = sharp(rgb, { raw: { width: w, height: h, channels: 3 } })
    const info = await image
        .joinChannel(coverage, { raw: { width: w, height: h, channels: 1 } })
        .webp({ quality: 85, alphaQuality: 100, effort: 6, smartSubsample: true })
        .toFile(resolve(output, file + '.webp'))
    console.log(file, w, h, info.size)
}
