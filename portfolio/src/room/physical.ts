import {
    BackSide,
    CanvasTexture,
    Group,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    QuadraticBezierCurve3,
    Scene,
    ShaderMaterial,
    SphereGeometry,
    TubeGeometry,
    Vector3,
    WebGLRenderer,
    type BufferGeometry,
    type Material,
    type Object3D
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Pose } from './camera'
import type { Layout, PropName } from './layout'
import { inkFragment, inkVertex, outlineFragment, outlineVertex } from './ink'

function softSpot() {
    const buffer = document.createElement('canvas')
    buffer.width = buffer.height = 128
    const ctx = buffer.getContext('2d')!
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, opacity] of [
        [0, 1],
        [0.26, 0.75],
        [0.65, 0.2],
        [1, 0]
    ] as const) {
        gradient.addColorStop(at, `rgba(255,255,255,${opacity})`)
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    return new CanvasTexture(buffer)
}

function threadGeometry({ pins, unit, threads }: Layout) {
    const parts = threads.map(({ from: a, to: b, slack, front }) => {
        const z = unit * (front ? 18.75 : 9.8)
        const start = new Vector3(pins[a].x, -pins[a].y, z)
        const end = new Vector3(pins[b].x, -pins[b].y, z)
        const mid = start.clone().lerp(end, 0.5)
        mid.y -= slack * unit
        mid.z += 1.7 * unit
        return new TubeGeometry(new QuadraticBezierCurve3(start, mid, end), 12, 1.92 * unit, 6)
    })
    const mesh = mergeGeometries(parts)
    parts.forEach((part) => part.dispose())
    return mesh
}

function release(objects: Object3D) {
    const geometries = new Set<BufferGeometry>()
    const materials = new Set<Material>()
    objects.traverse((child) => {
        if (child instanceof Mesh) {
            geometries.add(child.geometry)
            const list = Array.isArray(child.material) ? child.material : [child.material]
            list.forEach((material) => materials.add(material))
        }
    })
    geometries.forEach((geometry) => geometry.dispose())
    materials.forEach((material) => material.dispose())
}

// WebGL is an enhancement over the functional CSS perspective scene. This pass
// contains the solid foreground, lamp light, scarlet thread and domed pin heads.
export async function mountModels(canvas: HTMLCanvasElement, signal: AbortSignal) {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
    if (!context) return
    const response = await fetch('/art/desk.glb', { signal })
    if (!response.ok) throw new Error('Desk model unavailable')
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const { scene: props } = await loader.parseAsync(await response.arrayBuffer(), '/art/')
    if (signal.aborted) {
        release(props)
        return
    }
    const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: true })
    renderer.setClearColor(0, 0)
    const scene = new Scene()
    const camera = new PerspectiveCamera(42, 1, 1, 50000)
    const pivot = new Group()
    const world = new Group()
    const light = { value: 1 }
    const scale = { value: 1 }
    const spot = softSpot()
    const solid = (kind: number) =>
        new ShaderMaterial({
            uniforms: { uKind: { value: kind }, uLight: light, uScale: scale },
            vertexColors: true,
            vertexShader: inkVertex,
            fragmentShader: inkFragment
        })
    const contour = (weight: number) =>
        new ShaderMaterial({
            uniforms: { uWeight: { value: weight } },
            side: BackSide,
            vertexShader: outlineVertex,
            fragmentShader: outlineFragment
        })
    const materials = {
        main: solid(0),
        desk: solid(1),
        lamp: solid(2),
        line: contour(1.6),
        shelves: solid(5),
        blinds: solid(6)
    }
    const models = new Map<string, Mesh>()
    // No imported materials or external texture dependencies. The meshes share
    // an ink palette. Each local origin stays on the desktop as the view changes.
    for (const node of [...props.children]) {
        if (!(node instanceof Mesh)) continue
        models.set(node.name, node)
        node.material.dispose()
        switch (node.name) {
            case 'Desk':
                node.material = materials.desk
                break
            case 'Cabinet':
                node.material = materials.shelves
                break
            case 'Window':
                node.material = materials.blinds
                break
            default:
                node.material = node.name === 'Lamp' ? materials.lamp : materials.main
                node.add(new Mesh(node.geometry, materials.line))
        }
    }
    scene.add(pivot)
    pivot.add(world)
    world.add(props)

    const square = new PlaneGeometry()
    const shadow = new MeshBasicMaterial({
        map: spot,
        color: 0x080213,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
    })
    const lights: Mesh<Mesh['geometry'], MeshBasicMaterial>[] = []
    const shadows = new Map<PropName, Mesh>()
    for (const name of ['Phone', 'Lamp', 'Files', 'Mug', 'Books'] as const) {
        const flat = new Mesh(square, shadow)
        flat.rotation.x = -Math.PI / 2
        world.add(flat)
        shadows.set(name, flat)
    }
    for (const color of [0xff9b17, 0xffd16c, 0xff990c]) {
        const glow = new Mesh(
            square,
            new MeshBasicMaterial({
                map: spot,
                color,
                transparent: true,
                depthWrite: false,
                opacity: 0.31
            })
        )
        lights.push(glow)
        world.add(glow)
    }
    let rig = new Group()
    world.add(rig)
    function rigBoard(layout: Layout) {
        world.remove(rig)
        release(rig)
        rig = new Group()
        world.add(rig)
        const { unit } = layout
        // Occlusion planes let the real 3D cord slip under the paper edges.
        const maskMat = new MeshBasicMaterial({ colorWrite: false })
        const maskShape = new PlaneGeometry()
        const board = new Mesh(maskShape, maskMat)
        board.position.set(layout.width / 2, -layout.top - layout.bh / 2, -unit)
        board.scale.set(layout.bw, layout.bh, 1)
        board.renderOrder = -10
        rig.add(board)
        for (const item of [...Object.values(layout.items), ...layout.papers.filter((p) => p.id === 'notepad')]) {
            const mask = new Mesh(maskShape, maskMat)
            mask.position.set(item.x, -item.y, item.z)
            mask.scale.set(item.width * 0.976, item.height * 0.95, 1)
            mask.rotation.z = (-item.turn * Math.PI) / 180
            mask.renderOrder = -10
            rig.add(mask)
        }
        const thread = new Mesh(threadGeometry(layout), solid(4))
        const shade = new Mesh(
            thread.geometry,
            new MeshBasicMaterial({ color: 0x320713, transparent: true, opacity: 0.65, depthWrite: false })
        )
        shade.position.set(1.4 * unit, -3.7 * unit, -1.5 * unit)
        rig.add(thread, shade)
        const head = new SphereGeometry(1, 20, 14)
        const red = solid(3)
        const ink = contour(0.155)
        const contact = new MeshBasicMaterial({
            color: 0x240419,
            transparent: true,
            map: spot,
            opacity: 1,
            depthWrite: false
        })
        for (const [id, pin] of Object.entries(layout.pins)) {
            const anchor = new Mesh(head, red)
            const radius = unit * (['east', 'west', 'south'].includes(id) ? 7.25 : 10)
            anchor.scale.set(radius, radius, radius * 0.86)
            anchor.position.set(pin.x, -pin.y, pin.z + radius * 0.82 + unit * 3)
            anchor.add(new Mesh(head, ink))
            const spot = new Mesh(maskShape, contact)
            spot.scale.set(radius * 3.85, radius * 4.5, 1)
            spot.position.set(pin.x + radius * 0.2, -pin.y - radius * 0.9, pin.z + unit)
            rig.add(anchor, spot)
        }
    }

    function resize(layout: Layout) {
        const { width, height, lens, props: placements, size } = layout
        scale.value = size
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3_800_000 / (width * height))))
        renderer.setSize(width, height, false)
        camera.fov = (2 * Math.atan(height / (2 * lens)) * 180) / Math.PI
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        rigBoard(layout)
        for (const name of Object.keys(placements) as PropName[]) {
            const [x, y, z, s, angle = 0] = placements[name]
            const node = models.get(name)!
            node.position.set(x, -y, z)
            node.scale.setScalar(s)
            node.rotation.y = angle
            if (name === 'Desk') {
                node.scale.x = width / 1500
                node.scale.z = Math.max(height / (size * 870), 1) * size
                node.position.z = node.scale.z * 263
            }
            const shade = shadows.get(name)
            if (shade) {
                const length = (name === 'Mug' ? 165 : name === 'Lamp' ? 250 : 355) * s
                shade.position.set(x + 16 * size, -y + size * 2, z)
                shade.scale.set(length, length * 0.82, 1)
            }
        }
        const [lx, ly, lz, lamp] = placements.Lamp
        for (const [i, g] of lights.entries()) {
            if (i === 2) {
                const [x, y, , s] = placements.PictureLight
                g.position.set(x, -y - 29 * s, 94 * s)
                g.scale.set(615 * s, 104 * s, 1)
            } else {
                g.position.set(lx + 127 * lamp, -ly + 258 * lamp, lz + 128 * lamp)
                g.scale.setScalar((i === 0 ? 338 : 148) * lamp)
            }
        }
    }

    function render(layout: Layout, pose: Pose, lit: boolean) {
        light.value = lit ? 1 : 0
        lights[0]!.visible = lights[1]!.visible = lit
        camera.position.z = layout.lens / pose.zoom
        pivot.rotation.set(-pose.pitch, pose.yaw, 0, 'XYZ')
        world.position.set(-pose.x, pose.y, 0)
        renderer.render(scene, camera)
    }

    function dispose() {
        release(scene)
        spot.dispose()
        renderer.dispose()
    }
    return { resize, render, dispose }
}

export type Models = NonNullable<Awaited<ReturnType<typeof mountModels>>>
