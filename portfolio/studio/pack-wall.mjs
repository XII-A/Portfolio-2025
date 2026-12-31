// One tile per wind position. Keep changes in the soft shadows at half
// resolution, but retain every horizontal sample along the bright linen edge.
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import sharp from 'sharp'

const studio = fileURLToPath(new URL('.', import.meta.url))
const input = resolve(process.argv[2] ?? resolve(studio, 'output'))
const output = resolve(process.argv[3] ?? resolve(studio, '../public/room'))
const source = (i) => sharp(resolve(input, `wall-${i}.png`))
const shadow = (i) =>
    source(i)
        .extract({ left: 0, top: 0, width: 512, height: 1350 })
        .resize(256, 672, { fit: 'fill' })
        .blur(1.1)
        .raw()
        .toBuffer()
const rest = await shadow(4)
await source(4).webp({ quality: 96 }).toFile(resolve(output, 'wall.webp'))

const tiles = []
for (let i = 0; i < 9; ++i) {
    const left = (i % 3) * 368
    const top = Math.floor(i / 3) * 672
    const change = await shadow(i)
    for (let j = 0; j < change.length; ++j) {
        // Suppress sampling noise so the plaster grain stays with the still.
        const delta = change[j] - rest[j]
        change[j] = 128 + Math.sign(delta) * Math.max(0, Math.abs(delta) - 2)
    }
    const linen = await source(i)
        .extract({ left: 512, top: 0, width: 112, height: 1350 })
        .resize(112, 672, { fit: 'fill' })
        .raw()
        .toBuffer()
    tiles.push(
        { input: change, raw: { width: 256, height: 672, channels: 3 }, left, top },
        { input: linen, raw: { width: 112, height: 672, channels: 3 }, left: left + 256, top }
    )
}

await sharp({ create: { width: 1104, height: 2016, channels: 3, background: '#808080' } })
    .composite(tiles)
    .webp({ quality: 94, effort: 6 })
    .toFile(resolve(output, 'breeze-wall.webp'))
