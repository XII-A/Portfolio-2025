import { expect, test, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

async function visit(page: Page) {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.room')).toHaveAttribute('data-models', 'true')
    await page.evaluate(() => document.fonts.ready)
}
const span = (page: Page) => page.locator('.clue-about').evaluate((el) => el.getBoundingClientRect().width)

test('mouse wheel retains the pointer anchor, returns from inspection, and respects zoom limits', async ({ page }) => {
    await visit(page)
    const start = (await page.locator('.clue-about').boundingBox())!
    const anchor = { x: start.x + start.width / 2, y: start.y + start.height / 2 }
    await page.mouse.move(anchor.x, anchor.y)
    await page.mouse.wheel(0, -180)
    await expect.poll(() => span(page)).toBeGreaterThan(start.width * 1.29)
    const magnified = (await page.locator('.clue-about').boundingBox())!
    expect(magnified.x + magnified.width / 2).toBeCloseTo(anchor.x, -1)
    expect(magnified.y + magnified.height / 2).toBeCloseTo(anchor.y, -1)
    await page.mouse.click(anchor.x, anchor.y)
    await expect(page.getByRole('dialog')).toHaveAccessibleName('About me')
    await page.keyboard.press('Escape')
    await expect.poll(() => span(page)).toBeCloseTo(magnified.width, 0)
    for (let i = 0; i < 6; i++) await page.keyboard.press('+')
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled()
    for (let i = 0; i < 8; i++) await page.keyboard.press('-')
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeDisabled()
    await page.keyboard.press('Home')
    await expect.poll(() => span(page)).toBeCloseTo(start.width, 0)
})

test('two fingers zoom without opening an item, and tapping still works', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
        baseURL,
        hasTouch: true,
        isMobile: true,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2
    })
    try {
        const page = await context.newPage()
        await visit(page)
        const original = await span(page)
        const cdp = await context.newCDPSession(page)
        const points = (spread: number) => [
            { x: 195 - spread, y: 355, id: 1 },
            { x: 195 + spread, y: 355, id: 2 }
        ]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(40) })
        for (const d of [50, 66, 79])
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(d) })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect.poll(() => span(page)).toBeGreaterThan(original * 1.7)
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await page.getByRole('button', { name: 'Reset view' }).tap()
        await expect.poll(() => span(page)).toBeCloseTo(original, 0)
        await page.locator('.clue-projects').tap()
        await expect(page.getByRole('dialog')).toHaveAccessibleName('Projects')
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 182, y: 685 }] })
        for (const y of [645, 600, 530, 470]) {
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 182, y }] })
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect.poll(() => page.locator('.paper-body').evaluate((el) => el.scrollTop)).toBeGreaterThan(30)
        await page.locator('.artifact').tap()
        await expect(page.getByRole('button', { name: 'Flip to front' })).toHaveAccessibleDescription(/Offline surveys/)
    } finally {
        await context.close()
    }
})

test('the board remains interactive through loss and restoration of a graphics context', async ({ page }) => {
    await visit(page)
    const extension = await page
        .locator('canvas.models')
        .evaluateHandle((el: HTMLCanvasElement) => el.getContext('webgl2')!.getExtension('WEBGL_lose_context')!)
    await extension.evaluate((api) => api.loseContext())
    await expect(page.locator('.room')).toHaveAttribute('data-models', 'false')
    await page.locator('.phone').click()
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Contact')
    await extension.evaluate((api) => api.restoreContext())
    await expect(page.locator('.room')).toHaveAttribute('data-models', 'true')
    await page.keyboard.press('Escape')
    await page.locator('.clue-experience').click()
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Experience')
})

test('copy email uses the supplied address and reports success', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('/#contact')
    await page.getByRole('button', { name: 'Copy email' }).click()
    await expect(page.getByRole('dialog').getByRole('status')).toHaveText('Email copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('abdulrazakarmnazi@gmail.com')
})

test('the board, index and all six sections pass automated accessibility checks', async ({ page }) => {
    await visit(page)
    for (const route of ['', 'index', 'about', 'experience', 'projects', 'skills', 'education', 'contact']) {
        if (route) {
            await page.evaluate((hash) => {
                location.hash = hash
            }, route)
            await expect(page.locator('dialog')).toBeVisible()
            await expect(page.locator('.artifact-stage')).toHaveCount(route === 'index' ? 0 : 1)
            if (route !== 'index') await expect(page.locator('.artifact-stage')).toHaveAttribute('data-source', route)
        }
        const result = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
        expect
            .soft(
                result.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
                route || 'home'
            )
            .toEqual([])
    }
})
