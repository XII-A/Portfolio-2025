// Offline only. Paint, light on the surface, and light in the air all use the
// same camera crop. Text remains native and can be edited without a new bake.
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import sharp from 'sharp'

const studio = fileURLToPath(new URL('.', import.meta.url))
const input = resolve(process.argv[2] ?? resolve(studio, 'output'))
const output = resolve(process.argv[3] ?? resolve(studio, '../public/room'))
const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x))
function smooth(a, b, x) {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}

// Bilinear sample on the orthographic receiver, seen from the window side.
function read(map, x, y) {
    if (x < 0 || y < 0 || x >= 639 || y >= 895) return 0
    const left = Math.floor(x)
    const top = Math.floor(y)
    const i = left + 640 * top
    const u = x - left
    const v = y - top
    const a = map[i] * (1 - u) + map[i + 1] * u
    const b = map[i + 640] * (1 - u) + map[i + 641] * u
    return (a * (1 - v) + b * v) / 244
}

for (const tall of [false, true]) {
    const name = tall ? 'portrait' : 'landscape'
    const suffix = tall ? '-tall' : ''
    const width = tall ? 600 : 1600
    const height = tall ? 960 : 900
    const raw = { width, height, channels: 3 }
    const pass = (layer) => sharp(resolve(input, name + '-' + layer + '.png'))
    const paint = () => pass('paint').resize(width, height).greyscale()
    const relief = await paint().raw().toBuffer()
    const local = await paint().blur(6).raw().toBuffer()
    const beams = await pass('volume').resize(width, height).removeAlpha().blur(10).raw().toBuffer()
    const poses = await Promise.all(
        [0, 1, 2, 3].map(async (pose) => {
            const map = () => pass('sunprint-' + pose).greyscale()
            const sharpEdge = await map().blur(2.4).raw().toBuffer()
            const diffuse = await map().blur(8).raw().toBuffer()
            const halo = await map().blur(32).raw().toBuffer()
            return (x, y) => 0.66 * read(sharpEdge, x, y) + 0.25 * read(diffuse, x, y) + 0.18 * read(halo, x, y)
        })
    )
    const wash = Buffer.alloc(width * height * 3)
    const sun = Buffer.alloc(wash.length)
    const changes = 3 * (tall ? (-height * width) / 2 : width / 2)
    for (let k = 0; k < relief.length; k++) {
        const x = k % width,
            y = Math.floor(k / width),
            i = 3 * k
        const inLight = tall ? y >= height / 2 : x < width / 2
        // Angle the projection along the existing shafts. In portrait it falls
        // down from the sill instead of crossing the wall from the right.
        const dx = x - (tall ? 427 : 410)
        const dy = y - (tall ? 700 : 336)
        const u = 640 * (0.5 - (tall ? (dx + 0.42 * dy) / 889 : (dx + 0.14 * dy) / 1660))
        const v = 896 * (0.5 + (tall ? (dy + 0.18 * dx) / 514 : (dy + 0.68 * dx) / 910))
        const falloff = tall
            ? smooth(502, 560, y) * smooth(904, 764, y)
            : smooth(0, 129, x) * smooth(720, 535, x) * smooth(-65, 143, y) * smooth(852, 532, y)
        const grain = clamp((relief[k] - local[k]) / (tall ? 14 : 24), -1, 1)
        const exposure = falloff * (tall ? 78 : 91) * (1 + 0.15 * grain)
        const light = falloff ? poses[0](u, v) : 0

        // One half of the image is also the no-motion fallback. The other
        // holds the changes between successive poses, one per channel.
        if (inLight) {
            sun[i] = Math.round(light * exposure)
            sun[i + 1] = Math.round(0.747 * light * exposure)
            sun[i + 2] = Math.round(0.482 * light * exposure)
            let previous = light
            for (let pose = 1; pose < poses.length; pose++) {
                const next = falloff ? poses[pose](u, v) : 0
                sun[i + changes + pose - 1] = clamp(Math.round(128 + (next - previous) * exposure * 2), 0, 255)
                previous = next
            }
        }
        // Pigment follows the pores of the plaster. Keep a little diffuse
        // light in deep shade so the small type remains readable there.
        const shaft = clamp(Math.hypot(beams[i], beams[i + 1], beams[i + 2]) / (tall ? 84 : 65))
        const edge = tall ? smooth(352, 437, y) * smooth(950, 805, y) : smooth(0, 90, x) * smooth(778, 653, x)
        const warmth = clamp(0.48 * shaft + light * falloff)
        const value = 192 + edge * ((tall ? 169 : 157) - 192 + 45 * warmth + (8 + 11 * warmth) * grain)
        wash[i] = clamp(value, 154, 255)
        wash[i + 1] = clamp(value - 2 - warmth * 2, 152, 255)
        wash[i + 2] = clamp(value - 6 - warmth * 6, 148, 255)
    }
    await sharp(wash, { raw })
        .webp({ quality: 77, effort: 5 })
        .toFile(resolve(output, 'pigment' + suffix + '.webp'))
    await sharp(sun, { raw })
        .webp({ quality: 85, effort: 5, smartSubsample: true })
        .toFile(resolve(output, 'sunprint' + suffix + '.webp'))
}
