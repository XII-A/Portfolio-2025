const source = '/room/shore.mp3'
const volume = 0.43

interface Playback {
    play(): Promise<void>
    pause(): void
}

function createPlayer(): Playback {
    // Keep one decoded loop, even if the browser defers several resume requests.
    const context = new AudioContext()
    const gain = context.createGain()
    gain.gain.value = 0
    gain.connect(context.destination)
    let timer = 0

    async function load() {
        const response = await fetch(source)
        if (!response.ok) throw new Error('Audio unavailable')
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        const sea = context.createBufferSource()
        sea.buffer = buffer
        sea.loop = true
        sea.connect(gain)
        sea.start()
    }
    const track = load()

    function fade(to: number, seconds: number) {
        const now = context.currentTime
        gain.gain.cancelScheduledValues(now)
        gain.gain.setTargetAtTime(to, now, seconds)
    }

    return {
        async play() {
            clearTimeout(timer)
            await Promise.all([context.resume(), track])
            if (!document.hidden) fade(volume, 0.36)
        },
        pause() {
            fade(0, 0.075)
            clearTimeout(timer)
            timer = window.setTimeout(() => void context.suspend(), 525)
        }
    }
}

export function setupAmbience() {
    let player: Playback | undefined
    // An autoplay attempt can stay pending, so register before calling play().
    // Mouse activation happens on press, while touch and pen activate on release.
    const gestures = ['pointerdown', 'pointerup', 'keydown', 'click']

    function stopListening() {
        for (const event of gestures) document.removeEventListener(event, start, true)
    }

    async function start() {
        if (document.hidden) return
        if (!player) {
            try {
                player = createPlayer()
            } catch {
                const audio = new Audio(source)
                audio.loop = true
                audio.volume = volume
                player = audio
            }
        }
        try {
            await player.play()
            stopListening()
        } catch (error) {
            // A blocked start can be retried by a gesture. A missing file cannot.
            if (!(error instanceof DOMException && error.name === 'NotAllowedError')) stopListening()
        }
    }

    function sync() {
        if (document.hidden) {
            stopListening()
            player?.pause()
            return
        }
        for (const event of gestures) document.addEventListener(event, start, { capture: true, passive: true })
        void start()
    }
    document.addEventListener('visibilitychange', sync)
    sync()
}
