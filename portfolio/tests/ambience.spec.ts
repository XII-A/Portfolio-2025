import { expect, test } from '@playwright/test'

type Loop = AudioBufferSourceNode | HTMLMediaElement
type ObservedWindow = Window & { tracks?: Set<Loop> }

test('a single shore loop plays after an ordinary interaction, independent of motion', async ({ page }) => {
    // Observe real playback without exposing player internals in the page.
    await page.addInitScript(() => {
        const tracks = new Set<Loop>()
        Object.assign(window, { tracks })
        if (typeof AudioBufferSourceNode !== 'undefined') {
            const start = AudioBufferSourceNode.prototype.start
            AudioBufferSourceNode.prototype.start = function (...args) {
                tracks.add(this)
                start.apply(this, args)
            }
        }
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
            tracks.add(this)
            return play.call(this)
        }
    })
    await page.goto('/')
    await expect(page.locator('.backdrop canvas, .sound, audio[controls]')).toHaveCount(0)
    await page.locator('h1').click()
    const playing = () =>
        page.evaluate(() => {
            const tracks = (window as ObservedWindow).tracks!
            const [track] = tracks
            if (tracks.size !== 1 || !track?.loop) return false
            if (track instanceof HTMLMediaElement) return !track.paused && track.currentTime > 0
            return track.context.state === 'running' && track.context.currentTime > 0 && !!track.buffer
        })
    await expect.poll(playing).toBe(true)
    await page.keyboard.press('Tab')
    await page.locator('h1').click()
    expect(await playing()).toBe(true)
})

test('autoplay is attempted immediately, retried when blocked and resumed after a tab switch', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(window, 'AudioContext', { value: undefined })
        let blocked = true
        const calls: string[] = []
        Object.assign(window, { calls })
        HTMLMediaElement.prototype.play = async function () {
            calls.push('play')
            if (blocked) {
                blocked = false
                throw new DOMException('Interaction required', 'NotAllowedError')
            }
        }
        HTMLMediaElement.prototype.pause = () => {
            calls.push('pause')
        }
    })
    const calls = () => page.evaluate(() => Reflect.get(window, 'calls'))
    const hide = (hidden: boolean) =>
        page.evaluate((value) => {
            Object.defineProperty(document, 'hidden', { configurable: true, value })
            document.dispatchEvent(new Event('visibilitychange'))
        }, hidden)
    await page.goto('/')
    expect(await calls()).toEqual(['play'])
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    expect(await calls()).toEqual(['play', 'play'])
    await hide(true)
    await page.keyboard.press('Tab')
    await hide(false)
    expect(await calls()).toEqual(['play', 'play', 'pause', 'play'])
})
