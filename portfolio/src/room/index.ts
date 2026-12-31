import type { Camera, renderer } from './renderer'

// A Blob lets the browser decode the large WebP away from the input thread.
// Reuse the exact response behind <picture>. If it isn't cached, upload the
// visible element directly so animation never needs a second photo download.
async function cachedPhoto(src: string) {
    try {
        const response = await fetch(src, { mode: 'same-origin', cache: 'only-if-cached' })
        if (response.ok) return await createImageBitmap(await response.blob())
    } catch {
        // The HTTP cache may be disabled.
    }
}

// Keep the photograph in the DOM. It is also the reduced-motion and WebGL fallback.
export function setupRoom(reduced: MediaQueryList, setBreeze: (strength: number) => void) {
    const stage = document.querySelector<HTMLElement>('.backdrop')!
    const still = stage.querySelector<HTMLImageElement>('.still')!
    const sunprint = stage.querySelector<HTMLImageElement>('.sunprint')!
    const portfolio = document.querySelector<HTMLElement>('.portfolio')!
    const sources = still.closest('picture')!.querySelectorAll('source')
    const wall = matchMedia(sources[0]!.media)
    const portrait = matchMedia(sources[1]!.media)
    const camera = (): Camera => (wall.matches ? 'wall' : portrait.matches ? 'portrait' : 'landscape')
    const layersByView = {
        wall: '/room/breeze-wall.webp',
        portrait: '/room/breeze-tall.webp',
        landscape: '/room/breeze.webp'
    }
    const canvas = document.createElement('canvas')
    const layers = new Map<string, Promise<Blob>>()
    const loading = new Set<string>()
    let room: ReturnType<typeof renderer> = null
    let started = false
    let lost = false
    let onScreen = true
    let frame = 0,
        last = 0
    let painted = ''

    // On slow connections start the light fade when the first picture arrives.
    if (!still.complete) stage.dataset.loading = ''

    function size() {
        const width = Math.min(still.naturalWidth, Math.round(stage.clientWidth * Math.min(2, devicePixelRatio)))
        if (!width) return
        const height = Math.round((width * still.naturalHeight) / still.naturalWidth)
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width
            canvas.height = height
        }
    }

    // Only the two wide views have a separate projected paint pass.
    function alignPaint() {
        if (wall.matches) return
        const frame = stage.getBoundingClientRect()
        const page = portfolio.getBoundingClientRect()
        const origin = `${frame.left - page.left}px ${frame.top - page.top}px`
        portfolio.style.setProperty('--paint-frame', `${origin} / ${frame.width}px ${frame.height}px`)
    }

    function tick(now: number) {
        // The room moves slowly. Leave display frames free for taps and typography.
        if (room && now - last >= 1000 / 30 - 1) {
            const dt = last ? Math.min(1 / 6, (now - last) / 1000) : 0
            last = now
            setBreeze(room.draw(dt))
            if (!canvas.hasAttribute('data-ready')) canvas.dataset.ready = ''
        }
        frame = requestAnimationFrame(tick)
    }

    async function mount() {
        started = true
        try {
            // Give the photograph and links a paint before a cold graphics
            // driver is allowed to hold up the main thread.
            await new Promise(requestAnimationFrame)
            const { renderer } = await import('./renderer')
            if (reduced.matches || document.hidden || !onScreen) {
                started = false
                return
            }
            room = renderer(canvas)
            if (!room) return
            stage.append(canvas)
            sync()
        } catch (error) {
            if (import.meta.env.DEV) console.warn('Using the still photograph.', error)
        }
    }

    async function prepare(src: string, view: Camera) {
        if (!room || loading.has(src)) return
        const target = room
        loading.add(src)
        const path = layersByView[view]
        let photo: ImageBitmap | undefined
        let detail: ImageBitmap | undefined
        try {
            // Only request the layers after we know this camera can animate.
            await target.compile(view)
            if (room !== target || view !== camera() || reduced.matches) return
            if (!layers.has(path)) {
                layers.set(
                    path,
                    fetch(path).then((response) => response.blob())
                )
            }
            const blob = await layers.get(path)!
            // The coverage channel also masks the light maps. Preserve their
            // full colour precision when uploading transparent pixels.
            detail = await createImageBitmap(blob, { premultiplyAlpha: 'none' })
            photo = await cachedPhoto(src)
            if (room !== target || still.currentSrc !== src || view !== camera() || reduced.matches || lost) return
            size()
            room.setView(photo ?? still, detail, sunprint, view)
            painted = src
            sync()
        } catch (error) {
            layers.delete(path)
            if (import.meta.env.DEV) console.warn('Using the still photograph.', error)
        } finally {
            photo?.close()
            detail?.close()
            loading.delete(src)
        }
    }

    function sync() {
        cancelAnimationFrame(frame)
        last = 0
        // A <picture> may still be loading the new view when an orientation change fires.
        if (still.complete) stage.removeAttribute('data-loading')
        const view = camera()
        const ready = (wall.matches ? [still] : [still, sunprint]).every((image) => {
            if (!image.complete || !image.naturalWidth) return false
            const sources = image.closest('picture')!.querySelectorAll('source')
            const src = view === 'landscape' ? image.src : sources[view === 'wall' ? 0 : 1]!.srcset
            return image.currentSrc === new URL(src, document.baseURI).href
        })
        // Never show the data half of the old lighting map while rotating.
        stage.toggleAttribute('data-unlit', !ready)
        if (!ready || reduced.matches || lost || painted !== still.currentSrc) canvas.removeAttribute('data-ready')
        const paused = !ready || !onScreen || reduced.matches || document.hidden || lost
        if (paused || painted !== still.currentSrc) setBreeze(0)
        if (paused) return
        if (!started) {
            void mount()
            return
        }
        if (!room) return
        if (painted !== still.currentSrc) {
            void prepare(still.currentSrc, view)
            return
        }
        frame = requestAnimationFrame(tick)
    }

    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault()
        lost = true
        room = null
        painted = ''
        sync()
    })
    canvas.addEventListener('webglcontextrestored', () => {
        lost = false
        started = false
        sync()
    })
    still.addEventListener('load', sync)
    still.addEventListener('error', sync)
    sunprint.addEventListener('load', sync)
    sunprint.addEventListener('error', sync)
    wall.addEventListener('change', sync)
    portrait.addEventListener('change', sync)
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    const layout = new ResizeObserver(() => {
        size()
        alignPaint()
    })
    layout.observe(stage)
    layout.observe(portfolio)
    layout.observe(stage.parentElement!)
    // The landscape camera stays fixed on short, scrollable screens.
    window.addEventListener(
        'scroll',
        () => {
            if (!portrait.matches) alignPaint()
        },
        { passive: true }
    )
    new IntersectionObserver((entries) => {
        onScreen = entries[0]!.isIntersecting
        sync()
    }).observe(stage)
    sync()
}
