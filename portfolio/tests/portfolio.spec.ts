import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const names = ['Gitorian', 'Riwaq Buildings', 'Slick ERP', 'Procurement', 'Field Surveys']

test('work and contact links are usable without leaving the room', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('I’m Abdulrazak Armanazi.')
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.locator('.backdrop')).toHaveCSS('pointer-events', 'none')
    await expect(page.locator('.backdrop a, .backdrop button')).toHaveCount(0)
    const work = page.locator('.work')
    for (const name of names) {
        const button = work.getByRole('button', { name })
        await button.click()
        await expect(page.locator('#project-name')).toHaveText(name)
        await expect(page.locator('.notes p')).toHaveCount(2)
        await expect(page.locator('.visit a').first()).toHaveAttribute('href', /^https:\/\//)
        await expect(page.locator('#project-name')).toBeFocused()
        await page.getByRole('button', { name: 'All work' }).click()
        await expect(button).toBeFocused()
        await expect(page.locator('#project')).toBeHidden()
    }
    await expect(page.locator('footer a')).toHaveCount(6)
    await expect(page.getByRole('link', { name: 'Email' })).toHaveAttribute(
        'href',
        'mailto:abdulrazakarmnazi@gmail.com'
    )
    const cv = page.getByRole('link', { name: 'Résumé' })
    const response = await page.request.get((await cv.getAttribute('href'))!)
    expect(response.headers()['content-type']).toContain('application/pdf')
})

test('keyboard access, cycling and return focus', async ({ page }) => {
    await page.goto('/')
    const rows = page.locator('.work button')
    await rows.nth(0).focus()
    await page.keyboard.press('ArrowUp')
    await expect(rows.last()).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Field Surveys' })).toBeVisible()
    await page.getByRole('button', { name: /Next project/ }).click()
    await expect(page.locator('#project-name')).toHaveText('Gitorian')
    await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute(
        'href',
        'https://github.com/XII-A/gitorian'
    )
    await page.keyboard.press('Escape')
    await expect(rows.first()).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(rows.nth(1)).toBeFocused()
})

test('accessibility of the portfolio and project views', async ({ page }) => {
    await page.goto('/')
    for (const showProject of [false, true]) {
        if (showProject) await page.locator('.work button').first().click()
        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(results.violations.map((rule) => [rule.id, rule.nodes.map((n) => n.target)])).toEqual([])
    }
})

test('reduced motion uses the static artwork, and sound is opt-in', async ({ page }) => {
    const audio: string[] = []
    page.on('request', (r) => {
        if (r.url().includes('.mp3')) audio.push(r.url())
    })
    await page.goto('/')
    await page.locator('.still').evaluate((image: HTMLImageElement) => image.decode())
    await expect(page.locator('.backdrop canvas')).toHaveCount(0)
    expect(audio).toEqual([])
    const toggle = page.getByRole('button', { name: 'Sea sounds' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    // The native media player in WebKit does not surface MP3 requests in Playwright.
    // Both playback paths signal readiness only after decoding or starting playback.
    await expect(toggle).toHaveAttribute('data-playing', '')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await toggle.click()
    await expect(toggle).not.toHaveAttribute('data-playing', '')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('status')).toBeEmpty()
})
