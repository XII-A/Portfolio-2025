import { SpeakerHighIcon } from '@phosphor-icons/react/dist/csr/SpeakerHigh'
import { SpeakerSlashIcon } from '@phosphor-icons/react/dist/csr/SpeakerSlash'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { LinkedinLogoIcon } from '@phosphor-icons/react/dist/csr/LinkedinLogo'
import { GithubLogoIcon } from '@phosphor-icons/react/dist/csr/GithubLogo'
import { EnvelopeSimpleIcon } from '@phosphor-icons/react/dist/csr/EnvelopeSimple'
import { CursorClickIcon } from '@phosphor-icons/react/dist/csr/CursorClick'
import { HandGrabbingIcon } from '@phosphor-icons/react/dist/csr/HandGrabbing'
import { MouseScrollIcon } from '@phosphor-icons/react/dist/csr/MouseScroll'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus'
import { ScanIcon } from '@phosphor-icons/react/dist/csr/Scan'
import { socials, email, type Page } from './portfolio'
import type { Camera, View } from './room/camera'
import type { RefObject } from 'react'

type Props = {
    sound: boolean
    toggleSound: () => void
    open: (id: Page) => void
    view: View
    camera: RefObject<Camera | null>
}

export function Hud({ sound, toggleSound, open, view, camera }: Props) {
    const canPlay = typeof AudioContext !== 'undefined'
    return (
        <>
            <header className="hud masthead">
                <div className="identity">
                    <img className="monogram" alt="" src="/monogram.svg" />
                    <div>
                        <h1>Abdulrazak Armanazi</h1>
                        <p>Software engineer</p>
                    </div>
                </div>
                <nav className="settings" aria-label="Portfolio">
                    {canPlay && (
                        <button
                            type="button"
                            className="command"
                            aria-label="Ambient sound"
                            aria-pressed={sound}
                            title={sound ? 'Mute sound' : 'Enable sound'}
                            onClick={toggleSound}
                        >
                            {sound ? <SpeakerHighIcon /> : <SpeakerSlashIcon />}
                        </button>
                    )}
                    <button
                        type="button"
                        className="command index-button"
                        aria-label="Portfolio index"
                        aria-haspopup="dialog"
                        title="Portfolio index"
                        onClick={() => open('index')}
                    >
                        <ListIcon weight="bold" />
                        <span>Index</span>
                    </button>
                    <a
                        href="/cv.pdf"
                        className="download"
                        download="Abdulrazak-Armanazi-CV.pdf"
                        aria-label="Download CV"
                    >
                        <DownloadSimpleIcon weight="bold" />
                        <span>
                            <span>Download </span>CV
                        </span>
                    </a>
                </nav>
            </header>
            <footer className="hud hud-bottom">
                <nav className="connect" aria-label="Contact and profiles">
                    <a href={socials[0][1]} aria-label="GitHub" title="GitHub" target="_blank" rel="noreferrer">
                        <GithubLogoIcon weight="fill" />
                    </a>
                    <a href={socials[1][1]} aria-label="LinkedIn" title="LinkedIn" target="_blank" rel="noreferrer">
                        <LinkedinLogoIcon weight="fill" />
                    </a>
                    <a href={`mailto:${email}`} aria-label={`Email · ${email}`} title={email}>
                        <EnvelopeSimpleIcon />
                        <span>{email}</span>
                    </a>
                </nav>
                <div className="instructions" aria-hidden="true">
                    <span>
                        <CursorClickIcon />
                        Click to inspect
                    </span>
                    <span>
                        <HandGrabbingIcon />
                        Drag to pan
                    </span>
                    <span>
                        <MouseScrollIcon />
                        Scroll to zoom
                    </span>
                </div>
                <div className="touch-tips" aria-hidden="true">
                    Tap to inspect <i>·</i> Pinch to zoom
                </div>
                <div className="lens" role="group" aria-label="Camera controls">
                    <button
                        type="button"
                        aria-label="Zoom out"
                        title="Zoom out (−)"
                        disabled={!view.canZoomOut}
                        onClick={() => camera.current?.zoomBy(1 / 1.3)}
                    >
                        <MinusIcon weight="bold" />
                    </button>
                    <button
                        type="button"
                        aria-label="Reset view"
                        title="Reset view (0)"
                        data-active={!view.atHome}
                        onClick={() => camera.current?.reset()}
                    >
                        <ScanIcon />
                    </button>
                    <button
                        type="button"
                        aria-label="Zoom in"
                        title="Zoom in (+)"
                        disabled={!view.canZoomIn}
                        onClick={() => camera.current?.zoomBy(1.3)}
                    >
                        <PlusIcon weight="bold" />
                    </button>
                </div>
            </footer>
        </>
    )
}
