// Run after model.py with pnpm bake:props. Capture the same shader and meshes
// for the first frame, WebGL context loss, and devices without WebGL 2.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 4198 }, logLevel: 'error' })
await server.listen()
let browser
try {
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5 })
    await page.goto(server.resolvedUrls.local[0] + 'favicon-32x32.png')
    const captures = await page.evaluate(async () => {
        const { mountModels } = await import('/src/room/physical.ts')
        const { roomLayout } = await import('/src/room/layout.ts')
        const canvas = document.createElement('canvas')
        const rig = await mountModels(canvas, new AbortController().signal)
        const output = {}
        const layout = roomLayout(1600, 900)
        const pose = { x: 800, y: 450, zoom: 1, pitch: 0, yaw: 0 }
        for (const p of Object.values(layout.pins)) p.x -= 5000
        layout.items = {}
        layout.papers = []
        layout.bw = layout.bh = 0
        // Keep the origin of each prop on the desktop. Allow room for the
        // silhouette near the edge so it can be revealed when panning.
        const origins = {
            Lamp: 258,
            Phone: 1345,
            Books: 1330,
            Mug: 334,
            Files: 834,
            PictureLight: 800,
            Cabinet: 650,
            Window: 1000
        }
        for (const [name, x] of Object.entries(origins)) {
            const background = name === 'Cabinet' || name === 'Window'
            if (background) {
                layout.width = 1770
                layout.height = 1400
                layout.lens = 1950
                pose.x = 885
                pose.y = 700
            }
            const y = background ? 1120 : name === 'PictureLight' ? 150 : 750
            for (const [key, p] of Object.entries(layout.props)) {
                p[0] = key === name ? x : -5000
                p[1] = y
                p[2] = 0
                p[3] = 1
            }
            rig.resize(layout)
            const scale = canvas.width / layout.width
            for (const lit of name === 'Lamp' || name === 'Mug' ? [true, false] : [true]) {
                rig.render(layout, pose, lit)
                const frame = document.createElement('canvas')
                frame.width = canvas.width
                frame.height = canvas.height
                const ctx = frame.getContext('2d', { willReadFrequently: true })
                ctx.drawImage(canvas, 0, 0)
                const { data, width, height } = ctx.getImageData(0, 0, frame.width, frame.height)
                let left = width,
                    top = height,
                    right = 0,
                    bottom = 0
                for (let i = 3; i < data.length; i += 4) {
                    if (data[i] < 4) continue
                    const px = (i >> 2) % width,
                        py = Math.floor((i >> 2) / width)
                    left = Math.min(left, px)
                    right = Math.max(right, px)
                    top = Math.min(top, py)
                    bottom = Math.max(bottom, py)
                }
                if (
                    left >= right ||
                    top >= bottom ||
                    left === 0 ||
                    right === width - 1 ||
                    top === 0 ||
                    bottom === height - 1
                )
                    throw Error('Check bounds for ' + name + ' ' + [left, top, right, bottom])
                const crop = document.createElement('canvas')
                crop.width = right - left + 1
                crop.height = bottom - top + 1
                crop.getContext('2d').drawImage(frame, -left, -top)
                const box = [left / scale - x, top / scale - y, crop.width / scale, crop.height / scale].map(
                    (v) => Math.round(v * 10) / 10
                )
                output[lit ? name : name + 'Off'] = {
                    box,
                    image: crop.toDataURL('image/webp', background ? 0.82 : 0.88).split(',')[1]
                }
            }
        }
        rig.dispose()
        return output
    })
    await mkdir('public/art/props', { recursive: true })
    const positions = {}
    for (const [name, { box, image }] of Object.entries(captures)) {
        const [left, top, width, height] = box
        positions[name] = { left, top, width, height }
        await writeFile('public/art/props/' + name + '.webp', Buffer.from(image, 'base64'))
    }
    await writeFile('src/room/sprites.json', JSON.stringify(positions, null, 4) + '\n')
    console.log(positions)
} finally {
    await browser?.close()
    await server.close()
}
