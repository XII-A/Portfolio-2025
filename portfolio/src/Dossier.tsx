import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ListIcon } from '@phosphor-icons/react/dist/csr/List'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { files, info, isFile, email, type FileId, type Page } from './portfolio'
import { Stationery, SurveySketch } from './room/Stationery'
import { Entry } from './Entries'

type Props = {
    page: Page
    open: (page: Page) => void
    close: () => void
    motion: boolean
    setMotion: (on: boolean) => void
    flipSound: () => void
}

function Reverse({ id }: { id: FileId }) {
    switch (id) {
        case 'about':
            return (
                <>
                    <img src="/me.jpg" alt="Abdulrazak Armanazi" draggable="false" />
                    <span>Abdulrazak Armanazi</span>
                </>
            )
        case 'projects':
            return <SurveySketch />
        case 'education':
            return (
                <>
                    <img
                        src="/art/campus.webp"
                        alt="Historic photograph of the Faculty of Humanities at Ankara University"
                        draggable="false"
                    />
                    <span>Ankara University</span>
                </>
            )
        case 'experience':
            return <span>Automated supplier checks save our team about ten minutes per purchase request.</span>
        case 'skills':
            return (
                <span>TypeScript across the stack. React for the web, Expo for mobile and Node.js on the server.</span>
            )
        case 'contact':
            return (
                <span>
                    Abdulrazak Armanazi<small>{email}</small>
                </span>
            )
    }
}

function Artifact({ id, motion, flipSound }: { id: FileId } & Pick<Props, 'motion' | 'flipSound'>) {
    const [flipped, setFlipped] = useState(false)
    const artifact = useRef<HTMLSpanElement>(null)
    function tilt(event: PointerEvent<HTMLButtonElement>) {
        if (!motion || event.pointerType === 'touch' || !artifact.current) return
        const box = event.currentTarget.getBoundingClientRect()
        const x = (event.clientX - box.left) / box.width - 0.5
        const y = (event.clientY - box.top) / box.height - 0.5
        artifact.current.style.transform = `rotateX(${-y * 20}deg) rotateY(${x * 23}deg)`
    }
    function rest() {
        if (artifact.current) artifact.current.style.transform = ''
    }
    return (
        <div className="inspect-object" style={{ '--ratio': info[id].ratio } as React.CSSProperties}>
            <div className="artifact-stage" data-source={id}>
                <span className="tilt" ref={artifact}>
                    <span className="turn" data-back={flipped}>
                        <span className="front" aria-hidden="true">
                            <Stationery id={id} />
                        </span>
                        <span id="reverse-text" className="reverse" aria-hidden={!flipped}>
                            <Reverse id={id} />
                        </span>
                    </span>
                </span>
                <button
                    type="button"
                    className="artifact"
                    aria-label={flipped ? 'Flip to front' : 'Flip over'}
                    aria-describedby={flipped ? 'reverse-text' : undefined}
                    onClick={() => {
                        rest()
                        setFlipped(!flipped)
                        flipSound()
                    }}
                    onPointerMove={tilt}
                    onPointerLeave={rest}
                >
                    <span className="flip-label">
                        <ArrowsClockwiseIcon aria-hidden="true" weight="bold" />
                        <span>
                            Flip<span> {flipped ? 'to front' : 'over'}</span>
                        </span>
                    </span>
                </button>
            </div>
        </div>
    )
}

function Index({ motion, setMotion, open }: Pick<Props, 'motion' | 'setMotion' | 'open'>) {
    return (
        <>
            <nav aria-label="Portfolio sections">
                <ol className="index-list">
                    {files.map((id, i) => (
                        <li key={id}>
                            <button onClick={() => open(id)} type="button">
                                <span className="number">0{i + 1}</span>
                                <b>{info[id].name}</b>
                                <span className="index-hint">{info[id].hint}</span>
                                <ArrowRightIcon weight="bold" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ol>
            </nav>
            <label className="motion-toggle">
                <input type="checkbox" checked={!motion} onChange={(e) => setMotion(!e.target.checked)} />
                Reduce motion
            </label>
            <details className="shortcuts">
                <summary>Board controls</summary>
                <p>
                    Click or tap an item to inspect it. Select it again to see the other side. Drag to move around, and
                    scroll or pinch to zoom.
                </p>
                <p>
                    Use <kbd>Tab</kbd> and <kbd>Enter</kbd> to open a section. Move with the arrow keys, zoom with{' '}
                    <kbd>+</kbd> and <kbd>−</kbd>, and press <kbd>0</kbd> to reset the view. Press <kbd>Esc</kbd> to
                    return to the board.
                </p>
            </details>
            <a className="credits" href="/credits.txt" target="_blank" rel="noopener noreferrer">
                Image credits
            </a>
        </>
    )
}

function lift(dialog: HTMLDialogElement) {
    const stage = dialog.querySelector<HTMLElement>('.artifact-stage')
    const source = stage && document.querySelector<HTMLElement>('.clue-' + stage.dataset['source'])
    if (!stage || !source || !stage.animate) return
    const from = source.getBoundingClientRect()
    const to = stage.getBoundingClientRect()
    const dx = from.left - to.left + (from.width - to.width) / 2
    const dy = from.top - to.top + (from.height - to.height) / 2
    const scale = from.width / to.width
    return stage.animate(
        [
            { transform: `translate(${dx}px,${dy}px) scale(${scale}) rotate(4deg)`, opacity: 0.55 },
            { transform: 'none', opacity: 1 }
        ],
        { duration: 430, easing: 'cubic-bezier(.17,.75,.2,1)' }
    )
}

export function Dossier(props: Props) {
    const { page, open, close } = props
    const dialog = useRef<HTMLDialogElement>(null)
    const heading = useRef<HTMLHeadingElement>(null)
    const paper = useRef<HTMLDivElement>(null)
    const file = isFile(page) ? page : null
    const index = file ? files.indexOf(file) : -1
    const headingText = file ? info[file].name : 'Portfolio index'
    const next = files[(index + 1) % files.length]!
    const initialMotion = useRef(props.motion)

    useLayoutEffect(() => {
        const element = dialog.current!
        element.showModal()
        const animation = initialMotion.current ? lift(element) : undefined
        return () => {
            animation?.cancel()
            element.close()
        }
    }, [])
    useLayoutEffect(() => {
        const scroll = paper.current!
        scroll.scrollTop = 0
        const update = () => {
            scroll.dataset['more'] = String(scroll.scrollTop + scroll.clientHeight < scroll.scrollHeight - 4)
        }
        const observer = new ResizeObserver(update)
        observer.observe(scroll)
        observer.observe(scroll.firstElementChild!)
        update()
        scroll.addEventListener('scroll', update)
        heading.current?.focus({ preventScroll: true })
        document.title = `${headingText} · Abdulrazak Armanazi`
        return () => {
            observer.disconnect()
            scroll.removeEventListener('scroll', update)
            document.title = 'Abdulrazak Armanazi — Software Engineer'
        }
    }, [headingText])

    return (
        <dialog
            ref={dialog}
            className="overlay"
            aria-labelledby="file-title"
            data-file={!!file}
            onCancel={(event) => {
                event.preventDefault()
                close()
            }}
        >
            <button type="button" tabIndex={-1} className="dismiss" aria-label="Return to board" onClick={close} />
            <button className="back" type="button" aria-label="Back to board" onClick={close}>
                <ArrowLeftIcon weight="bold" aria-hidden="true" />
                <span>Back to board</span>
            </button>
            <div className="reader">
                {file && <Artifact key={file} id={file} motion={props.motion} flipSound={props.flipSound} />}
                <section className="document" aria-label={headingText}>
                    <div className="paper-heading">
                        <div>
                            <div className="kicker">{file ? `Portfolio  /  0${index + 1}` : 'Abdulrazak Armanazi'}</div>
                            <h2 ref={heading} tabIndex={-1} id="file-title">
                                {headingText}
                            </h2>
                        </div>
                        <button className="close" aria-label="Close" type="button" onClick={close}>
                            <XIcon weight="bold" />
                        </button>
                    </div>
                    <div
                        className="paper-body"
                        ref={paper}
                        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling on all browsers
                        tabIndex={0}
                        role="region"
                        aria-label={`${headingText} details`}
                    >
                        <div>{file ? <Entry id={file} key={file} open={open} /> : <Index {...props} />}</div>
                    </div>
                    {file && (
                        <div className="file-actions">
                            <button type="button" className="log" onClick={() => open('index')}>
                                <ListIcon weight="bold" aria-hidden="true" /> Index
                            </button>
                            {file === 'contact' ? (
                                <button type="button" className="next" onClick={close}>
                                    Back to board <ArrowRightIcon weight="bold" aria-hidden="true" />
                                </button>
                            ) : (
                                <button className="next" type="button" onClick={() => open(next)}>
                                    {info[next].name} <ArrowRightIcon weight="bold" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    )}
                </section>
            </div>
        </dialog>
    )
}
