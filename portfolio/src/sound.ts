// Original, opt-in room tone and foley. Keep the rain quiet enough to leave
// space for short, close sounds when paper or switches move.
export function roomAudio() {
    const context = new AudioContext()
    const main = context.createGain()
    main.gain.value = 0.38
    main.connect(context.destination)
    const sampleRate = context.sampleRate
    const rain = context.createBuffer(2, sampleRate * 7, sampleRate)
    const decay = Math.exp(-1 / 215)
    for (let channel = 0; channel < 2; channel++) {
        const data = rain.getChannelData(channel)
        let low = 0
        for (let i = 0; i < data.length; i++) {
            const white = Math.random() * 2 - 1
            low = (low + white * 0.064) * 0.985
            data[i] = low * 0.29 + white * 0.042
        }
        for (let drop = 0; drop < 720; drop++) {
            const start = Math.floor(Math.random() * (data.length - 2000))
            const angle = 0.06 + Math.random() ** 3 * 0.41
            let volume = Math.random() ** 4 * 0.082
            for (let j = 0; j < 1060; j++) {
                data[start + j] = data[start + j]! + Math.sin(angle * j) * volume
                volume *= decay
            }
        }
    }
    const bed = context.createBufferSource()
    bed.buffer = rain
    bed.loop = true
    bed.connect(main)
    bed.start()

    function cue(kind: 'flip' | 'tap' | 'open' = 'open') {
        const now = context.currentTime
        const paper = kind === 'flip' || kind === 'open'
        if (paper) {
            const rustle = context.createBufferSource()
            const gain = context.createGain()
            rustle.buffer = rain
            rustle.playbackRate.value = 2.7
            gain.gain.setValueAtTime(0.04, now)
            gain.gain.linearRampToValueAtTime(1.74, now + 0.043)
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27)
            rustle.connect(gain).connect(main)
            rustle.start(now, Math.random() * 3, 0.65)
        }
        const tone = context.createOscillator()
        const envelope = context.createGain()
        tone.frequency.setValueAtTime(kind === 'tap' ? 382 : 204, now)
        tone.frequency.exponentialRampToValueAtTime(66, now + 0.056)
        tone.type = 'triangle'
        envelope.gain.setValueAtTime(0.001, now)
        envelope.gain.exponentialRampToValueAtTime(0.36, now + 0.004)
        envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.084)
        tone.connect(envelope).connect(main)
        tone.start(now)
        tone.stop(now + 0.1)
    }
    const visibility = () => {
        if (document.hidden) void context.suspend()
        else void context.resume()
    }
    document.addEventListener('visibilitychange', visibility)
    void context.resume()
    return {
        cue,
        close: () => {
            document.removeEventListener('visibilitychange', visibility)
            void context.close()
        }
    }
}
