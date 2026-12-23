import { useState } from 'react'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'
import { EnvelopeSimpleIcon } from '@phosphor-icons/react/dist/csr/EnvelopeSimple'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { email, projects, socials, tools, work, type FileId, type Page } from './portfolio'

function External({ label, href }: { label: string; href: string }) {
    return (
        <a className="out" href={href} target="_blank" rel="noreferrer">
            {label}
            <ArrowSquareOutIcon aria-hidden="true" weight="bold" />
        </a>
    )
}

function Timeline({ entries }: { entries: typeof work }) {
    return (
        <div className="entries">
            {entries.map(({ title, subtitle, paragraphs, links, preview }, i) => (
                <details key={title} open={i === 0}>
                    <summary>
                        <span>
                            <b>{title}</b>
                            <small>{subtitle}</small>
                        </span>
                        <CaretDownIcon weight="bold" aria-hidden="true" />
                    </summary>
                    <div className="description">
                        {paragraphs.map((text) => (
                            <p key={text}>{text}</p>
                        ))}
                        {links && (
                            <div className="links">
                                {links.map(([label, href]) => (
                                    <External key={href} {...{ label, href }} />
                                ))}
                            </div>
                        )}
                        {preview && <img className="project-view" loading="lazy" {...preview} alt={preview.alt} />}
                    </div>
                </details>
            ))}
        </div>
    )
}

function Contact() {
    const [status, setStatus] = useState('')
    async function copy() {
        try {
            await navigator.clipboard.writeText(email)
            setStatus('Email copied')
        } catch {
            setStatus('Select the address above to copy it.')
        }
    }
    return (
        <>
            <h3>Get in touch</h3>
            <p>If you want to talk about a project, ask about my work or just say hello, email me.</p>
            <div className="address">
                <a href={`mailto:${email}`}>
                    <EnvelopeSimpleIcon aria-hidden="true" weight="bold" />
                    {email}
                </a>
                <button type="button" aria-label="Copy email" onClick={copy}>
                    {status === 'Email copied' ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}
                </button>
            </div>
            <span className="copy-status" role="status">
                {status}
            </span>
            <div className="socials">
                {socials.map(([label, href]) => (
                    <External key={href} {...{ label, href }} />
                ))}
            </div>
            <a className="ink-link" href="/cv.pdf" download="Abdulrazak-Armanazi-CV.pdf">
                <DownloadSimpleIcon weight="bold" aria-hidden="true" /> Download CV
            </a>
        </>
    )
}

export function Entry({ id, open }: { id: FileId; open: (page: Page) => void }) {
    switch (id) {
        case 'about':
            return (
                <>
                    <h3>Abdulrazak Armanazi</h3>
                    <div className="red-label">Software engineer · Web & mobile</div>
                    <p>
                        I’m a full-stack engineer with 3+ years of experience building web and mobile apps in
                        TypeScript. At Molham Team, I lead development of the systems we use to manage purchases,
                        suppliers and beneficiary cases.
                    </p>
                    <p>
                        Field teams shouldn’t have to restart a survey when they lose signal. I built an app that saves
                        answers on the phone and resumes syncing when the connection returns.
                    </p>
                    <p>I’m also pursuing a master’s in software engineering at Sakarya University.</p>
                    <div className="links">
                        <button type="button" className="out" onClick={() => open('contact')}>
                            Get in touch <ArrowRightIcon aria-hidden="true" weight="bold" />
                        </button>
                        <a href="/cv.pdf" className="out" download="Abdulrazak-Armanazi-CV.pdf">
                            Download CV <DownloadSimpleIcon aria-hidden="true" weight="bold" />
                        </a>
                    </div>
                </>
            )
        case 'experience':
            return <Timeline entries={work} />
        case 'projects':
            return <Timeline entries={projects} />
        case 'skills':
            return (
                <dl className="skills">
                    {tools.map(([label, text]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{text}</dd>
                        </div>
                    ))}
                    <div>
                        <dt>Spoken languages</dt>
                        <dd>Arabic (native), English (bilingual) and Turkish (limited working proficiency).</dd>
                    </div>
                </dl>
            )
        case 'education':
            return (
                <>
                    <h3>Sakarya University</h3>
                    <div className="red-label">Feb 2026 – Jun 2028 (expected)</div>
                    <p>I’m working toward an MS in Software Engineering.</p>
                    <hr />
                    <h3>Ankara University</h3>
                    <div className="red-label">Aug 2020 – Jul 2024</div>
                    <p>
                        I graduated with a BSc in Computer Engineering and a CGPA of <strong>3.92 out of 4</strong>.
                    </p>
                    <p>
                        My coursework covered algorithms, data structures, programming and software design. One project
                        from those years was a machine learning model that predicted rent in Türkiye.
                    </p>
                    <button type="button" className="out" onClick={() => open('projects')}>
                        Explore projects <ArrowRightIcon weight="bold" aria-hidden="true" />
                    </button>
                </>
            )
        case 'contact':
            return <Contact />
    }
}
