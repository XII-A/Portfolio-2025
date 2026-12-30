import type { View } from './cloth'

// Projected from the stems in studio/morning.py. A leaf can turn about its
// midrib and nod on its stalk. The frame and the vine in front stay put.
export function makeIvy({ width, height, lens, portrait }: View) {
    const data: number[] = []
    const indices: number[] = []

    function blade(
        [x, y, dx, dy]: [number, number, number, number],
        [left, top, right, bottom]: [number, number, number, number],
        twist: number,
        phase: number,
        strength: number,
        fixed?: (x: number, y: number) => number,
        offset?: (y: number) => number
    ) {
        const length = Math.hypot(dx, dy)
        const tx = dx / length
        const ty = dy / length
        const n = 12
        const start = data.length / 12
        for (let j = 0; j <= n; j++) {
            const py = top + ((bottom - top) * j) / n
            for (let i = 0; i <= n; i++) {
                const px = left + ((right - left) * i) / n + (offset?.(py) ?? 0)
                const along = (px - x) * tx + (py - y) * ty
                const side = (px - x) * ty - (py - y) * tx
                const z = side * twist - 0.18 * Math.abs(side) + 0.12 * length * Math.sin((along / length) * Math.PI)
                const w = 1 - z / lens
                const anchor = fixed ? Math.min(1, Math.max(0, fixed(px, py))) : 1
                data.push(
                    (px - width / 2) * w,
                    (py - height / 2) * w,
                    z,
                    anchor,
                    x - width / 2,
                    y - height / 2,
                    tx,
                    ty,
                    phase,
                    strength,
                    twist,
                    length
                )
                const k = start + j * (n + 1) + i
                if (i && j) indices.push(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k)
            }
        }
    }

    // Follow the gaps between adjacent blades, including at their pointed ends.
    const gap = (y: number) => -0.29 * Math.max(0, y - (portrait ? 232 : 471))
    const upper = (y: number) => (52 - y) * 0.64
    if (portrait) {
        blade([533, 30, 2, 30], [511, 22, 555, 66], 0.58, 0.8, 1.04)
        blade([422, 306, -29, -12], [384, 270, 433, 334], -0.52, 4.5, 0.77, (x) => (421 - x) / 14)
        blade([486, 254, -16, -35], [449, 210, 501, 270], 0.12, 2.8, 0.74, (x) => (x - 465) / 12, gap)
        blade([524, 243, -23, -15], [501, 214, 546, 262], -0.62, 5.8, 0.66, undefined, gap)
    } else {
        blade([1083, 25, -9, 47], [1051, 13, 1110, 85], -0.58, 3.9, 0.96)
        blade([1231, 35, -43, 18], [1169, 17, 1246, 56], 0.58, 1.7, 0.68, undefined, upper)
        blade(
            [1258, 45, 20, 50],
            [1246, 29, 1318, 102],
            0.06,
            2.5,
            0.69,
            (x, y) => Math.abs(x - 1258 - (y - 45) * 0.4) / 26,
            upper
        )
        blade([1256, 163, 1, 42], [1226, 153, 1292, 213], 0.58, 0.8, 1.04)
        blade([1104, 588, -48, -22], [1042, 532, 1114, 630], -0.52, 4.5, 0.77, (x) => (1104 - x) / 21)
        blade([1197, 502, -24, -54], [1158, 437, 1219, 524], 0.12, 2.8, 0.74, (x) => (x - 1171) / 18, gap)
        blade([1254, 484, -35, -23], [1219, 441, 1284, 515], -0.62, 5.8, 0.66, undefined, gap)
    }
    return { vertices: new Float32Array(data), indices: new Uint16Array(indices) }
}
