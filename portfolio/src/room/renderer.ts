import { makeCurtain, breeze, landscapeView, portraitView, type View } from './cloth'
import { makeIvy } from './ivy'
import light from './light.glsl?raw'
import roomVertex from './room.vert?raw'
import roomFragment from './room.frag?raw'
import wallFragment from './wall.frag?raw'
import clothVertex from './cloth.vert?raw'
import ivyVertex from './ivy.vert?raw'
import surfaceFragment from './surface.frag?raw'
import dustVertex from './dust.vert?raw'
import dustFragment from './dust.frag?raw'

type GL = WebGL2RenderingContext
type Air = { time: number; pressure: number; travel: number; spill: number; rays: Float32Array }
export type Camera = 'wall' | 'portrait' | 'landscape'
const wallView = { width: 624, height: 1350, lens: 1305, portrait: true }

// Signed positions in the nine rendered poses, with occasional longer lulls.
function wallBreeze(t: number) {
    return (
        2.24 * Math.sin(0.963 * t) + 1.02 * Math.sin(1.59 * t) + 0.48 * Math.sin(0.39 * t) + 0.22 * Math.sin(2.47 * t)
    )
}

async function material(gl: GL, vertex: string, fragment: string) {
    const program = gl.createProgram()!
    for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment]
    ] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, '#version 300 es\n' + light + '\n' + source)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    // Let the driver build the programs in parallel during the entrance.
    // Querying LINK_STATUS immediately can block input until each compilation finishes.
    const parallel = gl.getExtension('KHR_parallel_shader_compile')
    if (parallel) {
        while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
            await new Promise(requestAnimationFrame)
        }
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const details = gl
            .getAttachedShaders(program)
            ?.map((shader) => gl.getShaderInfoLog(shader))
            .join('\n')
        throw new Error(details || gl.getProgramInfoLog(program) || 'Could not link material')
    }
    gl.useProgram(program)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const time = uniform('time'),
        wind = uniform('breeze'),
        scale = uniform('pixels'),
        spill = uniform('spill'),
        rays = uniform('apertures[0]'),
        drift = uniform('drift')
    gl.uniform1i(uniform('morning'), 0)
    gl.uniform1i(uniform('reveal'), 1)
    gl.uniform1i(uniform('sunprint'), 2)
    const frame = uniform('frame'),
        lens = uniform('lens')
    return (view: View, air: Air) => {
        gl.useProgram(program)
        gl.uniform1f(time, air.time)
        gl.uniform1f(wind, air.pressure)
        if (spill) gl.uniform1f(spill, air.spill)
        if (rays) gl.uniform2fv(rays, air.rays)
        if (drift) gl.uniform1f(drift, air.travel)
        gl.uniform1f(scale, gl.drawingBufferWidth / view.width)
        gl.uniform2f(frame, view.width, view.height)
        gl.uniform1f(lens, view.lens)
    }
}

function texture(gl: GL, handle: WebGLTexture, unit: number, image: TexImageSource) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, handle)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
}

function mesh(gl: GL, indices: Uint16Array<ArrayBuffer>) {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    let location = 0

    function attributes(data: Float32Array<ArrayBuffer>, sizes: number[], dynamic = false) {
        const buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW)
        const stride = sizes.reduce((a, b) => a + b) * 4
        let offset = 0
        for (const size of sizes) {
            gl.enableVertexAttribArray(location)
            gl.vertexAttribPointer(location++, size, gl.FLOAT, false, stride, offset)
            offset += size * 4
        }
        return () => {
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
        }
    }

    function draw() {
        gl.bindVertexArray(vao)
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    }
    return { attributes, draw }
}

function drape(gl: GL, view: View, far: boolean) {
    const model = makeCurtain(view, far)
    const fabric = mesh(gl, model.indices)
    const position = fabric.attributes(model.position, [3], true)
    fabric.attributes(model.rest, [3])
    const shade = fabric.attributes(model.shade, [1], true)
    return {
        advance: model.advance,
        rays: model.rays,
        draw() {
            position()
            shade()
            fabric.draw()
        }
    }
}

function surfaces(gl: GL, view: View) {
    const near = drape(gl, view, false)
    const far = drape(gl, view, true)
    const ivy = makeIvy(view)
    const leaves = mesh(gl, ivy.indices)
    leaves.attributes(ivy.vertices, [4, 4, 4])
    gl.bindVertexArray(null)
    return { near, far, ivy: leaves.draw }
}

async function windowMaterials(gl: GL) {
    const [walls, fabric, foliage, motes] = await Promise.all([
        material(gl, roomVertex, roomFragment),
        material(gl, clothVertex, surfaceFragment),
        material(gl, ivyVertex, surfaceFragment),
        material(gl, dustVertex, dustFragment)
    ])
    return { walls, fabric, foliage, motes }
}

export function renderer(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'low-power'
    })
    if (!gl) return null

    let wall: Awaited<ReturnType<typeof material>>
    let windowScene: Awaited<ReturnType<typeof windowMaterials>>
    const photo = gl.createTexture()!
    const reveal = gl.createTexture()!
    const lightMap = gl.createTexture()!
    const models = new Map<View, ReturnType<typeof surfaces>>()
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.enable(gl.BLEND)

    const air: Air = { time: 0, pressure: 0, travel: 0, spill: 0, rays: new Float32Array(6) }
    let view = landscapeView
    let lastFold = 0

    // The leaves respond to wind pressure, the linen rustles as it moves
    // in either direction. Ignore jumps between cameras and after pauses.
    function rustle(dt: number, pressure: number, fold: number) {
        const speed = dt ? Math.abs(fold - lastFold) / dt : 0
        lastFold = fold
        return Math.min(1, 0.57 * Math.abs(pressure) + 0.67 * speed)
    }

    return {
        // The phone needs only one full-screen draw. Wait to compile the mesh
        // and dust programs until a rotation actually brings the window into view.
        async compile(camera: Camera) {
            if (camera === 'wall') wall ??= await material(gl, roomVertex, wallFragment)
            else windowScene ??= await windowMaterials(gl)
        },
        setView(still: TexImageSource, behind: TexImageSource, sunprint: TexImageSource, camera: Camera) {
            view = camera === 'wall' ? wallView : camera === 'portrait' ? portraitView : landscapeView
            texture(gl, photo, 0, still)
            texture(gl, reveal, 1, behind)
            if (view === wallView) return
            texture(gl, lightMap, 2, sunprint)
            if (!models.has(view)) models.set(view, surfaces(gl, view))
        },
        draw(dt: number) {
            air.time += dt
            const t = air.time
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
            if (view === wallView) {
                const pressure = wallBreeze(t)
                const travel = wallBreeze(Math.max(0, t - 0.24))
                wall(view, { ...air, pressure, travel })
                gl.drawArrays(gl.TRIANGLES, 0, 3)
                // Four poses on either side of the resting wall shadow.
                return rustle(dt, pressure / 4, travel / 4)
            }
            air.pressure = breeze(t)
            air.travel += dt * (0.64 + 1.29 * air.pressure)
            air.spill = 0.008 * Math.sin(0.52 * t) + 0.004 * Math.sin(0.87 * t - 1.9) + 0.009 * air.pressure
            const model = models.get(view)!
            model.near.advance(dt, t)
            model.far.advance(dt, t)
            air.rays = model.near.rays

            const { walls, fabric, foliage, motes } = windowScene
            walls(view, air)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            foliage(view, air)
            model.ivy()
            fabric(view, air)
            model.near.draw()
            model.far.draw()
            gl.bindVertexArray(null)
            motes(view, air)
            gl.drawArrays(gl.POINTS, 0, view.portrait ? 178 : 395)
            // Same middle fold and pixel scale as the sunprint in light.glsl.
            return rustle(dt, air.pressure, air.rays[2]! / (view.portrait ? 8 : 12))
        }
    }
}
