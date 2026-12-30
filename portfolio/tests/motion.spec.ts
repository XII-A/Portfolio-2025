import { expect, test, type Page } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

async function open(page: Page) {
    await page.goto('/')
    await page.evaluate(async () => {
        await document.fonts.ready
        for (const animation of document.querySelector('.portfolio')!.getAnimations({ subtree: true })) {
            animation.finish()
        }
    })
}

test('early keyboard focus reveals its controls without skipping the rest of the entrance', async ({ page }) => {
    await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
            for (const animation of document.querySelector('.portfolio')!.getAnimations({ subtree: true })) {
                animation.pause()
                animation.currentTime = 0
            }
        })
    })
    await page.goto('/')
    const twitter = page.getByRole('link', { name: 'Twitter' })
    await expect(twitter).toHaveCSS('pointer-events', 'none')
    await page.keyboard.press('Tab')
    await twitter.focus()
    await expect(page.locator('.links')).toHaveCSS('opacity', '1')
    expect(await twitter.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('1')
    await expect(page.locator('h1')).toHaveCSS('opacity', '0')
})

test('resizing keeps the staggered project entrance from replaying', async ({ page }) => {
    await open(page)
    const projects = page.locator('.project')
    const delays = await projects.evaluateAll((rows) =>
        rows.map((row) => Math.round(parseFloat(getComputedStyle(row).animationDelay) * 1000))
    )
    expect(delays).toEqual([310, 347, 384, 421, 458])
    await expect(projects.first()).toHaveCSS('animation-duration', '0.85s')

    for (const width of [735, 1280]) {
        await page.setViewportSize({ width, height: 690 })
        await expect(page.locator('.project button')).toHaveCount(width === 735 ? 5 : 0)
        const replays = await page
            .locator('.work')
            .evaluate(
                (work) =>
                    work
                        .getAnimations({ subtree: true })
                        .filter((a) => a instanceof CSSAnimation && a.animationName === 'arrive').length
            )
        expect(replays).toBe(0)
    }
})

test('keyboard changes are immediate and the next pointer hover animates again', async ({ page }) => {
    await open(page)
    const portfolio = page.locator('.portfolio')
    const rows = page.locator('.project')
    const current = page.locator('.preview.visible')
    await rows.first().focus()
    for (const key of ['ArrowDown', 'ArrowUp', 'Escape', 'Tab']) {
        await page.keyboard.press(key)
        const transitions = await portfolio.evaluate((root) =>
            root
                .getAnimations({ subtree: true })
                .filter((a) => a instanceof CSSTransition)
                .map((a) => a.transitionProperty)
        )
        expect(transitions, key).toEqual([])
        if (key === 'ArrowDown') await expect(current.locator('strong')).toHaveText('Slick Surveys')
        if (key === 'Escape') await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
    }

    const mark = rows.last().locator('img')
    await mark.evaluate((img: HTMLImageElement) => {
        img.addEventListener('transitionrun', (event) => {
            if (event.propertyName === 'transform') img.dataset.moved = 'true'
        })
    })
    await rows.last().hover()
    await expect(mark).toHaveAttribute('data-moved', 'true')
    await expect(current).toHaveCSS('opacity', '1')
    await page.locator('.bio a').first().focus()
    await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
})

test('a keyboard scroll keeps the selection until the mouse moves again', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 })
    await open(page)
    const last = page.locator('.project').last()
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    // Park the mouse on Procurement. Bringing the overview into view moves Slick ERP under it.
    await page.mouse.move(70, 110)
    await page.keyboard.press('Tab')
    await last.getByRole('button').focus()
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.keyboard.press('Enter')
    const preview = page.locator('.preview.visible')
    expect(await preview.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0)
    await expect(page.locator('.project:hover .project-title')).toHaveText('Slick ERP')
    await expect(last).toHaveAttribute('data-active', '')
    await expect(preview.locator('strong')).toHaveText('Riwaq Buildings')
    await page.mouse.move(75, 110)
    await expect(preview.locator('strong')).toHaveText('Slick ERP')
})

test('one description finishes fading out before the next one fades in', async ({ page }) => {
    await open(page)
    await page.locator('.project').first().hover()
    await expect(page.locator('.preview.visible')).toHaveCSS('opacity', '1')
    // Inspect the generated transitions at the moment the preview changes, independent of frame rate.
    const fade = await page
        .locator('.project')
        .nth(1)
        .evaluate(async (next) => {
            const overview = document.querySelector('.overview')!
            const previous = overview.querySelector('.preview.visible')!
            await new Promise<void>((resolve) => {
                const observer = new MutationObserver(() => {
                    observer.disconnect()
                    resolve()
                })
                observer.observe(overview, { subtree: true, attributes: true, attributeFilter: ['class'] })
                next.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
            })
            function opacity(node: Element) {
                return node
                    .getAnimations()
                    .find((a) => a instanceof CSSTransition && a.transitionProperty === 'opacity')!
                    .effect!.getComputedTiming()
            }
            return {
                clear: Number(opacity(previous).endTime),
                start: opacity(overview.querySelector('.preview.visible')!).delay
            }
        })
    expect(fade.clear).toBeGreaterThan(0)
    expect(fade.start).toBeGreaterThanOrEqual(fade.clear)
})

test('contact targets stay still at the bottom edge and adjacent tips skip the delay', async ({ page }) => {
    await open(page)
    const twitter = page.getByRole('link', { name: 'Twitter' })
    const bounds = (await twitter.boundingBox())!
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height - 0.75)
    await expect.poll(() => twitter.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('1')
    expect(await twitter.boundingBox()).toEqual(bounds)
    const next = page.getByRole('link', { name: 'Instagram' })
    await next.hover()
    expect(await next.evaluate((el) => getComputedStyle(el, '::after').transitionDelay)).toBe('0s')
    expect(await twitter.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('0')
    await expect.poll(() => next.evaluate((el) => getComputedStyle(el, '::after').opacity)).toBe('1')
})

test('pressing a link or a compact preview scales only the artwork', async ({ page }) => {
    await open(page)
    await page.evaluate(() => document.addEventListener('click', (event) => event.preventDefault()))
    const project = page.locator('[data-project=gitorian]')
    for (const width of [1280, 735]) {
        await page.setViewportSize({ width, height: 690 })
        const control = project.locator(width === 1280 ? 'a' : 'button')
        await control.hover()
        const bounds = await control.boundingBox()
        await page.mouse.down()
        await expect(project.locator('.project-title')).toHaveCSS('scale', '0.97')
        expect(await control.boundingBox()).toEqual(bounds)
        if (width === 735) await expect(project.locator('svg')).toHaveCSS('scale', 'none')
        await page.mouse.up()
        await expect(project.locator('.project-title')).toHaveCSS('scale', 'none')
    }
})

test('reduced motion keeps feedback without moving the text or artwork', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    const row = page.locator('[data-project=riwaq]')
    await row.hover()
    const preview = page.locator('.preview.visible')
    await expect(preview).toHaveCSS('opacity', '1')
    await expect(preview).toHaveCSS('translate', 'none')
    await expect(preview).toHaveCSS('transition-property', /opacity/)
    await expect(row.locator('.project-title')).toHaveCSS('transition-property', /color/)
    await expect(row.locator('.project-title')).toHaveCSS('transform', 'none')
    await expect(row.locator('img')).toHaveCSS('transform', 'none')
    await expect(row.locator('svg')).toHaveCSS('transform', 'none')
    await page.mouse.down()
    await expect(row.locator('.project-title')).toHaveCSS('scale', 'none')
    await page.mouse.move(0, 0)
    await page.mouse.up()
    await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
})
