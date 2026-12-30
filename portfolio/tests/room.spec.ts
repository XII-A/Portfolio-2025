import { expect, test, type Page } from '@playwright/test'
import { landscapeView, makeCurtain, portraitView } from '../src/room/cloth'

async function checkView(page: Page, width: number, height: number, portrait: boolean) {
    await page.setViewportSize({ width, height })
    const image = page.locator('.still')
    await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.currentSrc))
        .toContain(portrait ? '/room/first-light-tall.webp' : '/room/first-light.webp')
    await image.evaluate((element: HTMLImageElement) => element.decode())
    const ratio = portrait ? 0.625 : 16 / 9
    const bounds = await image.boundingBox()
    expect(bounds!.width / bounds!.height).toBeCloseTo(ratio, 2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(width)
}

test.describe('touch screens', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

    test('the right camera loads on a phone and a tablet, even when rotating', async ({ page }) => {
        const requests: string[] = []
        page.on('request', (request) => {
            if (request.url().includes('/room/')) requests.push(request.url())
        })
        await page.goto('/')
        await checkView(page, 390, 844, true)
        expect(requests.some((url) => url.endsWith('/first-light.webp'))).toBeFalsy()
        expect(requests.some((url) => url.includes('/room/breeze'))).toBeFalsy()
        await checkView(page, 844, 390, false)
        await checkView(page, 768, 1024, true)
        await checkView(page, 667, 375, false)
        await checkView(page, 320, 568, true)
        await page.evaluate(() => document.fonts.ready)
        const controls = page.locator('.work button')
        await expect(controls).toHaveCount(5)
        for (const row of await controls.all()) {
            const label = row.locator('.project-subtitle')
            await expect(label).toHaveCSS('opacity', '1')
            await expect(label).toBeVisible()
            expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(44)
            expect((await row.locator('.project-title').boundingBox())!.height).toBeLessThan(24)
        }
    })

    test('work details open and return to the selected project on tap', async ({ page }) => {
        await page.goto('/')
        const item = page.locator('[data-project=procurement]')
        await item.tap()
        await expect(page.locator('#project-name')).toHaveText('Procurement')
        await expect(page.locator('#project-name')).toBeInViewport()
        await page.getByRole('button', { name: 'All work' }).tap()
        await expect(item).toBeFocused()
        await expect(item).toBeInViewport()
    })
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

test('the still and the projects are usable while the motion layer loads or fails', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    const pending = page.waitForRequest('**/room/breeze-tall.webp')
    let release!: () => void
    const hold = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route('**/room/breeze-tall.webp', async (route) => {
        await hold
        await route.abort()
    })
    try {
        await page.goto('/', { waitUntil: 'domcontentloaded' })
        await pending
        await expect(page.locator('.still')).toBeVisible()
        await expect(page.locator('.backdrop canvas[data-ready]')).toHaveCount(0)
        await page.locator('[data-project=riwaq]').click()
        await expect(page.locator('#project-name')).toBeFocused()
    } finally {
        release()
    }
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-project=riwaq]')).toBeFocused()
    await expect(page.locator('.backdrop canvas[data-ready]')).toHaveCount(0)
    await checkView(page, 1200, 740, false)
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
    for (const [width, height, portrait] of [
        [1366, 768, false],
        [390, 844, true],
        [844, 390, false]
    ] as const) {
        await checkView(page, width, height, portrait)
        await expect
            .poll(() => canvas.evaluateAll((els: HTMLCanvasElement[]) => (els[0] ? els[0].width / els[0].height : 0)))
            .toBeCloseTo(portrait ? 0.625 : 16 / 9, 2)
    }
    expect(layers).toEqual(['/room/breeze.webp', '/room/breeze-tall.webp'])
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
    await page.locator('[data-project=gitorian]').click()
    await expect(page.locator('#project-name')).toBeFocused()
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
        await page.getByRole('button', { name: /Riwaq Buildings/ }).click()
        await expect(page.locator('#project-name')).toBeFocused()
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
    await expect(page.locator('#project-name')).toHaveText('Riwaq Buildings')
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-project=riwaq]')).toBeFocused()
    expect(errors).toEqual([])
})

test('sunlight reaches the lettering while marks and hover targets stay independent', async ({ page }) => {
    await page.goto('/')
    const row = page.locator('[data-project=riwaq]')
    const supportsBlend = await page.evaluate(() => CSS.supports('mix-blend-mode', 'plus-lighter'))
    const blend = supportsBlend ? 'plus-lighter' : 'normal'
    for (const text of [
        page.locator('.intro h1'),
        page.locator('.bio'),
        row.locator('.project-title'),
        row.locator('.project-subtitle')
    ]) {
        await expect(text).toHaveCSS('mix-blend-mode', blend)
    }
    await expect(row.locator('img')).toHaveCSS('mix-blend-mode', 'normal')
    const before = await row.boundingBox()
    await row.hover()
    await expect(row.locator('svg')).toHaveCSS('opacity', '1')
    expect(await row.boundingBox()).toEqual(before)
    await row.click()
    await expect(page.locator('#project-name')).toHaveText('Riwaq Buildings')
    await expect(page.locator('.notes')).toHaveCSS('mix-blend-mode', blend)
    await expect(page.locator('#project-name img')).toHaveCSS('mix-blend-mode', 'normal')
})
