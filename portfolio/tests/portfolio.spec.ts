import { expect, test, type Page } from '@playwright/test'

const names = ['About me', 'Experience', 'Projects', 'Skills', 'Education', 'Contact']

function item(page: Page, name: string) {
    return page.getByRole('button', { name: new RegExp('^Inspect ' + name, 'i') })
}

async function enter(page: Page, file = '') {
    await page.goto('/' + file)
    await page.locator('.clue-about img').evaluate((image: HTMLImageElement) => image.decode())
    await page.evaluate(() => document.fonts.ready)
}

test('browse every section, flip the photograph, inspect actual work, and contact the owner', async ({ page }) => {
    const misses: string[] = []
    page.on('pageerror', (error) => misses.push(error.message))
    page.on('response', (response) => {
        if (!response.ok() && response.status() !== 304) misses.push(response.url())
    })
    await enter(page)
    await item(page, 'About me').click()
    const modal = page.getByRole('dialog')
    for (const [i, name] of names.entries()) {
        await expect(modal.getByRole('heading', { name, exact: true })).toBeVisible()
        await expect(modal.locator('.kicker')).toContainText('0' + (i + 1))
        if (i === 0) {
            await modal.getByRole('button', { name: 'Flip over' }).click()
            await expect(modal.getByRole('button', { name: 'Flip to front' })).toHaveAccessibleDescription(/Armanazi/)
            await expect(modal.locator('.reverse img')).toHaveAttribute('src', '/me.jpg')
            await modal.getByRole('button', { name: 'Flip to front' }).click()
        }
        if (name === 'Projects') {
            await modal.locator('summary').filter({ hasText: 'Offline surveys' }).click()
            await expect(modal.getByText(/Expo app saves/)).toBeVisible()
            await expect(modal.getByRole('link', { name: 'Source code' })).toHaveAttribute(
                'href',
                'https://github.com/XII-A/gitorian'
            )
        }
        if (name === 'Contact') {
            await expect(modal.getByRole('link', { name: 'abdulrazakarmnazi@gmail.com' })).toHaveAttribute(
                'href',
                'mailto:abdulrazakarmnazi@gmail.com'
            )
        }
        await modal.locator('.next').click()
    }
    await expect(modal).toHaveCount(0)
    await expect(page).toHaveURL('/')
    expect(misses).toEqual([])
})

test('the index links directly to every section, including on a fresh visit', async ({ page }) => {
    await enter(page)
    await page.getByRole('button', { name: 'Portfolio index', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toHaveAccessibleName('Portfolio index')
    await expect(dialog.locator('.index-list button')).toHaveCount(names.length)
    await dialog.getByRole('checkbox', { name: 'Reduce motion' }).check()
    await expect(page.locator('main')).toHaveAttribute('data-motion', 'false')
    await dialog.getByRole('button', { name: /Contact/ }).click()
    await expect(dialog).toHaveAccessibleName('Contact')
    await page.reload()
    await expect(dialog.getByText('Get in touch', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: 'Index', exact: true }).click()
    await dialog.getByRole('button', { name: /Skills/ }).click()
    await expect(dialog.getByText('Spoken languages')).toBeVisible()
    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(dialog).toHaveCount(0)
})
test('hash links, browser history, keyboard access, focus and CV', async ({ page }) => {
    await enter(page, '#experience')
    await expect(page.getByText('Molham Team', { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    const target = item(page, 'Projects')
    await target.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(target).toBeFocused()
    await target.click()
    await page.goBack()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.goForward()
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Projects')
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Download CV' }).click()
    ])
    expect(download.suggestedFilename()).toBe('Abdulrazak-Armanazi-CV.pdf')
    expect(await download.failure()).toBeNull()
})

test('all six items are on screen and hit the correct target after resizing', async ({ page }) => {
    await enter(page)
    for (const [width, height] of [
        [320, 568],
        [390, 844],
        [430, 932],
        [768, 1024],
        [844, 390],
        [1024, 768],
        [1280, 720],
        [1920, 1080],
        [2560, 1080]
    ] as const) {
        await page.setViewportSize({ width, height })
        await expect
            .poll(() => page.locator('.world').evaluate((el) => el.style.transform))
            .toContain('translate3d(' + width / 2 + 'px, ' + height / 2 + 'px')
        const bad = await page.locator('.clue').evaluateAll((nodes) =>
            nodes
                .filter((node) => {
                    const { left, top, right, bottom, width, height } = node.getBoundingClientRect()
                    return (
                        left < 0 ||
                        top < 0 ||
                        right > innerWidth ||
                        bottom > innerHeight ||
                        width < 44 ||
                        height < 44 ||
                        !node.contains(document.elementFromPoint(left + width / 2, top + height / 2))
                    )
                })
                .map((node) => node.getAttribute('aria-label'))
        )
        expect(bad, width + '×' + height).toEqual([])
    }
})

test('drag, zoom, recenter, and toggles work with motion reduced', async ({ page, browserName }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await enter(page)
    await expect(page.locator('main')).toHaveAttribute('data-motion', 'false')
    if (browserName === 'chromium') {
        await expect(page.locator('.room')).toHaveAttribute('data-models', 'true')
        const lamp = page.getByRole('button', { name: 'Desk lamp' })
        await lamp.click()
        await expect(lamp).toHaveAttribute('aria-pressed', 'false')
        await page.locator('.phone').click()
        await expect(page.getByRole('dialog')).toHaveAccessibleName('Contact')
        await page.keyboard.press('Escape')
    }
    const sound = page.getByRole('button', { name: 'Ambient sound' })
    if (await page.evaluate(() => typeof AudioContext !== 'undefined')) {
        await sound.click()
        await expect(sound).toHaveAttribute('aria-pressed', 'true')
        await sound.click()
        await expect(sound).toHaveAttribute('aria-pressed', 'false')
    } else {
        await expect(sound).toHaveCount(0)
    }
    const getWidth = () => item(page, 'About me').evaluate((node) => node.getBoundingClientRect().width)
    const initial = await getWidth()
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(getWidth).toBeGreaterThan(initial * 1.24)
    const box = (await item(page, 'About me').boundingBox())!
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + 75, from.y + 56, { steps: 5 })
    await page.mouse.up()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect.poll(async () => (await item(page, 'About me').boundingBox())!.x).toBeGreaterThan(box.x + 50)
    await page.getByRole('button', { name: 'Reset view' }).click()
    await expect.poll(getWidth).toBeCloseTo(initial, 0)
    await page.keyboard.press('-')
    await expect.poll(getWidth).toBeLessThan(initial * 0.9)
    await page.keyboard.press('0')
    await expect.poll(getWidth).toBeCloseTo(initial, 0)
})

test('desk, papers, and CV stay available without WebGL or browser storage', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get() {
                throw new Error('Private mode')
            }
        })
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = new Proxy(original, {
            apply(fn, canvas, args) {
                return String(args[0]).includes('webgl') ? null : Reflect.apply(fn, canvas, args)
            }
        })
    })
    await enter(page)
    await expect(page.locator('.room')).toHaveAttribute('data-models', 'false')
    await expect(page.locator('img[src="/art/props/Phone.webp"]')).toBeVisible()
    await page.locator('.lamp-switch').click()
    await expect(page.locator('img[src="/art/props/LampOff.webp"]')).toBeVisible()
    await page.locator('.phone').click()
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Contact')
    await page.keyboard.press('Escape')
    await page.locator('.stack').click()
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Portfolio index')
    await page
        .getByRole('dialog')
        .getByRole('button', { name: /About me/ })
        .click()
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Download CV' })).toHaveAttribute('href', '/cv.pdf')
})
