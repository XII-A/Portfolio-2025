const source = '/room/mersin.mp3'
// Both files include the 5 dB reduction for devices that ignore audio.volume.
const volume = 0.85
const fadeInSeconds = 5
const peakLimit = 10 ** (-36 / 20)

interface Playback {
    play(): Promise<void>
    pause(): void
    setBreeze?(strength: number): void
}

function nativePlayer(): Playback {
    const audio = new Audio(source)
    audio.loop = true
    audio.volume = 0
    let frame = 0

    return {
        async play() {
            await audio.play()
            if (document.hidden || frame) return
            const start = performance.now()
            function fade(now: number) {
                const progress = Math.max(0, (now - start) / (fadeInSeconds * 1000))
                audio.volume = volume * Math.min(1, progress)
                if (progress < 1) frame = requestAnimationFrame(fade)
            }
            frame = requestAnimationFrame(fade)
        },
        pause() {
            cancelAnimationFrame(frame)
            frame = 0
            audio.pause()
            audio.volume = 0
        }
    }
}

function createPlayer(): Playback {
    // Share one master fade across both loops and all autoplay retries.
    const context = new AudioContext()
    const gain = context.createGain()
    gain.gain.value = 0
    // Leave the quiet dynamics untouched. Only clamp samples above -36 dBFS
    // after summing both loops, regardless of their relative positions.
    const ceiling = context.createWaveShaper()
    ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) =>
        Math.max(-peakLimit, Math.min(peakLimit, i / 1024 - 1))
    )
    gain.connect(ceiling).connect(context.destination)
    let linen: AudioParam | undefined
    let requestedLinen = false
    let timer = 0

    async function loop(path: string, output: GainNode) {
        const response = await fetch(path)
        if (!response.ok) throw new Error('Audio unavailable')
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        const track = context.createBufferSource()
        track.buffer = buffer
        track.loop = true
        track.connect(output)
        track.start()
    }
    const apartment = loop(source, gain)

    async function loadLinen() {
        requestedLinen = true
        const rustle = context.createGain()
        rustle.gain.value = 0
        rustle.connect(gain)
        try {
            await loop('/room/linen.mp3', rustle)
            linen = rustle.gain
        } catch {
            // The apartment ambience can play on its own.
            rustle.disconnect()
        }
    }

    function fade(to: number, seconds: number) {
        const now = context.currentTime
        const current = gain.gain.value
        gain.gain.cancelScheduledValues(now)
        gain.gain.setValueAtTime(current, now)
        gain.gain.linearRampToValueAtTime(to, now + seconds)
    }

    return {
        async play() {
            clearTimeout(timer)
            await Promise.all([context.resume(), apartment])
            if (!document.hidden) fade(volume, fadeInSeconds)
        },
        pause() {
            fade(0, 0.3)
            clearTimeout(timer)
            timer = window.setTimeout(() => void context.suspend(), 525)
        },
        setBreeze(strength) {
            // Still views only need the apartment. Let the linen arrive independently
            // and start from silence even if it loads in the middle of a gust.
            if (context.state !== 'running') return
            if (!requestedLinen && strength > 0) void loadLinen()
            linen?.setTargetAtTime(strength, context.currentTime, 0.16)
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
                player = nativePlayer()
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
    return (strength: number) => player?.setBreeze?.(strength)
}
