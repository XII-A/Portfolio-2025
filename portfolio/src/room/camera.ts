import type { FileId } from '../portfolio'
import type { Layout, Point } from './layout'

export interface Pose extends Point {
    zoom: number
    pitch: number
    yaw: number
}

export type View = { canZoomIn: boolean; canZoomOut: boolean; atHome: boolean }
export type Frame = (pose: Pose) => void

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const zoomMin = 0.84
const zoomMax = 3
const fields = ['x', 'y', 'zoom', 'pitch', 'yaw'] as const

// Some WebKit builds accept the CSS syntax but paint 3D nodes in DOM order.
// Check the projected width once before first paint, without user-agent checks.
function projectsDepth() {
    const parent = document.createElement('div')
    const child = document.createElement('div')
    parent.style.cssText = 'position:fixed;visibility:hidden;perspective:400px'
    child.style.cssText = 'width:40px;height:1px;transform:translateZ(200px)'
    parent.append(child)
    document.body.append(parent)
    const projected = child.getBoundingClientRect().width
    parent.remove()
    return projected > 60
}

export const hasDepth = projectsDepth()

// Both the DOM papers and the WebGL foreground use this camera. Its focal
// length is expressed in CSS pixels, including on high-density displays.
export function createCamera(
    screen: HTMLElement,
    scene: HTMLElement,
    controls: HTMLElement,
    layout: Layout,
    notify: (view: View) => void
) {
    const { width, height, lens } = layout
    const home: Pose = { x: width / 2, y: height / 2, zoom: 1, pitch: 0, yaw: 0 }
    const pose = { ...home }
    let target = { ...pose }
    let returnTo: Pose | null = null
    let lastFrame = 0
    let frameId = 0
    let reduced = true
    let blocked = false
    let draw: Frame | undefined
    const touches = new Map<number, Point>()
    let start: Point | null = null
    let moved = false
    let eatClick = false
    let currentView: View | undefined
    screen.style.perspective = `${lens}px`

    function paint() {
        const { x, y, zoom, pitch, yaw } = pose
        // In flat compositors match the projection at the face of the papers.
        // Scaling the whole world keeps pan and zoom working in either case.
        const scale = hasDepth ? zoom : zoom / (1 - (zoom * layout.unit * 14) / lens)
        const transform =
            `translate3d(${width / 2}px,${height / 2}px,0) scale3d(${scale},${scale},${scale}) ` +
            `rotateX(${pitch}rad) rotateY(${yaw}rad) translate3d(${-x}px,${-y}px,0)`
        scene.style.transform = controls.style.transform = transform
        controls.style.setProperty('--label-scale', String(1 / scale))
        draw?.(pose)
    }

    function update(time: number) {
        frameId = 0
        const dt = clamp(time - lastFrame, 1, 64)
        lastFrame = time
        const damp = reduced ? 1 : 1 - Math.exp(-dt / (blocked ? 112 : moved && touches.size > 0 ? 24 : 76))
        let moving = false
        for (const key of fields) {
            pose[key] += (target[key] - pose[key]) * damp
            if (Math.abs(target[key] - pose[key]) < (key === 'x' || key === 'y' ? 0.05 : 0.00008))
                pose[key] = target[key]
            else moving = true
        }
        paint()
        if (moving) frameId = requestAnimationFrame(update)
    }

    function schedule() {
        if (!frameId) {
            lastFrame = performance.now()
            frameId = requestAnimationFrame(update)
        }
        if (blocked) return
        const view = {
            canZoomIn: target.zoom < zoomMax,
            canZoomOut: target.zoom > zoomMin,
            atHome: target.zoom === 1 && Math.hypot(target.x - home.x, target.y - home.y) < 1
        }
        if (
            currentView?.canZoomIn !== view.canZoomIn ||
            currentView.canZoomOut !== view.canZoomOut ||
            currentView.atHome !== view.atHome
        ) {
            currentView = view
            notify(view)
        }
    }

    function pan(dx: number, dy: number) {
        const limit = (n: number) => n * (0.088 + Math.max(0, 1 - 1 / target.zoom) * 0.45)
        target.x = clamp(target.x + dx, home.x - limit(width), home.x + limit(width))
        // At close range the desktop extends behind the lens. Keep the eye
        // above it so a downward drag cannot pass through the wooden surface.
        const eyeLine = layout.deskY - (height * 0.095) / target.zoom
        target.y = clamp(target.y + dy, home.y - limit(height), Math.min(home.y + limit(height), eyeLine))
        schedule()
    }

    function zoomBy(factor: number, anchor: Point = home) {
        if (blocked) return
        const previous = target.zoom
        target.zoom = clamp(previous * factor, zoomMin, zoomMax)
        const change = 1 / previous - 1 / target.zoom
        pan((anchor.x - home.x) * change, (anchor.y - home.y) * change)
    }

    function reset() {
        if (blocked) return
        target = { ...home }
        schedule()
    }

    function onWheel(e: WheelEvent) {
        if (blocked || e.ctrlKey || e.metaKey) return
        e.preventDefault()
        const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1)
        zoomBy(Math.exp(-clamp(delta, -200, 200) * 0.00185), { x: e.clientX, y: e.clientY })
    }

    function onDown(e: PointerEvent) {
        if (blocked || e.button !== 0) return
        const point = { x: e.clientX, y: e.clientY }
        if (touches.size === 0) {
            start = point
            moved = false
            eatClick = false
        }
        touches.set(e.pointerId, point)
        if (touches.size > 1) {
            moved = true
            eatClick = true
        }
    }

    function onMove(e: PointerEvent) {
        if (blocked) return
        const x = e.clientX
        const y = e.clientY
        const prev = touches.get(e.pointerId)
        if (!prev) {
            if (hasDepth && !reduced && !touches.size && e.pointerType === 'mouse') {
                target.yaw = (x / width - 0.5) * 0.056
                target.pitch = (0.5 - y / height) * 0.046
                schedule()
            }
            return
        }
        if (!moved && start && Math.hypot(x - start.x, y - start.y) < 6) return
        moved = true
        eatClick = true
        screen.dataset['dragging'] = 'true'
        if (!screen.hasPointerCapture(e.pointerId)) screen.setPointerCapture(e.pointerId)
        const second = [...touches].find(([id]) => id !== e.pointerId)?.[1]
        if (second) {
            const before = Math.hypot(prev.x - second.x, prev.y - second.y)
            const after = Math.hypot(x - second.x, y - second.y)
            if (before > 6 && after > 6) zoomBy(after / before, { x: (second.x + x) / 2, y: (second.y + y) / 2 })
        }
        const divisor = target.zoom * (second ? 2 : 1)
        pan((prev.x - x) / divisor, (prev.y - y) / divisor)
        touches.set(e.pointerId, { x, y })
    }

    function onUp(e: PointerEvent) {
        touches.delete(e.pointerId)
        if (!touches.size) {
            start = null
            moved = false
            delete screen.dataset['dragging']
        }
    }

    function onClick(e: MouseEvent) {
        if (eatClick && e.detail > 0) {
            e.preventDefault()
            e.stopImmediatePropagation()
            eatClick = false
        }
    }

    function onLeave(e: PointerEvent) {
        if (touches.has(e.pointerId) && !screen.hasPointerCapture(e.pointerId)) onUp(e)
        if (!blocked && !touches.size) {
            target.yaw = target.pitch = 0
            schedule()
        }
    }

    function onKey(e: KeyboardEvent) {
        if (blocked || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
        const step = (Math.min(width, height) * 0.17) / target.zoom
        switch (e.key) {
            case '+':
            case '=':
                zoomBy(1.28)
                break
            case '-':
            case '_':
                zoomBy(1 / 1.28)
                break
            case '0':
            case 'Escape':
            case 'Home':
                reset()
                break
            case 'ArrowRight':
                pan(step, 0)
                break
            case 'ArrowLeft':
                pan(-step, 0)
                break
            case 'ArrowUp':
                pan(0, -step)
                break
            case 'ArrowDown':
                pan(0, step)
                break
            default:
                return
        }
        e.preventDefault()
    }

    function inspect(id: FileId | null, modal: boolean) {
        if (modal && !blocked) {
            returnTo = { ...target, pitch: 0, yaw: 0 }
            touches.clear()
            delete screen.dataset['dragging']
        }
        blocked = modal
        if (id) {
            const item = layout.items[id]
            target = {
                x: item.x + (layout.portrait ? 0 : width * 0.099),
                y: item.y + (layout.portrait ? height * 0.105 : 0),
                zoom: Math.max(1.85, Math.min(2.48, returnTo?.zoom ?? 1)),
                pitch: reduced || !hasDepth ? 0 : 0.025,
                yaw: layout.portrait || reduced || !hasDepth ? 0 : item.x < width / 2 ? 0.052 : -0.052
            }
        } else if (returnTo) {
            target = { ...returnTo }
        }
        if (!modal) returnTo = null
        schedule()
    }

    function reveal(element: HTMLElement) {
        if (blocked || !element.matches(':focus-visible')) return
        const rect = element.getBoundingClientRect()
        if (rect.left < 8 || rect.right > width - 8 || rect.top < height * 0.09 || rect.bottom > height * 0.91) {
            reset()
        }
    }

    const lifetime = new AbortController()
    const { signal } = lifetime
    screen.addEventListener('wheel', onWheel, { passive: false, signal })
    screen.addEventListener('pointerdown', onDown, { signal })
    screen.addEventListener('pointermove', onMove, { signal })
    screen.addEventListener('pointerup', onUp, { signal })
    screen.addEventListener('pointercancel', onUp, { signal })
    screen.addEventListener(
        'lostpointercapture',
        (e) => {
            if (e.target === screen) onUp(e)
        },
        { signal }
    )
    screen.addEventListener('pointerleave', onLeave, { signal })
    screen.addEventListener('click', onClick, { capture: true, signal })
    window.addEventListener('keydown', onKey, { signal })
    paint()
    schedule()
    return {
        zoomBy,
        reset,
        inspect,
        reveal,
        renderWith(fn: Frame) {
            draw = fn
            paint()
        },
        motion(allow: boolean) {
            reduced = !allow
            if (reduced) target.pitch = target.yaw = 0
            schedule()
        },
        dispose() {
            lifetime.abort()
            cancelAnimationFrame(frameId)
        }
    }
}

export type Camera = ReturnType<typeof createCamera>
