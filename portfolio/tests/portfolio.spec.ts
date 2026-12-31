import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const projects = ['Slick ERP', 'Slick Surveys', 'Procurement / SCM', 'Gitorian', 'Riwaq Buildings']
const destinations = [
    ['Gitorian', 'https://gitorian.netlify.app/'],
    ['Riwaq Buildings', 'https://riwaqbuildings.com/']
] as const

test('only public projects link out, and contact and résumé links stay available', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('I’m Abdulrazak Armanazi.')
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.locator('.backdrop')).toHaveCSS('pointer-events', 'none')
    await expect(page.locator('.room a, .room button, .work button')).toHaveCount(0)
    await expect(page.locator('.project-title')).toHaveText(projects)
    await expect(page.locator('.work a')).toHaveCount(destinations.length)
    await expect(page.locator('footer a')).toHaveCount(6)
    const twitter = page.getByRole('link', { name: 'Twitter', exact: true })
    await expect(twitter).toHaveAttribute('href', 'https://x.com/Chrono_Mania')
    await expect(twitter).toHaveAttribute('data-tip', 'Twitter')
    await expect(page.getByRole('link', { name: 'Email' })).toHaveAttribute(
        'href',
        'mailto:abdulrazakarmnazi@gmail.com'
    )
    const cv = page.getByRole('link', { name: 'Résumé' })
    const response = await page.request.get((await cv.getAttribute('href'))!)
    expect(response.headers()['content-type']).toContain('application/pdf')
})

test('moving between projects replaces only the introduction, without moving the list', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const work = page.locator('.work')
    const initial = await work.boundingBox()
    const bio = page.locator('.bio')
    const visible = page.locator('.preview.visible')
    for (const [index, name] of projects.entries()) {
        const row = page.locator('.project').nth(index)
        await row.hover()
        await expect(bio).toHaveCSS('opacity', '0')
        await expect(visible.locator('strong')).toHaveText(name)
        const description = await row.locator('.project-copy').textContent()
        await expect(visible.locator('p')).toHaveText(description!)
        const target = work.getByRole('group', { name }).or(work.getByRole('link', { name }))
        await expect(target).toHaveAccessibleDescription(description!.replace(/\s+/g, ' ').trim())
        expect(await work.boundingBox()).toEqual(initial)
    }
    await page.locator('h1').hover()
    await expect(bio).toHaveCSS('opacity', '1')
    await expect(visible).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Molham Team' })).toBeVisible()
})

test('a fast sweep keeps the previous description until the pointer settles', async ({ page }) => {
    await page.goto('/')
    const rows = page.locator('.project')
    const title = page.locator('.preview.visible strong')
    await rows.first().hover()
    await expect(title).toHaveText('Slick ERP')

    // Cross all remaining rows in a single frame, independent of browser speed.
    const during = await rows.evaluateAll((items) => {
        for (let i = 1; i < items.length; i++) {
            items[i - 1]!.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
            items[i]!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
        }
        return document.querySelector('.preview.visible strong')?.textContent
    })
    expect(during).toBe('Slick ERP')
    await expect(title).toHaveText('Riwaq Buildings')
})

test('keyboard focus previews each row, Escape restores the bio and Tab leaves the list', async ({ page }) => {
    await page.goto('/')
    const rows = page.locator('.project')
    const title = page.locator('.preview.visible strong')
    await rows.first().focus()
    await expect(title).toHaveText('Slick ERP')
    await page.keyboard.press('ArrowUp')
    await expect(rows.last().getByRole('link')).toBeFocused()
    await expect(title).toHaveText('Riwaq Buildings')
    await page.keyboard.press('Escape')
    await expect(title).toHaveCount(0)
    await expect(rows.last().getByRole('link')).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(title).toHaveText('Slick ERP')
    await page.keyboard.press('Shift+Tab')
    // WebKit can skip links in the tab order according to the browser's keyboard settings.
    await expect(page.locator('.work :focus')).toHaveCount(0)
    await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
})

async function followPublicLinks(page: Page, touch: boolean) {
    const original = page.url()
    for (const [name, url] of destinations) {
        // Exercise actual navigation without relying on either live service in CI.
        await page.context().route(url, (route) => route.fulfill({ body: name, contentType: 'text/html' }))
        const link = page.getByRole('link', { name: 'Visit ' + name })
        await expect(link).toHaveAttribute('href', url)
        const opened = page.waitForEvent('popup')
        if (touch) {
            const bounds = await link.boundingBox()
            expect(bounds!.width).toBeGreaterThanOrEqual(44)
            expect(bounds!.height).toBeGreaterThanOrEqual(44)
            await link.tap()
        } else {
            // The title itself should be clickable on desktop, even away from the arrow.
            const title = await page.getByText(name, { exact: true }).and(page.locator('.project-title')).boundingBox()
            await page.mouse.click(title!.x + 12, title!.y + title!.height / 2)
        }
        const external = await opened
        await expect(external).toHaveURL(url)
        await external.close()
        await expect(page).toHaveURL(original)
        await expect(page.locator('.work')).toBeVisible()
    }
}

test('one click goes directly to each public project', async ({ page }) => {
    await page.goto('/')
    await followPublicLinks(page, false)
})

test.describe('touch screens', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

    test('tap a project to preview it, tap again or outside to dismiss', async ({ page }) => {
        await page.goto('/')
        await page.evaluate(() => document.fonts.ready)
        const work = page.locator('.work')
        const list = await work.boundingBox()
        const visible = page.locator('.preview.visible')
        const buttons = work.getByRole('button')
        await expect(buttons).toHaveCount(projects.length)
        await expect(page.locator('.project-copy:visible')).toHaveCount(0)
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(844)

        for (const [index, name] of projects.entries()) {
            const row = page.locator('.project').nth(index)
            const button = buttons.nth(index)
            const description = await row.locator('.project-copy').textContent()
            await row.locator('.project-title').tap()
            await expect(visible.locator('strong')).toHaveText(name)
            await expect(visible.locator('p')).toHaveText(description!)
            await expect(button).toHaveAccessibleDescription(description!.replace(/\s+/g, ' ').trim())
            await expect(button).toHaveAttribute('aria-pressed', 'true')
            await expect(work.locator('[aria-pressed="true"]')).toHaveCount(1)
            await expect(page.locator('.bio')).toHaveCSS('opacity', '0')
            expect(await work.boundingBox()).toEqual(list)
            expect(page.context().pages()).toHaveLength(1)
        }

        await buttons.last().tap()
        await expect(visible).toHaveCount(0)
        await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
        await buttons.first().tap()
        await page.touchscreen.tap(185, 110)
        await expect(visible).toHaveCount(0)
        await expect(work.locator('[aria-pressed="true"]')).toHaveCount(0)
        await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
    })

    test('dismissing a preview over a bio link does not open it', async ({ page }) => {
        await page.context().route('https://molhamteam.com/**', (route) => route.fulfill({ body: 'Molham Team' }))
        await page.goto('/')
        await page.evaluate(() => document.fonts.ready)
        const bioLink = page.getByRole('link', { name: 'Molham Team' })
        const bounds = await bioLink.boundingBox()
        await page.locator('.work button').first().tap()
        await expect(page.locator('.bio')).toHaveCSS('opacity', '0')
        await page.touchscreen.tap(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2)
        await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
        expect(page.context().pages()).toHaveLength(1)
    })

    test('only the separate arrow opens a public project, with no preview required', async ({ page }) => {
        await page.goto('/')
        await followPublicLinks(page, true)
        await expect(page.locator('.project[data-active]')).toHaveCount(0)
        await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
    })

    test('phones and tablets keep the selected project and preview in view', async ({ page }) => {
        await page.goto('/')
        await page.evaluate(() => document.fonts.ready)
        for (const [width, height] of [
            [320, 568],
            [375, 667],
            [568, 320],
            [844, 390],
            [1180, 820]
        ] as const) {
            await page.setViewportSize({ width, height })
            const button = page.locator('.work button').last()
            if (height > width) await expect(button).toBeInViewport({ ratio: 0.99 })
            await button.tap()
            await expect(page.locator('.preview.visible strong')).toHaveText('Riwaq Buildings')
            await expect(page.locator('.preview.visible')).toBeInViewport({ ratio: 0.99 })
            await expect(button).toBeInViewport({ ratio: 0.99 })
            await button.tap()
            await expect(page.locator('.preview.visible')).toHaveCount(0)
        }
    })
})

test('resizing mid-preview swaps between touch controls and desktop focus targets', async ({ page }) => {
    await page.goto('/')
    const row = page.locator('[data-project=procurement]')
    await row.hover()
    await expect(page.locator('.preview.visible strong')).toHaveText('Procurement / SCM')
    await page.setViewportSize({ width: 430, height: 900 })
    await expect(page.locator('.preview.visible')).toHaveCount(0)
    await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.bio')).toHaveCSS('opacity', '1')
    await row.getByRole('button').click()
    await expect(row.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(page.locator('.work button')).toHaveCount(0)
    await row.focus()
    await expect(page.locator('.preview.visible strong')).toHaveText('Procurement / SCM')
})

test('the desktop and touch layouts pass automated accessibility checks', async ({ page }) => {
    await page.goto('/')
    for (const mode of ['bio', 'preview', 'compact', 'selected']) {
        if (mode === 'preview') await page.locator('.project').first().focus()
        if (mode === 'compact') await page.setViewportSize({ width: 390, height: 844 })
        if (mode === 'selected') await page.locator('.work button').last().click()
        // Measure the visible text after the bio and description finish crossfading.
        const text = mode === 'preview' || mode === 'selected' ? '.preview.visible' : '.bio'
        await expect(page.locator(text)).toHaveCSS('opacity', '1')
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(
            results.violations.map((rule) => [rule.id, rule.nodes.map((n) => n.target)]),
            mode
        ).toEqual([])
    }
})

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })
    test('the landing page still contains all five descriptions and both destinations', async ({ page }) => {
        await page.goto('/')
        await expect(page.locator('.project-copy:visible')).toHaveCount(projects.length)
        for (const [name, url] of destinations) {
            await expect(page.getByRole('link', { name: 'Visit ' + name })).toHaveAttribute('href', url)
        }
    })
})
