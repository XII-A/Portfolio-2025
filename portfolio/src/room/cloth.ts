// Logical image sizes and focal lengths in pixels, independent of display density.
export const landscapeView = { width: 1600, height: 900, lens: 1833, portrait: false }
export const portraitView = { width: 600, height: 960, lens: 1136, portrait: true }
export type View = typeof landscapeView
const step = 1 / 60
const damping = Math.exp(-2.85 * step)

// The same breeze drives the fabric, the light and the dust drifting through the room.
export function breeze(t: number) {
    // Different periods give a long exhale, a shorter eddy and occasional lulls.
    return (
        0.31 +
        0.295 * Math.sin(t * 0.93 + 0.22) +
        0.21 * Math.sin(t * 1.41 - 0.53) +
        0.12 * Math.sin(t * 2.09 - 0.83) +
        0.11 * Math.sin(t * 0.394 + 0.99)
    )
}

// Positions are in camera space. Each particle retains the UV of its resting point.
// A fixed simulation step keeps the hanging fabric independent of the display refresh rate.
export function makeCurtain({ width, height, lens, portrait }: View, far = false) {
    // Overscan the projected Blender silhouettes so the mesh carries the rolled hems too.
    // Both rails are above the crop. The far panel sits in the lee of the jamb.
    const [left, right, rail, hem] = portrait
        ? far
            ? [552, 710, -384, 624]
            : [114, 310, -445, 706]
        : far
          ? [1340, 1610, -393, 1080]
          : [681, 955, -487, 1246]
    const across = far ? 12 : 18
    const down = 32
    const stride = across + 1
    const count = stride * (down + 1)
    const position = new Float32Array(count * 3)
    const rest = new Float32Array(count * 3)
    const previous = new Float32Array(count * 3)
    const shade = new Float32Array(count)
    const rays = new Float32Array(6)
    // Find the nearest simulation vertex to each beam crossing in the render.
    function crossing(x: number, y: number) {
        const row = Math.round(((y - rail) * down) / (hem - rail))
        const column = Math.round(((x - left) * across) / (right - left))
        return 3 * (row * stride + column)
    }
    const apertures = far
        ? []
        : portrait
          ? [crossing(168, 238), crossing(223, 346), crossing(245, 454)]
          : [crossing(727, 109), crossing(757, 217), crossing(727, 488)]
    const indices = new Uint16Array(across * down * 6)
    const constraints: number[] = []

    function link(a: number, b: number, stiffness: number) {
        const length = Math.hypot(rest[a]! - rest[b]!, rest[a + 1]! - rest[b + 1]!, rest[a + 2]! - rest[b + 2]!)
        constraints.push(a, b, length, stiffness)
    }
    for (let j = 0; j <= down; j++) {
        const v = j / down
        const y = rail + (hem - rail) * v
        for (let i = 0; i <= across; i++) {
            const k = j * stride + i
            const u = i / across
            const x = left + (right - left) * u
            const phase = u * (far ? 29 : 26) - v * 1.3 + 0.62 * Math.sin(u * 10 - v)
            const fold = Math.sin(phase) + 0.31 * Math.sin(phase * 2.03 + 1.15)
            const slope = (portrait ? 0.32 : 0.12) * (height * 0.5 - y)
            const z = slope + (0.5 - u) * (right - left) * 0.45 + (portrait ? 12 : 21) * fold
            const w = 1 - z / lens
            rest.set([(x - width * 0.5) * w, (y - height * 0.5) * w, z], 3 * k)
            if (i > 0) link(3 * k, 3 * (k - 1), 0.87)
            if (j > 0) link(3 * k, 3 * (k - stride), 0.94)
            if (i > 0 && j > 0) {
                link(3 * k, 3 * (k - stride - 1), 0.52)
                link(3 * (k - 1), 3 * (k - stride), 0.52)
                indices.set([k - stride - 1, k - 1, k - stride, k - stride, k - 1, k], ((j - 1) * across + i - 1) * 6)
            }
        }
    }
    position.set(rest)
    previous.set(rest)
    const edges = new Float32Array(constraints)
    const fixed = stride * 3
    let elapsed = 0
    const exposure = (portrait ? 0.55 : 1) * (far ? 0.4 : 1)
    const lift = far ? 52 : portrait ? 235 : 310

    // Bending resistance preserves the curve of a resting pleat. Without
    // this constraint an upward breeze can buckle one row of the fabric.
    function bend(k: number, gap: number, weight: number) {
        for (let i = k; i < k + 3; i++) {
            const change =
                position[i - gap]! -
                rest[i - gap]! +
                position[i + gap]! -
                rest[i + gap]! -
                2 * (position[i]! - rest[i]!)
            const correction = change * weight
            if (i - gap >= fixed) position[i - gap] = position[i - gap]! - correction
            position[i] = position[i]! + 2 * correction
            position[i + gap] = position[i + gap]! - correction
        }
    }

    function integrate(time: number) {
        for (let j = 1; j <= down; j++) {
            const v = j / down
            // Air reaches the loose edge first. A bend then runs down and across the folds.
            const age = time - 0.61 * v - (far ? 0.56 : 0)
            const gust = breeze(age)
            const roll = Math.sin(age * 2.25 - v * 4.2) * (0.25 + gust)
            const pressure = exposure * v * (0.34 + 0.66 * v)
            for (let i = 0; i <= across; i++) {
                const k = (j * stride + i) * 3
                const u = i / across
                const loose = far ? 1 - u : u
                const force = pressure * (0.57 + 0.69 * loose)
                const wave = Math.sin(8.2 * loose + age * 2.1 - v * 5.7) * (0.29 + gust)
                const x = position[k]!,
                    y = position[k + 1]!,
                    z = position[k + 2]!
                const ax = (rest[k]! - x) * 7 - force * (155 * gust + 23 * roll + 16 * wave)
                const ay = (rest[k + 1]! - y) * 8 - force * (lift * gust + 17 * wave)
                const az = (rest[k + 2]! - z) * 7 + force * (far ? 0.51 : 0.82) * (198 * gust + 65 * wave + 60 * roll)
                position[k] = x + (x - previous[k]!) * damping + ax * step * step
                position[k + 1] = y + (y - previous[k + 1]!) * damping + ay * step * step
                position[k + 2] = z + (z - previous[k + 2]!) * damping + az * step * step
                previous[k] = x
                previous[k + 1] = y
                previous[k + 2] = z
            }
        }
        // Maintain the warp, weft and shear lengths, with the upper rail pinned.
        for (let pass = 0; pass < 3; pass++) {
            for (let e = 0; e < edges.length; e += 4) {
                const a = edges[e]!,
                    b = edges[e + 1]!
                const dx = position[a]! - position[b]!,
                    dy = position[a + 1]! - position[b + 1]!,
                    dz = position[a + 2]! - position[b + 2]!
                const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
                const correction = edges[e + 3]! * (1 - edges[e + 2]! / d) * (b < fixed ? 1 : 0.5)
                position[a] = position[a]! - dx * correction
                position[a + 1] = position[a + 1]! - dy * correction
                position[a + 2] = position[a + 2]! - dz * correction
                if (b >= fixed) {
                    position[b] = position[b]! + dx * correction
                    position[b + 1] = position[b + 1]! + dy * correction
                    position[b + 2] = position[b + 2]! + dz * correction
                }
            }
        }
        for (let j = 1; j <= down; j++) {
            for (let i = 0; i <= across; i++) {
                const k = (j * stride + i) * 3
                if (j < down) bend(k, fixed, 0.012)
                if (i > 0 && i < across) bend(k, 3, 0.003)
            }
        }
    }

    // The edge of a beam follows the movement transverse to the sun direction.
    // A fold moving in depth changes the width of the gap that admits light.
    function sampleRays() {
        for (let j = 0; j < apertures.length; j++) {
            const k = apertures[j]!
            const dz = position[k + 2]! - rest[k + 2]!
            const restW = 1 - rest[k + 2]! / lens
            const w = 1 - position[k + 2]! / lens
            const dx = position[k]! / w - rest[k]! / restW
            const dy = position[k + 1]! / w - rest[k + 1]! / restW
            const tilt = depth(k / 3 + 1) - depth(k / 3 - 1)
            rays[2 * j] = portrait ? dx + 0.34 * dy - 0.15 * dz : dy + 0.75 * dx - 0.31 * dz
            const opening = portrait ? 0.105 * dz + 0.125 * dx + 0.26 * tilt : 0.205 * dz + 0.066 * dx + 0.17 * tilt
            rays[2 * j + 1] = Math.tanh(opening)
        }
    }

    function depth(i: number) {
        return position[3 * i + 2]! - rest[3 * i + 2]!
    }

    return {
        rays,
        shade,
        indices,
        position,
        rest,
        advance(dt: number, time: number) {
            elapsed += dt
            while (elapsed >= step) {
                elapsed -= step
                integrate(time - elapsed)
            }
            sampleRays()
            // Measure the change in fold angle across a whole pleat. Smooth lighting at
            // shared vertices prevents a visible triangle seam as the cloth catches sun.
            for (let i = 0; i < count; i++) {
                const dx = depth(i % stride === 0 ? i : i - 1) - depth(i % stride === across ? i : i + 1)
                const dy = depth(i < stride ? i : i - stride) - depth(i >= count - stride ? i : i + stride)
                const incidence = (dx * 0.072 * across) / (right - left) + (dy * 0.105 * down) / (hem - rail)
                shade[i] = 1 + Math.min(0.058, Math.max(-0.058, incidence))
            }
        }
    }
}
