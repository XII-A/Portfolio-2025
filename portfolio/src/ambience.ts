const source = '/room/shore.mp3'
const volume = 0.43

interface Playback {
    play(): Promise<void>
    pause(): void
}

function nativeAudio(): Playback {
    const audio = new Audio(source)
    audio.loop = true
    audio.volume = volume
    return audio
}

function waves(): Playback {
    // Start the context on the tap. Only the sound the visitor requests is fetched.
    const context = new AudioContext()
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(context.destination)
    let timer = 0
    let playing = false
    let track: Promise<void> | undefined

    async function load() {
        const response = await fetch(source)
        if (!response.ok) throw new Error('Audio unavailable')
        const sea = context.createBufferSource()
        sea.buffer = await context.decodeAudioData(await response.arrayBuffer())
        sea.loop = true
        sea.connect(gain)
        sea.start()
    }

    function fade(to: number, seconds: number) {
        const now = context.currentTime
        gain.gain.cancelScheduledValues(now)
        gain.gain.setTargetAtTime(to, now, seconds)
    }

    return {
        async play() {
            playing = true
            clearTimeout(timer)
            try {
                await Promise.all([context.resume(), (track ??= load())])
            } catch (error) {
                track = undefined
                throw error
            }
            if (playing) fade(volume, 0.36)
        },
        pause() {
            playing = false
            fade(0, 0.075)
            clearTimeout(timer)
            timer = window.setTimeout(() => void context.suspend(), 525)
        }
    }
}

export function setupAmbience(button: HTMLButtonElement) {
    const notice = document.querySelector<HTMLElement>('.notice')!
    let player: Playback | undefined
    let enabled = false
    let action = 0
    let message = 0

    function paint() {
        button.dataset.tip = enabled ? 'Mute' : 'Sound on'
        button.setAttribute('aria-pressed', String(enabled))
    }

    async function update() {
        const current = ++action
        paint()
        button.removeAttribute('data-playing')
        button.removeAttribute('aria-busy')
        if (!enabled || document.hidden) {
            player?.pause()
            return
        }
        button.setAttribute('aria-busy', 'true')
        try {
            player ??= typeof AudioContext === 'function' ? waves() : nativeAudio()
            await player.play()
            if (current === action) button.dataset.playing = ''
        } catch {
            if (current !== action) return
            enabled = false
            paint()
            player?.pause()
            notice.textContent = 'Couldn’t play the sea sounds. Try again.'
            message = window.setTimeout(() => (notice.textContent = ''), 3500)
        } finally {
            if (current === action) button.removeAttribute('aria-busy')
        }
    }
    button.addEventListener('click', () => {
        enabled = !enabled
        clearTimeout(message)
        notice.textContent = ''
        void update()
    })
    document.addEventListener('visibilitychange', update)
}
