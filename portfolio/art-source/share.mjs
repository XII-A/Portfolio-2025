// Capture the real room (no outside renderer or separately maintained layout).
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 4198 }, logLevel: 'error' })
await server.listen()
let browser
try {
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
    const page = await browser.newPage({
        viewport: { width: 1200, height: 630 },
        reducedMotion: 'reduce',
        deviceScaleFactor: 1
    })
    await page.goto(server.resolvedUrls.local[0])
    await page.waitForSelector('.room[data-models="true"]')
    await page.addStyleTag({ content: '.hud-bottom,.settings{display:none}.masthead{top:18px}' })
    await page.evaluate(async () => {
        await Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode())])
    })
    await page.waitForLoadState('networkidle')
    await page.screenshot({ type: 'jpeg', quality: 91, path: 'public/share.jpg' })
} finally {
    await browser?.close()
    await server.close()
}
