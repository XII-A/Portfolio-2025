import { info, type FileId } from '../portfolio'

export type Point = { x: number; y: number }
export type Card = Point & { width: number; height: number; turn: number; z: number }
type Placement = [x: number, y: number, width: number, rotation: number]
type Placements = Record<FileId, Placement>

// Positions are relative to the cork. Paper proportions never follow the aspect
// ratio of the viewport. Tall screens get a second arrangement of the same items.
const wide: Placements = {
    about: [0.493, 0.365, 0.183, -4],
    experience: [0.199, 0.284, 0.213, -7],
    projects: [0.204, 0.692, 0.205, 5],
    skills: [0.795, 0.275, 0.156, 6],
    education: [0.49, 0.762, 0.195, 2.5],
    contact: [0.783, 0.724, 0.21, -7]
}

const tall: Placements = {
    about: [0.335, 0.218, 0.334, -5],
    experience: [0.261, 0.518, 0.382, -6],
    projects: [0.732, 0.53, 0.362, 6],
    skills: [0.754, 0.225, 0.305, 8],
    education: [0.299, 0.777, 0.367, 4],
    contact: [0.724, 0.799, 0.36, -8]
}

const scraps = {
    street: 410 / 590,
    film: 145 / 278,
    blueprint: 330 / 334,
    ticket: 304 / 219,
    receipt: 280 / 323,
    map: 440 / 444,
    notepad: 220 / 217,
    print: 320 / 340,
    istanbul: 340 / 352
}
type Scrap = keyof typeof scraps
const wideScraps: Record<Scrap, Placement> = {
    street: [0.111, 0.279, 0.101, -15],
    film: [0.095, 0.633, 0.064, -11],
    blueprint: [0.261, 0.695, 0.163, -9],
    ticket: [0.383, 0.801, 0.128, -15],
    receipt: [0.832, 0.292, 0.169, -7],
    map: [0.496, 0.378, 0.295, 5],
    notepad: [0.634, 0.246, 0.096, -6],
    print: [0.661, 0.736, 0.136, 12],
    istanbul: [0.869, 0.636, 0.129, 9]
}
const tallScraps: Record<Scrap, Placement> = {
    street: [0.169, 0.434, 0.192, -12],
    film: [0.089, 0.245, 0.102, -6],
    blueprint: [0.782, 0.493, 0.268, -10],
    ticket: [0.181, 0.845, 0.214, -12],
    receipt: [0.732, 0.211, 0.305, -7],
    map: [0.33, 0.214, 0.445, 6],
    notepad: [0.595, 0.368, 0.135, 9],
    print: [0.498, 0.797, 0.183, 10],
    istanbul: [0.821, 0.735, 0.201, 10]
}

const anchors: Record<FileId, [number, number]> = {
    about: [0.49, 0.032],
    experience: [0.82, 0.139],
    projects: [0.44, 0.05],
    skills: [0.5, 0.058],
    education: [0.48, 0.054],
    contact: [0.377, 0.066]
}

function pinLocation(card: Card, id: FileId) {
    const [u, v] = anchors[id]
    const angle = (card.turn * Math.PI) / 180
    const x = (u - 0.5) * card.width
    const y = (v - 0.5) * card.height
    return {
        x: card.x + x * Math.cos(angle) - y * Math.sin(angle),
        y: card.y + x * Math.sin(angle) + y * Math.cos(angle),
        z: card.z
    }
}

export type PropName = 'Desk' | 'Lamp' | 'Phone' | 'Files' | 'Books' | 'PictureLight' | 'Mug' | 'Cabinet' | 'Window'
type ModelPlacement = [x: number, y: number, z: number, scale: number, angle?: number]

export function roomLayout(width: number, height: number) {
    const aspect = width / height
    const portrait = aspect < 1.07
    const bw = portrait
        ? Math.min(width * 0.938, height * 0.884)
        : Math.min(width * Math.max(0.725, 0.89 - (aspect - 1) * 0.185), height * 1.39)
    const bh = portrait ? Math.min(bw * 1.65, height * 0.716) : Math.min(bw / 1.39, height * 0.708)
    const left = (width - bw) / 2
    const top = height * (portrait ? 0.484 : 0.466) - bh / 2
    const unit = portrait ? Math.min(bw / 700, bh / 750) : bw / 1200
    const point = (x: number, y: number) => ({ x: left + bw * x, y: top + bh * y })
    const lens = Math.max(height * 1.25, width * 0.98)
    const positions = portrait ? tall : wide
    const card = ([x, y, w, turn]: Placement, ratio: number, depth: number, maxHeight = 0.32): Card => {
        const paperWidth = portrait ? Math.min(bw * w, bh * ratio * maxHeight) : bw * w
        return { ...point(x, y), width: paperWidth, height: paperWidth / ratio, turn, z: unit * depth }
    }
    const items = {} as Record<FileId, Card>
    for (const id of Object.keys(positions) as FileId[]) {
        items[id] = card(positions[id], info[id].ratio, id === 'about' ? 16 : 14, id === 'about' ? 0.315 : 0.239)
    }
    const clutter = portrait ? tallScraps : wideScraps
    const papers = (Object.keys(clutter) as Scrap[]).map((id, i) => ({
        id,
        ...card(clutter[id], scraps[id], id === 'notepad' ? 12 : i * 0.7 + 2, id === 'map' ? 0.385 : 0.265)
    }))
    const pins = {
        about: pinLocation(items.about, 'about'),
        experience: pinLocation(items.experience, 'experience'),
        projects: pinLocation(items.projects, 'projects'),
        skills: pinLocation(items.skills, 'skills'),
        education: pinLocation(items.education, 'education'),
        contact: pinLocation(items.contact, 'contact'),
        west: { ...(portrait ? point(0.144, 0.343) : point(0.318, 0.462)), z: unit * 7 },
        east: { ...(portrait ? point(0.842, 0.375) : point(0.671, 0.448)), z: unit * 8 },
        south: { ...(portrait ? point(0.472, 0.663) : point(0.577, 0.613)), z: unit * 8 }
    }
    const deskY = Math.max(top + bh + height * 0.018, height * 0.835)
    const size = portrait ? Math.min(width / 965, height / 1380) : Math.min(width / 1510, height / 865)
    const depth = Math.min(lens * 0.16, 186 * size)
    const furniture = Math.max(height / 890, width / 2190)
    const reveal = portrait ? -width * 0.043 : Math.min(left * 0.18, 48 * size)
    const props: Record<PropName, ModelPlacement> = {
        Cabinet: [left - reveal - 20 * furniture, deskY, -54 * furniture, furniture],
        Window: [width - left + reveal + 15 * furniture, deskY, -69 * furniture, furniture],
        Desk: [width / 2, deskY, 255 * size, size],
        Lamp: [
            portrait ? width * 0.011 : left * 0.63 + size * 14,
            deskY,
            depth * 0.79,
            portrait ? size * 0.7 : size,
            -0.07
        ],
        Phone: [width - (portrait ? width * 0.146 : left * 0.92 + size * 12), deskY, depth * 0.75, size * 0.91, 0.31],
        Books: [width - (portrait ? width * 0.01 : left * 0.18), deskY, depth * 0.31, size * 1.14, -0.16],
        Mug: [portrait ? width * 0.242 : left * 1.53, deskY, depth * 1.16, size * 0.88, 0.21],
        Files: [width * 0.523, deskY, depth * 0.96, size * 0.96, -0.08],
        PictureLight: [width / 2, top - (portrait ? 17 : 24) * unit, 0, unit * (portrait ? 0.67 : 1)]
    }
    // Keep only the short runs along the top edges on the face of the paper.
    // Longer runs slip behind it, leaving the type and portrait unobstructed.
    const threads = connections.map(([from, to, slack, layer]) => ({
        from,
        to,
        slack,
        front: layer === 'front' || layer === (portrait ? 'tall' : 'wide')
    }))
    return { width, height, bw, bh, left, top, portrait, unit, lens, items, papers, pins, props, deskY, size, threads }
}

export type Layout = ReturnType<typeof roomLayout>
type PinId = FileId | 'west' | 'east' | 'south'
type Thread = [from: PinId, to: PinId, slack: number, layer?: 'tall' | 'wide' | 'front']
const connections: Thread[] = [
    ['experience', 'about', 6, 'wide'],
    ['about', 'skills', 5, 'front'],
    ['skills', 'east', 6],
    ['east', 'contact', 4, 'wide'],
    ['contact', 'south', 9, 'front'],
    ['south', 'education', 3, 'front'],
    ['education', 'projects', 6, 'wide'],
    ['projects', 'west', 5, 'front'],
    ['west', 'experience', 7, 'tall'],
    ['west', 'about', 4],
    ['west', 'south', 9],
    ['east', 'about', 7],
    ['east', 'education', 4]
]
