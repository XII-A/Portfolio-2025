import { expect, test, type Page } from '@playwright/test'

type Loop = AudioBufferSourceNode | HTMLMediaElement
type ObservedWindow = typeof window & { tracks: Set<Loop>; gains: GainNode[]; ceiling?: WaveShaperNode }

async function observePlayback(page: Page) {
    // Observe real playback without exposing player internals in the page.
    await page.addInitScript(() => {
        const tracks = new Set<Loop>()
        const gains: GainNode[] = []
        Object.assign(window, { tracks, gains })
        if (typeof AudioContext !== 'undefined') {
            const createWaveShaper = AudioContext.prototype.createWaveShaper
            AudioContext.prototype.createWaveShaper = function () {
                const ceiling = createWaveShaper.call(this)
                Object.assign(window, { ceiling })
                return ceiling
            }
            const createGain = AudioContext.prototype.createGain
            AudioContext.prototype.createGain = function () {
                const gain = createGain.call(this)
                gains.push(gain)
                return gain
            }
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
}

test('reduced motion plays just the apartment ambience after an ordinary interaction', async ({ page }) => {
    await observePlayback(page)
    let requestedLinen = false
    page.on('request', (request) => {
        if (request.url().endsWith('/room/linen.mp3')) requestedLinen = true
    })
    await page.goto('/')
    await expect(page.locator('.backdrop canvas, .sound, audio[controls]')).toHaveCount(0)
    await page.locator('h1').click()
    const playing = () =>
        page.evaluate(() => {
            const tracks = (window as ObservedWindow).tracks
            const [track] = tracks
            if (tracks.size !== 1 || !track?.loop) return false
            if (track instanceof HTMLMediaElement) {
                return track.currentSrc.endsWith('/room/mersin.mp3') && !track.paused && track.currentTime > 0
            }
            return track.context.state === 'running' && track.context.currentTime > 0 && !!track.buffer
        })
    await expect.poll(playing).toBe(true)
    await page.keyboard.press('Tab')
    await page.locator('h1').click()
    expect(await playing()).toBe(true)
    expect(requestedLinen).toBe(false)
})

test('the breeze varies only the linen across cameras and settles on the still', async ({ page }) => {
    await observePlayback(page)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.locator('h1').click()
    const canvas = page.locator('.backdrop canvas[data-ready]')
    const webAudio = await page.evaluate(() => typeof AudioContext !== 'undefined')
    const levels = () => page.evaluate(() => (window as ObservedWindow).gains.map((node) => node.gain.value))
    // Measure from the first audible frame. Autoplay or decoding can delay it.
    const fade = await page.evaluate(async () => {
        const { tracks, gains } = window as ObservedWindow
        function level() {
            const [track] = tracks
            return track instanceof HTMLMediaElement ? track.volume : (gains[0]?.gain.value ?? 0)
        }
        const timeout = performance.now() + 10000
        while (!level() && performance.now() < timeout) await new Promise(requestAnimationFrame)
        const atStart = level()
        const start = performance.now()
        while (level() < 0.84 && performance.now() < timeout) await new Promise(requestAnimationFrame)
        return { atStart, end: level(), elapsed: (performance.now() - start) / 1000 }
    })
    expect(fade.atStart).toBeLessThan(0.4)
    expect(fade.end).toBeCloseTo(0.85, 1)
    expect(fade.elapsed).toBeCloseTo((5 * (0.85 - fade.atStart)) / 0.85, 0)
    for (const [width, height] of [
        [390, 844],
        [960, 540],
        [600, 960]
    ] as const) {
        await page.setViewportSize({ width, height })
        await expect
            .poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.width / el.height))
            .toBeCloseTo(width / height, 2)
        if (!webAudio) {
            // The native fallback keeps the same loop playing through rotation.
            await expect
                .poll(() =>
                    page.evaluate(() => {
                        const { tracks } = window as ObservedWindow
                        const [track] = tracks
                        return tracks.size === 1 && track instanceof HTMLMediaElement && track.loop && !track.paused
                    })
                )
                .toBe(true)
            continue
        }
        let min = 1,
            max = 0
        await expect
            .poll(
                async () => {
                    const [master, rustle] = await levels()
                    expect(master).toBeGreaterThan(0.8)
                    expect(master).toBeLessThanOrEqual(0.86)
                    if (rustle === undefined) return 0
                    min = Math.min(min, rustle)
                    max = Math.max(max, rustle)
                    return max - min
                },
                { timeout: 8000, intervals: [120] }
            )
            .toBeGreaterThan(0.12)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(canvas).toHaveCount(0)
    if (!webAudio) return
    await expect.poll(async () => (await levels())[1]).toBeLessThan(0.005)
    expect((await levels())[0]).toBeGreaterThan(0.8)
    const peaks = await page.evaluate(() =>
        [...(window as ObservedWindow).tracks].map((track) => {
            if (!(track instanceof AudioBufferSourceNode) || !track.loop || !track.buffer) return 0
            let peak = 0
            for (let ch = 0; ch < track.buffer.numberOfChannels; ch++) {
                for (const sample of track.buffer.getChannelData(ch)) peak = Math.max(peak, Math.abs(sample))
            }
            return peak
        })
    )
    // Even peaks that coincide should stay below the ceiling without clipping.
    expect(peaks).toHaveLength(2)
    for (const peak of peaks) expect(peak).toBeGreaterThan(0)
    const limit = 10 ** (-36 / 20)
    expect(peaks[0]! + peaks[1]!).toBeLessThan(limit)
    const curve = await page.evaluate(() => Array.from((window as ObservedWindow).ceiling!.curve!))
    expect(Math.max(...curve)).toBeCloseTo(limit, 6)
    expect(Math.min(...curve)).toBeCloseTo(-limit, 6)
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
