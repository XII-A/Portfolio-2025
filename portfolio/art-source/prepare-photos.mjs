// Offline texture bake. A clean install downloads the photographic originals
// once. The portfolio itself never contacts the source sites.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { unzipSync } from 'three/addons/libs/fflate.module.js'

const cache = 'node_modules/.cache/office'
await mkdir(cache, { recursive: true })

async function download(name, url, entry) {
    const file = cache + '/' + name
    try {
        return await readFile(file)
    } catch {
        const r = await fetch(url, { headers: { 'User-Agent': 'ArmanaziPortfolio/1.0 (github.com/XII-A)' } })
        if (!r.ok) throw Error('Download failed for ' + name + ' ' + r.status)
        const data = new Uint8Array(await r.arrayBuffer())
        const content = entry ? unzipSync(data, { filter: (f) => f.name === entry })[entry] : data
        await writeFile(file, content)
        return Buffer.from(content)
    }
}
const image = (id) => 'https://images.unsplash.com/photo-' + id + '?w=1490&fit=max&q=85&fm=jpg'
const sources = {
    portrait: { w: 780, h: 754, mode: 0, box: [80 / 870, 0, 600 / 870, 580 / 1160] },
    code: { src: image('1522252234503-e356532cafd5'), w: 845, h: 480, mode: 1, box: [0.04, 0.035, 0.96, 0.682] },
    skyline: { src: image('1608677663465-bc94c1c72416'), w: 1090, h: 727, mode: 2 },
    campus: {
        src: 'https://upload.wikimedia.org/wikipedia/commons/c/cf/Ankara_University_Faculty_of_Humanities_%2816033720330%29.jpg',
        w: 740,
        h: 519,
        mode: 3
    },
    galata: { src: image('1556054608-bef597dc4dcc'), w: 410, h: 615, mode: 4 },
    map: {
        src: 'https://upload.wikimedia.org/wikipedia/commons/3/3e/1924_Ankara_%C5%9Fehir_haritas%C4%B1.png',
        w: 645,
        h: 560,
        mode: 5,
        box: [0.18, 0.17, 0.69, 0.786]
    },
    cork: { material: 'Cork001', w: 768, h: 768, mode: 6 },
    paper: { material: 'Paper006', w: 611, h: 611, mode: 7 },
    walnut: { material: 'Wood067', w: 680, h: 680, mode: 8 },
    plaster: { material: 'PaintedPlaster001', w: 534, h: 534, mode: 9 },
    gitorian: { src: 'https://gitorian.netlify.app/assets/hub/day.webp', w: 1160, h: 852 },
    riwaq: { src: 'https://riwaqbuildings.com/optimized/riwaq-roof-work-1200x630.06ac909d4e.jpg', w: 968, h: 508 }
}
const program = await readFile('art-source/print.frag', 'utf8')
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
    const page = await browser.newPage()
    const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(sources)
    for (const name of names) {
        const { src, material, ...settings } = sources[name]
        const data = material
            ? await download(
                  material,
                  'https://ambientcg.com/get?file=' + material + '_1K-JPG.zip',
                  material + '_1K-JPG_Color.jpg'
              )
            : src
              ? await download(name, src)
              : await readFile('public/me.jpg')
        const frame = name === 'portrait' ? (await readFile('art-source/profile.svg')).toString('base64') : null
        const result = await page.evaluate(
            async ({ data, program, frame, w, h, mode, box = [0, 0, 1, 1] }) => {
                const img = new Image()
                img.src = 'data:image/jpeg;base64,' + data
                await img.decode()
                const stage = document.createElement('canvas')
                stage.width = w
                stage.height = h
                const ctx = stage.getContext('2d')
                ctx.imageSmoothingQuality = 'high'
                ctx.drawImage(
                    img,
                    box[0] * img.width,
                    box[1] * img.height,
                    box[2] * img.width,
                    box[3] * img.height,
                    0,
                    0,
                    w,
                    h
                )
                if (mode === undefined) return stage.toDataURL('image/webp', 0.92)
                const canvas = document.createElement('canvas')
                canvas.width = w
                canvas.height = h
                const gl = canvas.getContext('webgl2', { alpha: false, antialias: false })
                if (!gl) throw Error('WebGL 2 required for the offline bake')
                const link = gl.createProgram()
                for (const [s, code] of [
                    [
                        gl.VERTEX_SHADER,
                        `#version 300 es
                out vec2 uv;
                void main() {
                    uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
                    gl_Position=vec4(uv*2.-1.,0.,1.);
                    uv.y=1.-uv.y;
                }`
                    ],
                    [gl.FRAGMENT_SHADER, program]
                ]) {
                    const shader = gl.createShader(s)
                    gl.shaderSource(shader, code)
                    gl.compileShader(shader)
                    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
                    gl.attachShader(link, shader)
                }
                gl.linkProgram(link)
                if (!gl.getProgramParameter(link, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(link))
                gl.useProgram(link)
                gl.uniform1i(gl.getUniformLocation(link, 'stock'), mode)
                gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, stage)
                for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
                    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
                gl.drawArrays(gl.TRIANGLES, 0, 3)
                if (frame) {
                    ctx.drawImage(canvas, 0, 0)
                    const layer = new Image()
                    layer.src = 'data:image/svg+xml;base64,' + frame
                    await layer.decode()
                    ctx.drawImage(layer, 0, 0, w, h)
                }
                const out = (frame ? stage : canvas).toDataURL(
                    'image/webp',
                    [0.92, 0.87, 0.8, 0.84, 0.77, 0.745, 0.79, 0.81, 0.79, 0.78][mode]
                )
                gl.getExtension('WEBGL_lose_context')?.loseContext()
                return out
            },
            { ...settings, data: data.toString('base64'), program, frame }
        )
        const bytes = Buffer.from(result.split(',')[1], 'base64')
        await writeFile('public/art/' + name + '.webp', bytes)
        console.log(name, bytes.length)
    }
} finally {
    await browser.close()
}
