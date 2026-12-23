import { expect, test } from '@playwright/test'

// Cover narrow landscape phones, square windows and ultrawide monitors too.
// Test the fallback here. The main suite checks the same camera with WebGL.
const sizes = [
    [320, 480],
    [320, 568],
    [360, 640],
    [375, 667],
    [375, 812],
    [390, 844],
    [412, 915],
    [430, 932],
    [480, 640],
    [568, 320],
    [667, 375],
    [740, 360],
    [844, 390],
    [932, 430],
    [768, 1024],
    [820, 1180],
    [1024, 768],
    [1024, 1024],
    [1140, 1024],
    [1080, 1920],
    [1280, 720],
    [1440, 900],
    [1536, 864],
    [1600, 900],
    [1920, 1080],
    [2560, 1080],
    [3840, 2160]
] as const

test('navigation, inspection controls and paper contents fit across 27 viewport sizes', async ({ page }) => {
    test.slow()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('**/art/desk.glb', (route) => route.abort())
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await page.waitForFunction(
            ({ width, height }) =>
                document
                    .querySelector<HTMLElement>('.world')!
                    .style.transform.includes(`translate3d(${width / 2}px, ${height / 2}px`),
            { width, height }
        )
        for (const section of ['', 'about', 'experience', 'projects', 'skills', 'education', 'contact', 'index']) {
            await page.evaluate((id) => {
                window.location.hash = id
            }, section)
            await page.waitForFunction((id) => {
                if (!id) return !document.querySelector('dialog')
                if (id === 'index') return !!document.querySelector('.index-list')
                return document.querySelector<HTMLElement>('.artifact-stage')?.dataset['source'] === id
            }, section)
            const problems = await page.evaluate(async () => {
                const errors: string[] = []
                const dialog = document.querySelector('dialog')
                function separate(a: string, b: string) {
                    const r = document.querySelector(a)?.getBoundingClientRect()
                    const s = document.querySelector(b)?.getBoundingClientRect()
                    if (!r?.width || !s?.width) return
                    if (
                        Math.min(r.right, s.right) > Math.max(r.left, s.left) + 1 &&
                        Math.min(r.bottom, s.bottom) > Math.max(r.top, s.top) + 1
                    ) {
                        errors.push(a + ' overlaps ' + b)
                    }
                }
                const controls = dialog
                    ? '.back,.close,.log,.next,.flip-label,.artifact'
                    : '.clue,.object,.hud button,.hud a'
                for (const el of document.querySelectorAll(controls)) {
                    const r = el.getBoundingClientRect()
                    const label = el.getAttribute('aria-label') || el.textContent
                    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
                        errors.push(label + ' is off screen')
                    const target = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
                    if (!(el.closest('button,a') || el).contains(target)) errors.push(label + ' is covered')
                }
                if (!dialog) {
                    separate('.settings', '.identity')
                    for (const hint of ['.instructions', '.touch-tips']) {
                        separate('.connect', hint)
                        separate('.lens', hint)
                    }
                } else {
                    separate('.back', '.artifact')
                    separate('.back', '.document')
                    separate('.artifact', '.document')
                    separate('.log', '.next')
                    separate('.flip-label', '.document')
                    separate('.close', '#file-title')
                    const body = document.querySelector('.paper-body')!
                    if (body.scrollWidth > body.clientWidth + 1 || body.clientHeight < 99)
                        errors.push('No usable reading area')
                    const flip = document.querySelector<HTMLButtonElement>('.artifact')
                    if (flip) {
                        flip.click()
                        await new Promise(requestAnimationFrame)
                        const reverse = document.querySelector<HTMLElement>('.reverse')!
                        const r = reverse.getBoundingClientRect()
                        if (reverse.getAttribute('aria-hidden') !== 'false') errors.push('Card did not turn over')
                        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
                            errors.push('Reverse side is off screen')
                        if (
                            reverse.scrollHeight > reverse.clientHeight + 3 ||
                            reverse.scrollWidth > reverse.clientWidth + 3
                        )
                            errors.push('Reverse side content overflows')
                        for (const other of ['.back', '.document', '.flip-label']) separate('.reverse', other)
                    }
                }
                return errors
            })
            expect.soft(problems, `${width}×${height} ${section || 'home'}`).toEqual([])
        }
    }
})

test('the résumé and email remain available without JavaScript', async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 360, height: 640 } })
    try {
        await page.goto('/')
        await expect(page.getByRole('heading', { name: 'Abdulrazak Armanazi' })).toBeVisible()
        await expect(page.getByRole('link', { name: 'Download my CV' })).toHaveAttribute('href', '/cv.pdf')
        await expect(page.getByRole('link', { name: 'abdulrazakarmnazi@gmail.com' })).toBeVisible()
    } finally {
        await page.close()
    }
})
