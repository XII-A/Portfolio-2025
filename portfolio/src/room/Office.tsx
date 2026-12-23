import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { Stationery, Scrap } from './Stationery'
import { files, isFile, type Page } from '../portfolio'
import { createCamera, hasDepth, type Camera, type View } from './camera'
import { roomLayout, type Card, type Layout } from './layout'
import type { Models } from './physical'
import sprites from './sprites.json'

type OfficeProps = {
    camera: RefObject<Camera | null>
    page: Page | null
    open: (page: Page) => void
    motion: boolean
    lit: boolean
    toggleLamp: () => void
    onView: (view: View) => void
}

const paperStyle = (card: Card): CSSProperties => ({
    left: card.x,
    top: card.y,
    width: card.width,
    height: card.height,
    transform: `translate3d(-50%, -50%, ${card.z}px) rotate(${card.turn}deg)`
})

function Cotton({ layout }: { layout: Layout }) {
    const { width, height, unit, pins, threads } = layout
    return (
        <>
            {[false, true].map((front) => (
                <svg
                    key={String(front)}
                    className="twine"
                    data-front={front}
                    width={width}
                    height={height}
                    style={{ transform: `translateZ(${unit * (front ? 18.75 : 10)}px)` }}
                    aria-hidden="true"
                >
                    {threads
                        .filter((t) => t.front === front)
                        .map(({ from, to, slack }) => {
                            const a = pins[from],
                                b = pins[to]
                            const d = `M${a.x},${a.y} Q${(a.x + b.x) / 2},${(a.y + b.y) / 2 + slack * unit} ${b.x},${b.y}`
                            return (
                                <g key={from + to} fill="none">
                                    <path
                                        d={d}
                                        transform={`translate(1 ${3.5 * unit})`}
                                        stroke="rgba(33,4,12,.66)"
                                        strokeWidth={unit * 4}
                                    />
                                    <path d={d} stroke="#ac031c" strokeWidth={unit * 4.2} />
                                    <path d={d} stroke="#ff3332" strokeWidth={unit * 2.4} />
                                </g>
                            )
                        })}
                </svg>
            ))}
            {Object.entries(pins).map(([id, pin]) => (
                <i
                    aria-hidden="true"
                    className="thumbtack"
                    key={id}
                    style={{
                        left: pin.x,
                        top: pin.y,
                        width: 19 * unit,
                        height: 19 * unit,
                        transform: `translate3d(-50%,-50%,${pin.z + 9 * unit}px)`
                    }}
                />
            ))}
        </>
    )
}

function Board({ layout }: { layout: Layout }) {
    const { bw, bh, top, left, unit, papers } = layout
    return (
        <>
            <div className="board" style={{ left, top, width: bw, height: bh }} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
            </div>
            {papers.map((card) => (
                <span key={card.id} aria-hidden="true" className={`scrap scrap-${card.id}`} style={paperStyle(card)}>
                    <Scrap id={card.id} />
                </span>
            ))}
            <div
                className="wash"
                aria-hidden="true"
                style={{ left, top, width: bw, height: bh, transform: `translateZ(${18 * unit}px)` }}
            />
            <div
                className="light-spill"
                aria-hidden="true"
                style={{
                    left: left + bw * 0.07,
                    top: top - 13 * unit,
                    width: bw * 0.86,
                    height: bh * 0.76,
                    transform: `translateZ(${19 * unit}px)`
                }}
            />
            <Cotton layout={layout} />
        </>
    )
}

function RenderedProps({ layout, lit }: { layout: Layout; lit: boolean }) {
    return (['Cabinet', 'Window', 'PictureLight', 'Books', 'Files', 'Lamp', 'Phone', 'Mug'] as const).map((name) => {
        const [x, y, z, s] = layout.props[name]
        const image = !lit && name === 'Lamp' ? 'LampOff' : !lit && name === 'Mug' ? 'MugOff' : name
        const box = sprites[image]
        return (
            <img
                key={name}
                src={`/art/props/${image}.webp`}
                alt=""
                className={z < 0 ? 'furniture' : 'prop'}
                draggable="false"
                style={{
                    left: x + s * box.left,
                    top: y + s * box.top,
                    width: s * box.width,
                    height: s * box.height,
                    transform: `translateZ(${z}px)`
                }}
            />
        )
    })
}

function Details({ layout }: { layout: Layout }) {
    const { width, height, size, props, deskY } = layout
    const [x, y, z, lamp] = props.Lamp
    const [cupX, cupY, cupZ] = props.Mug
    return (
        <>
            <div
                className="lamp-glow"
                aria-hidden="true"
                style={{
                    left: x + lamp * 134,
                    top: y - lamp * 267,
                    width: lamp * 580,
                    height: lamp * 408,
                    transform: `translate3d(-40%,-12%,${z - 40 * lamp}px) rotate(-17deg)`
                }}
            />
            <div
                className="desk-back"
                aria-hidden="true"
                style={{ width: width * 1.5, top: deskY, height: height * 0.64, left: -width * 0.25 }}
            />
            <div
                className="steam"
                aria-hidden="true"
                style={{ left: cupX, top: cupY - size * 85, fontSize: size * 10, transform: `translateZ(${cupZ}px)` }}
            >
                <i />
                <i />
                <i />
            </div>
        </>
    )
}

function useLayout() {
    const [bounds, setBounds] = useState(() => [window.innerWidth, window.innerHeight] as const)
    useLayoutEffect(() => {
        const update = () => setBounds([window.innerWidth, window.innerHeight])
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])
    return useMemo(() => roomLayout(...bounds), [bounds])
}

export function Office({ camera, page, open, motion, lit, toggleLamp, onView }: OfficeProps) {
    const layout = useLayout()
    const { portrait, width, height, unit, size, props } = layout
    const screen = useRef<HTMLDivElement>(null)
    const world = useRef<HTMLDivElement>(null)
    const controls = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const [models, setModels] = useState<Models>()
    const [lost, setLost] = useState(false)

    useEffect(() => {
        const element = canvas.current!
        const controller = new AbortController()
        const { signal } = controller
        let live: Models | undefined
        function disconnected(e: Event) {
            e.preventDefault()
            setLost(true)
        }
        element.addEventListener('webglcontextlost', disconnected, { signal })
        element.addEventListener('webglcontextrestored', () => setLost(false), { signal })
        async function start() {
            if (!element.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) return
            const { mountModels } = await import('./physical')
            if (signal.aborted) return
            live = await mountModels(element, signal)
            if (signal.aborted) live?.dispose()
            else setModels(live)
        }
        start().catch(() => {
            if (!signal.aborted) setLost(true)
        })
        return () => {
            controller.abort()
            live?.dispose()
        }
    }, [])

    useLayoutEffect(() => {
        const next = createCamera(screen.current!, world.current!, controls.current!, layout, onView)
        camera.current = next
        return () => {
            next.dispose()
            camera.current = null
        }
    }, [layout, camera, onView])
    useLayoutEffect(() => {
        camera.current?.motion(motion)
    }, [layout, camera, motion])
    useLayoutEffect(() => {
        camera.current?.inspect(isFile(page) ? page : null, !!page)
    }, [layout, page, camera])
    useLayoutEffect(() => {
        if (!lost) models?.resize(layout)
    }, [layout, models, lost])
    useLayoutEffect(() => {
        if (models && !lost) camera.current?.renderWith((pose) => models.render(layout, pose, lit))
        else camera.current?.renderWith(() => {})
    }, [layout, camera, models, lit, lost])

    const [lampX, lampY, lampZ, lampSize] = props.Lamp
    const [phoneX, phoneY, phoneZ] = props.Phone
    const [fileX, fileY, fileZ] = props.Files
    const modelReady = !!models && !lost
    // Props can extend out of shot, but their focus rings and touch targets
    // should sit over the part that is visible at the default camera position.
    function hotSpot(x: number, y: number, z: number, w: number, h: number, scale = size) {
        const depth = hasDepth ? z : unit * 14
        const edge = width / 2 - (width / 2 - 8) * (1 - depth / layout.lens)
        const left = Math.max(edge, x - (w * scale) / 2)
        const right = Math.min(width - edge, x + (w * scale) / 2)
        const targetWidth = Math.max(40, right - left)
        return {
            left: Math.min(width - edge - targetWidth, Math.max(edge, (left + right - targetWidth) / 2)),
            top: y,
            width: targetWidth,
            height: Math.max(40, h * scale),
            transform: `translate3d(0,-50%,${z}px)`
        }
    }
    return (
        <section
            aria-label="Portfolio board"
            className="room"
            data-small={portrait}
            data-lit={lit}
            data-models={modelReady}
            style={{ '--unit': `${unit}px` } as CSSProperties}
        >
            <div className="screen" ref={screen} onFocus={(e) => camera.current?.reveal(e.target)}>
                <div className="world" ref={world}>
                    <div
                        aria-hidden="true"
                        className="wall"
                        style={{
                            width: width * 1.82,
                            height: height * 1.8,
                            left: -width * 0.41,
                            top: -height * 0.44,
                            transform: `translateZ(${-layout.lens * 0.132}px)`
                        }}
                    >
                        <div className="city" />
                        <div className="rain" />
                    </div>
                    {files.map((id) => (
                        <button
                            type="button"
                            className={`clue clue-${id}`}
                            key={id}
                            style={paperStyle(layout.items[id])}
                            aria-haspopup="dialog"
                            onClick={() => open(id)}
                        >
                            <span className="sr-only">Inspect </span>
                            <span className="clue-face">
                                <Stationery id={id} />
                                <i className="brackets" aria-hidden="true" />
                            </span>
                        </button>
                    ))}
                    <Board layout={layout} />
                    <Details layout={layout} />
                    {!modelReady && <RenderedProps layout={layout} lit={lit} />}
                </div>
                <canvas ref={canvas} className="models" aria-hidden="true" />
                <div className="object-world" ref={controls}>
                    <button
                        className="object lamp-switch"
                        type="button"
                        onClick={toggleLamp}
                        aria-pressed={lit}
                        aria-label="Desk lamp"
                        style={hotSpot(lampX + lampSize * 94, lampY - lampSize * 303, lampZ, 163, 123, lampSize)}
                    >
                        <span>{lit ? 'Switch off' : 'Switch on'}</span>
                    </button>
                    <button
                        className="object phone"
                        type="button"
                        aria-label="Telephone · Contact"
                        aria-haspopup="dialog"
                        style={hotSpot(phoneX, phoneY - size * 72, phoneZ, 195, 155)}
                        onClick={() => open('contact')}
                    >
                        <span>Contact</span>
                    </button>
                    <button
                        className="object stack"
                        type="button"
                        aria-label="Desk files · Portfolio index"
                        aria-haspopup="dialog"
                        style={hotSpot(fileX, fileY - size * 22, fileZ, 245, 63)}
                        onClick={() => open('index')}
                    >
                        <span>Portfolio index</span>
                    </button>
                </div>
            </div>
            <div aria-hidden="true" className="vignette" />
        </section>
    )
}
