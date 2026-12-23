import { useEffect, useRef, useState } from 'react'
import { currentPage, type Page } from './portfolio'
import { Hud } from './Hud'
import { Office } from './room/Office'
import { hasDepth, type Camera, type View } from './room/camera'
import { Dossier } from './Dossier'
import { roomAudio } from './sound'

const prefersLess = window.matchMedia('(prefers-reduced-motion: reduce)')

export function App() {
    const [page, setPage] = useState(currentPage)
    const [view, onView] = useState<View>({ canZoomIn: true, canZoomOut: true, atHome: true })
    const [lit, setLit] = useState(true)
    const [motion, setMotion] = useState(!prefersLess.matches)
    const [sound, setSound] = useState(false)
    const [status, announce] = useState('')
    const camera = useRef<Camera | null>(null)
    const audio = useRef<ReturnType<typeof roomAudio> | null>(null)

    useEffect(() => {
        const navigate = () => setPage(currentPage())
        const change = () => setMotion(!prefersLess.matches)
        window.addEventListener('hashchange', navigate)
        prefersLess.addEventListener('change', change)
        return () => {
            window.removeEventListener('hashchange', navigate)
            prefersLess.removeEventListener('change', change)
            audio.current?.close()
        }
    }, [])

    function open(next: Page) {
        audio.current?.cue()
        if (page) {
            window.history.replaceState(window.history.state, '', `#${next}`)
        } else {
            window.history.pushState({ fromBoard: true }, '', `#${next}`)
        }
        setPage(next)
    }

    function close() {
        audio.current?.cue('tap')
        if (window.history.state?.fromBoard) window.history.back()
        else {
            window.history.replaceState(null, '', window.location.pathname + window.location.search)
            setPage(null)
        }
    }

    function toggleSound() {
        if (audio.current) {
            audio.current.close()
            audio.current = null
        } else {
            try {
                audio.current = roomAudio()
                audio.current.cue('tap')
            } catch {
                announce('Sound is unavailable in this browser.')
            }
        }
        setSound(!!audio.current)
    }

    function toggleLamp() {
        setLit(!lit)
        audio.current?.cue('tap')
    }

    return (
        <main data-motion={motion} data-depth={hasDepth}>
            <Office {...{ camera, page, open, lit, toggleLamp, motion, onView }} />
            <Hud {...{ camera, open, sound, toggleSound, view }} />
            <div className="sr-only" role="status">
                {status}
            </div>
            {page && (
                <Dossier {...{ page, open, close, motion, setMotion }} flipSound={() => audio.current?.cue('flip')} />
            )}
        </main>
    )
}
