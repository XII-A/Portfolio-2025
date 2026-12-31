import { expect, test, type Page } from '@playwright/test'
import { landscapeView, makeCurtain, portraitView } from '../src/room/cloth'
import type { Camera } from '../src/room/renderer'

const ratios = { wall: 624 / 1350, portrait: 0.625, landscape: 16 / 9 }
const photos = { wall: 'wall.webp', portrait: 'first-light-tall.webp', landscape: 'first-light.webp' }

async function checkView(page: Page, width: number, height: number, camera: Camera) {
    await page.setViewportSize({ width, height })
    const image = page.locator('.still')
    await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.currentSrc))
        .toContain('/room/' + photos[camera])
    await image.evaluate((element: HTMLImageElement) => element.decode())
    const light = page.locator('.sunprint')
    if (camera === 'wall') {
        await expect(light).toBeHidden()
    } else {
        await expect
            .poll(() => light.evaluate((element: HTMLImageElement) => element.currentSrc))
            .toContain(camera === 'portrait' ? '/room/sunprint-tall.webp' : '/room/sunprint.webp')
        await expect(light).toHaveCSS('opacity', '1')
    }
    const bounds = await image.boundingBox()
    expect(bounds!.width / bounds!.height).toBeCloseTo(ratios[camera], 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(width)
}

test.describe('touch screens', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

    test('phone layouts leave room for browser controls and carry the light into the list', async ({ page }) => {
        await page.goto('/')
        await page.evaluate(() => document.fonts.ready)
        // The same phone can have several usable heights as the address bar changes.
        for (const [width, height] of [
            [430, 776],
            [430, 786],
            [430, 932],
            [430, 752],
            [430, 612], // X's in-app browser with the post visible
            [390, 844],
            [375, 667],
            [360, 640],
            [320, 568]
        ] as const) {
            await page.setViewportSize({ width, height })
            const layout = await page.evaluate(() => {
                const bounds = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
                const room = bounds('.room')
                const photo = bounds('.backdrop')
                return {
                    height: document.documentElement.scrollHeight,
                    footerSpace: innerHeight - bounds('.links').bottom,
                    gap: bounds('.work').top - bounds('.overview').bottom,
                    arrow: bounds('.project-link').width,
                    subtitles: [...document.querySelectorAll('.project-subtitle')].some((el) => el.clientWidth),
                    coversRoom:
                        photo.top <= room.top + 1 && photo.bottom >= room.bottom - 1 && photo.width >= room.width - 1,
                    coversViewport: room.top === 0 && room.width === innerWidth && room.bottom === innerHeight
                }
            })
            expect(layout.height).toBeLessThanOrEqual(height + 1)
            expect(layout.footerSpace).toBeGreaterThanOrEqual(43)
            expect(layout.gap).toBeGreaterThanOrEqual(14)
            expect(layout.arrow).toBeGreaterThanOrEqual(44)
            expect(layout.subtitles).toBe(false)
            expect(layout.coversRoom).toBe(true)
            expect(layout.coversViewport).toBe(true)
        }
    })

    test('the wall meets the browser controls in the same color as the page', async ({ page }) => {
        await page.goto('/')
        for (const height of [776, 612]) {
            await page.setViewportSize({ width: 430, height })
            const edges = await page.evaluate(() => {
                const color = getComputedStyle(document.documentElement).backgroundColor
                const fade = getComputedStyle(document.querySelector('.room')!, '::after')
                const strip = (edge: 'top' | 'bottom') => {
                    const style = getComputedStyle(document.body, edge === 'top' ? '::before' : '::after')
                    return [
                        style.position,
                        style[edge],
                        style.backgroundColor,
                        style.pointerEvents,
                        parseFloat(style.height)
                    ]
                }
                return {
                    color,
                    body: getComputedStyle(document.body).backgroundColor,
                    fade: fade.content !== 'none' && fade.backgroundImage.includes(color),
                    top: strip('top'),
                    bottom: strip('bottom')
                }
            })
            expect(edges.color).not.toBe('rgb(0, 0, 0)')
            expect(edges.body).toBe(edges.color)
            expect(edges.fade).toBe(true)
            for (const strip of [edges.top, edges.bottom]) {
                expect(strip.slice(0, 4)).toEqual(['fixed', '0px', edges.color, 'none'])
                expect(strip[4]).toBeGreaterThanOrEqual(5)
            }
        }
    })

    test('the right camera loads on a phone and a tablet, even when rotating', async ({ page }) => {
        const requests: string[] = []
        page.on('request', (request) => {
            if (request.url().includes('/room/')) requests.push(request.url())
        })
        await page.goto('/')
        await checkView(page, 390, 844, 'wall')
        expect(requests.filter((url) => url.endsWith('.webp')).map((url) => new URL(url).pathname)).toEqual([
            '/room/wall.webp'
        ])
        await checkView(page, 844, 390, 'landscape')
        await checkView(page, 768, 1024, 'portrait')
        await checkView(page, 667, 375, 'landscape')
        await checkView(page, 568, 320, 'landscape')
        await checkView(page, 320, 568, 'wall')
        await page.evaluate(() => document.fonts.ready)
        const projects = page.locator('.project')
        await expect(projects).toHaveCount(5)
        for (const row of await projects.all()) {
            await expect(row.locator('.project-copy')).toBeHidden()
            await expect(row.locator('.project-subtitle')).toBeHidden()
            expect((await row.getByRole('button').boundingBox())!.height).toBeGreaterThanOrEqual(44)
            expect((await row.locator('.project-title').boundingBox())!.height).toBeLessThan(24)
        }
    })
})

test('rotating while the light map loads never exposes its data to the reader', async ({ page }) => {
    await page.goto('/')
    const light = page.locator('.sunprint')
    await expect(light).toHaveCSS('opacity', '1')
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route('**/room/sunprint-tall.webp', async (route) => {
        await hold
        await route.continue()
    })
    try {
        const pending = page.waitForRequest('**/room/sunprint-tall.webp')
        await page.setViewportSize({ width: 768, height: 1024 })
        await pending
        await expect(light).toHaveCSS('opacity', '0')
        await expect(page.locator('.still')).toBeVisible()
        await page.locator('.project button').first().click()
        await expect(page.locator('.preview.visible strong')).toHaveText('Slick ERP')
    } finally {
        release()
    }
    await expect(light).toHaveCSS('opacity', '1')
    await expect(page.locator('.preview.visible strong')).toHaveText('Slick ERP')
})

test('the first breeze moves the loose hem, then settles without disturbing the rail', () => {
    for (const view of [landscapeView, portraitView]) {
        const movement = (far: boolean, rate: number) => {
            const curtain = makeCurtain(view, far)
            const project = (v: Float32Array, i: number) => v[i]! / (1 - v[i + 2]! / view.lens)
            // Measure the fabric in the visible crop, excluding the mesh's padded edges.
            const reach = () => {
                let distance = 0
                for (let i = 0; i < curtain.rest.length; i += 3) {
                    const y = project(curtain.rest, i + 1) + view.height / 2
                    if (y < 0 || y > view.height * (view.portrait ? 0.62 : 0.94)) continue
                    distance = Math.max(distance, project(curtain.rest, i) - project(curtain.position, i))
                }
                return distance / view.width
            }
            let peak = 0
            for (let i = 1; i <= rate * 5; i++) {
                curtain.advance(1 / rate, i / rate)
                if (i === rate * 2.5) peak = reach()
            }
            expect(curtain.position.slice(0, 3)).toEqual(curtain.rest.slice(0, 3))
            return { peak, rest: reach() }
        }
        const near = movement(false, 30)
        expect(near.peak).toBeGreaterThan(0.005)
        expect(near.peak).toBeLessThan(0.025)
        expect(near.rest).toBeLessThan(near.peak / 2)
        expect(movement(true, 30).peak).toBeLessThan(near.peak)
        expect(movement(false, 60).peak).toBeCloseTo(near.peak, 4)
    }
})

test('the shafts of light follow different folds and settle with the fabric', () => {
    for (const view of [landscapeView, portraitView]) {
        const cloth = makeCurtain(view)
        cloth.advance(0, 0)
        expect([...cloth.rays]).toEqual([0, 0, 0, 0, 0, 0])
        for (let frame = 1; frame <= 60; frame++) cloth.advance(1 / 30, frame / 30)
        const shifts = [cloth.rays[0]!, cloth.rays[2]!, cloth.rays[4]!]
        const openings = [cloth.rays[1]!, cloth.rays[3]!, cloth.rays[5]!]
        expect(shifts.every((shift) => shift < -1 && shift > -view.width * 0.025)).toBeTruthy()
        expect(Math.max(...shifts) - Math.min(...shifts)).toBeGreaterThan(1)
        expect(Math.max(...openings) - Math.min(...openings)).toBeGreaterThan(0.1)
        // Moving the clock without advancing the cloth leaves the light untouched.
        const snapshot = cloth.rays.slice()
        cloth.advance(0, 60)
        expect(cloth.rays).toEqual(snapshot)
        for (let frame = 61; frame <= 135; frame++) cloth.advance(1 / 30, frame / 30)
        for (const offset of [0, 2, 4]) expect(Math.abs(cloth.rays[offset]!)).toBeLessThan(1)
    }
})

test('the phone breeze moves the leaf shadow and hem while the plaster stays fixed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const canvas = page.locator('.backdrop canvas[data-ready]')
    const ranges = await canvas.evaluate(async (scene: HTMLCanvasElement) => {
        // Sample small patches immediately after a draw, before WebGL clears its buffer.
        const patch = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const samples = [
            { x: 184, y: 269, min: 255, max: 0 }, // tip of the ivy
            { x: 339, y: 520, min: 255, max: 0 }, // linen edge
            { x: 100, y: 55, min: 255, max: 0 } // shaded wall
        ]
        const start = performance.now()
        while (performance.now() - start < 8000) {
            await new Promise(requestAnimationFrame)
            samples.forEach(({ x, y }, i) => patch.drawImage(scene, x - 4, y - 4, 8, 8, i, 0, 1, 1))
            const data = patch.getImageData(0, 0, samples.length, 1).data
            if (!data[8]) continue
            for (const [i, point] of samples.entries()) {
                const light = data[i * 4]!
                point.min = Math.min(point.min, light)
                point.max = Math.max(point.max, light)
            }
            if (samples.slice(0, 2).every((point) => point.max - point.min > 23)) break
        }
        return samples.map((point) => point.max - point.min)
    })
    expect(ranges[0]).toBeGreaterThan(23)
    expect(ranges[1]).toBeGreaterThan(23)
    expect(ranges[2]).toBeLessThan(5)
})

test('the still and the projects are usable while the motion layer loads or fails', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    const pending = page.waitForRequest('**/room/breeze-wall.webp')
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route('**/room/breeze-wall.webp', async (route) => {
        await hold
        await route.abort()
    })
    try {
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        await pending
        await expect(page.locator('.still')).toBeVisible()
        await expect(page.locator('.backdrop canvas[data-ready]')).toHaveCount(0)
        const button = page.locator('[data-project=riwaq] button')
        await button.click()
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('.preview.visible strong')).toHaveText('Riwaq Buildings')
    } finally {
        release()
    }
    await expect(page.locator('.backdrop canvas[data-ready]')).toHaveCount(0)
    await checkView(page, 1200, 740, 'landscape')
    await expect(page.locator('.backdrop canvas[data-ready]')).toHaveCount(1)
})

test('the animated canvas follows the picture, reduced motion and a lost WebGL context', async ({ page }) => {
    const errors: string[] = []
    const layers: string[] = []
    page.on('request', (r) => {
        if (r.url().includes('/room/breeze')) layers.push(new URL(r.url()).pathname)
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const canvas = page.locator('.backdrop canvas[data-ready]')
    for (const [width, height, camera] of [
        [1366, 768, 'landscape'],
        [390, 844, 'wall'],
        [768, 1024, 'portrait'],
        [375, 667, 'wall'],
        [844, 390, 'landscape']
    ] as const) {
        await checkView(page, width, height, camera)
        await expect
            .poll(() => canvas.evaluateAll((els: HTMLCanvasElement[]) => (els[0] ? els[0].width / els[0].height : 0)))
            .toBeCloseTo(ratios[camera], 2)
    }
    expect(layers).toEqual(['/room/breeze.webp', '/room/breeze-wall.webp', '/room/breeze-tall.webp'])
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(canvas).toHaveCount(0)
    await expect(page.locator('.still')).toBeVisible()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(canvas).toHaveCount(1)
    const extension = await canvas.evaluateHandle(
        (node: HTMLCanvasElement) => node.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
    )
    await extension.evaluate((gl) => gl.loseContext())
    await expect(canvas).toHaveCount(0)
    await expect(page.locator('.still')).toBeVisible()
    const project = page.getByRole('link', { name: 'Visit Gitorian' })
    await project.focus()
    await expect(project).toBeFocused()
    await expect(page.locator('.preview.visible strong')).toHaveText('Gitorian')
    await extension.evaluate((gl) => gl.restoreContext())
    await expect(canvas).toHaveCount(1)
    expect(errors).toEqual([])
})

test('projects are usable during a slow image load and without WebGL', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.addInitScript(() => {
        const canvas = HTMLCanvasElement.prototype
        canvas.getContext = new Proxy(canvas.getContext, {
            apply(target, receiver, args) {
                if (args[0] === 'webgl2') return null
                return Reflect.apply(target, receiver, args)
            }
        })
    })
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route('**/room/first-light*.webp', async (route) => {
        await hold
        await route.continue()
    })
    try {
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        await expect(page.locator('.backdrop')).toHaveAttribute('data-loading', '')
        await page.getByRole('link', { name: 'Riwaq Buildings' }).focus()
        await expect(page.locator('.preview.visible strong')).toHaveText('Riwaq Buildings')
    } finally {
        release()
    }
    await page.waitForLoadState('load')
    await expect(page.locator('.backdrop')).not.toHaveAttribute('data-loading', '')
    await expect(page.locator('.backdrop')).toHaveCSS('opacity', '1')
    await expect(page.locator('canvas')).toHaveCount(0)
    expect(
        await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('/room/breeze')))
    ).toBeFalsy()
    await expect(page.locator('.preview.visible strong')).toHaveText('Riwaq Buildings')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('link', { name: 'Visit Riwaq Buildings' })).toBeFocused()
    expect(errors).toEqual([])
})

test('sunlight reaches the lettering while marks and hover targets stay independent', async ({ page }) => {
    await page.goto('/')
    const row = page.locator('[data-project=riwaq]')
    const room = page.locator('.room')
    const supportsBlend = await page.evaluate(() => CSS.supports('mix-blend-mode', 'plus-lighter'))
    await expect(room).toHaveCSS('pointer-events', 'none')
    await expect(room).toHaveCSS('mix-blend-mode', supportsBlend ? 'plus-lighter' : 'normal')
    await expect(row.locator('.project-title')).toHaveCSS('mix-blend-mode', 'normal')
    const emblem = row.locator('img')
    await expect(emblem).toHaveCSS('mix-blend-mode', 'normal')
    const gold = await emblem.evaluate((image) => getComputedStyle(image).filter)
    const before = await row.boundingBox()
    await row.hover()
    await expect(row.locator('svg')).toHaveCSS('opacity', '1')
    await expect(emblem).toHaveCSS('filter', gold)
    expect(await row.boundingBox()).toEqual(before)
    await expect(page.locator('.preview.visible strong')).toHaveText('Riwaq Buildings')
    await expect(page.locator('.preview.visible')).toHaveCSS('mix-blend-mode', 'normal')
})

test('the painted surface stays registered with both camera crops and a scrolled page', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    test.skip(!(await page.evaluate(() => CSS.supports('mix-blend-mode', 'plus-lighter'))), 'Uses solid colors')
    const surface = page.locator('.portfolio')
    for (const [width, height, paint] of [
        [1440, 900, 'pigment.webp'],
        [2560, 720, 'pigment.webp'],
        [768, 1024, 'pigment-tall.webp'],
        [844, 390, 'pigment.webp']
    ] as const) {
        await page.setViewportSize({ width, height })
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
        const title = await page.locator('.intro').boundingBox()
        const scene = await page.locator('.backdrop').boundingBox()
        expect(title!.x).toBeGreaterThanOrEqual(scene!.x)
        await expect
            .poll(() =>
                surface.evaluate((el, file) => {
                    const film = getComputedStyle(el, '::after')
                    return [film.mixBlendMode, film.pointerEvents, film.backgroundImage.includes('/room/' + file)]
                }, paint)
            )
            .toEqual(['multiply', 'none', true])
        await expect
            .poll(() =>
                surface.evaluate((el) => {
                    const image = document.querySelector('.backdrop')!.getBoundingClientRect()
                    const ink = el.getBoundingClientRect()
                    const style = getComputedStyle(el, '::after')
                    const [x, y, w, h] = (style.backgroundPosition + ' ' + style.backgroundSize)
                        .split(' ')
                        .map(parseFloat)
                    return Math.max(
                        Math.abs(x! + ink.left - image.left),
                        Math.abs(y! + ink.top - image.top),
                        Math.abs(w! - image.width),
                        Math.abs(h! - image.height)
                    )
                })
            )
            .toBeLessThan(1)
    }
})

test('increased contrast preserves the solid type and project controls', async ({ page }) => {
    await page.emulateMedia({ contrast: 'more' })
    await page.goto('/')
    await expect(page.locator('.room')).toHaveCSS('mix-blend-mode', 'normal')
    await page.locator('.project').first().focus()
    await expect(page.locator('.preview.visible strong')).toHaveText('Slick ERP')
})
