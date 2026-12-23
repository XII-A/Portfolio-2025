import { type FileId, info } from '../portfolio'
import type { Layout } from './layout'
import '../styles/stationery.css'

function Paperclip() {
    return (
        <svg className="paperclip" viewBox="0 0 32 90" fill="none">
            <path
                d="M7 35V17C7 1 28 1 28 17v57c0 15-24 15-24 0V24C4 11 21 11 21 24v42c0 8-9 8-9 0V31"
                stroke="#37252a"
                strokeWidth="5.4"
            />
            <path
                d="M6.5 35V17C6.5 1 28 1 28 17v57c0 15-24 15-24 0V24C4 11 21 11 21 24v42c0 8-9 8-9 0V31"
                stroke="#ceb690"
                strokeWidth="3"
            />
            <path d="M4 41V24C4 11 21 11 21 24v36M28 47v27c0 15-24 15-24 0" stroke="#fff1cc" strokeWidth="1.2" />
        </svg>
    )
}

function Underline() {
    return (
        <svg className="sketch" viewBox="0 0 220 22" preserveAspectRatio="none">
            <path d="M4 12Q52 2 155 3L212 6l-12 2C187 6 56 9 12 16L2 14z" fill="currentColor" />
            <path d="M15 19Q84 8 218 12" stroke="currentColor" strokeWidth="1.9" fill="none" />
        </svg>
    )
}

/** A sketch on the back of the project photo, drawn in the same ink as the other notes. */
export function SurveySketch() {
    return (
        <svg
            className="survey-sketch"
            role="img"
            aria-label="Offline surveys. The app saves responses on the phone and syncs them to the server when a connection returns."
            viewBox="0 0 496 400"
            fill="none"
            stroke="#28243c"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="4"
        >
            <defs>
                <pattern id="squares" width="21" height="21" patternUnits="userSpaceOnUse">
                    <path d="M21 0H0v21" stroke="#365376" opacity=".27" strokeWidth="1.2" />
                </pattern>
                <pattern id="hatch" width="6" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
                    <path d="M1 0v9" strokeWidth="2.4" />
                </pattern>
            </defs>
            <path d="M0 0h496v400H0z" fill="url(#squares)" stroke="none" />
            <g transform="rotate(-1 248 57)">
                <text x="248" y="73" fontSize="48">
                    Offline surveys
                </text>
                <path d="M90 88q121-14 315-4Q219 84 118 95" stroke="#a3212d" strokeWidth="3.1" />
            </g>
            {/* Field phone */}
            <g transform="translate(61 119) rotate(-6 53 90)">
                <path
                    d="M7 176q-3-67-1-157Q8 7 18 8l91-2q8 1 8 14v149q1 17-13 17l-83 2q-9 0-14-12Z"
                    fill="url(#hatch)"
                />
                <path
                    d="M0 163Q-1 81 1 16Q0 0 15 0l78-1q14 0 15 14l-2 155q-1 11-14 11l-78 1q-14 0-14-17Z"
                    fill="#e5d8c0"
                />
                <path d="M10 26L98 24l-2 128H11L10 26Z" strokeWidth="3" fill="#f8edda" />
                <path d="M41 13h24m-19 153 16-1" />
                <path d="m24 41 54-1m-54 10 28-1M45 70h37M45 99l31-1m-31 29 37 1" strokeWidth="3.2" />
                <path d="M22 63h13v13H22zM22 93l13-1v13H22zM22 121h13v13H22z" strokeWidth="2.4" />
                <path d="m23 68 6 6 12-16m-18 39 6 6 12-16m-18 39 6 6 12-16" stroke="#a3212d" />
            </g>
            {/* Connection restored */}
            <g stroke="#a3212d">
                <path d="M213 165q33-32 70 1m-58 13q21-23 46 0m-34 13q11-11 22 0" strokeWidth="6" />
                <circle cx="248" cy="204" r="3.4" fill="#a3212d" />
                <path d="M186 246q48-23 116-3" strokeDasharray="9 10" />
                <path d="M281 220q12 11 28 24l-34 9" strokeWidth="5" />
            </g>
            {/* Server */}
            <g transform="translate(321 153) rotate(4 61 64)">
                {[0, 46, 92].map((y) => (
                    <g key={y} transform={`translate(0 ${y})`}>
                        <path d="m1 4 11-13h114l-8 13-1 35-117 1Z" fill="#f8edda" />
                        <path d="m116 4 10-13v36l-9 12Z" fill="url(#hatch)" />
                        <path d="m2 4 115-1M13 16h51M13 25h37" strokeWidth="3" />
                        <circle cx="99" cy="21" r="4" fill="#a3212d" stroke="none" />
                    </g>
                ))}
                <circle cx="111" cy="-2" r="27" fill="#f8edda" stroke="#a3212d" strokeWidth="3.3" />
                <path d="m96-3 12 13 23-32" stroke="#a3212d" strokeWidth="6" />
            </g>
            <text x="116" y="356" fontSize="34">
                Save offline
            </text>
            <text x="380" y="356" fontSize="34">
                Sync online
            </text>
        </svg>
    )
}

function Letter() {
    return (
        <span className="letter">
            <svg className="fold" viewBox="0 0 300 190" fill="none">
                <path d="M7 178 143 61l149 117" stroke="#755141" opacity=".45" />
                <path
                    d="M6 13 138 113q13 11 27 0L296 12"
                    stroke="#6e564d"
                    strokeWidth="2.1"
                    fill="#f7e8c9"
                    opacity=".45"
                />
            </svg>
            <span className="postmark">
                <svg viewBox="0 0 180 69" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="144" cy="34" r="31" />
                    <circle cx="144" cy="34" r="24" strokeWidth="1.25" />
                    {[13, 21, 29, 37].map((y) => (
                        <path key={y} d={`M9 ${y}q14 12 30 4t31 0 30 3l16 -2`} />
                    ))}
                    <path d="m122 36 42-18-8 32-16-13 15-10-19 9-2 8-3-7z" fill="currentColor" strokeWidth="1.5" />
                </svg>
            </span>
            <b>{info.contact.name}</b>
            <span className="air">AIR MAIL</span>
        </span>
    )
}

export function Stationery({ id }: { id: FileId }) {
    switch (id) {
        case 'about':
        case 'projects':
            return (
                <span className={`instant print-${id}`}>
                    <img draggable="false" src={id === 'about' ? '/art/portrait.webp' : '/art/code.webp'} alt="" />
                    <b>
                        {info[id].name}
                        <Underline />
                    </b>
                </span>
            )
        case 'experience':
            return (
                <span className="manila">
                    <span className="folder-tab" />
                    <span className="pages" />
                    <span className="cover">
                        <b>{info.experience.name}</b>
                        <small>2023 — Present</small>
                        <i />
                    </span>
                    <Paperclip />
                </span>
            )
        case 'skills':
            return (
                <span className="jotter">
                    <svg
                        viewBox="0 0 97 48"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                    >
                        <path d="m29 10-20 14 19 12m38-26 20 13-19 13M53 4 40 44" />
                        <path d="m27 10-20 11M42 38 54 5M65 11 86 25" strokeWidth="2" />
                    </svg>
                    <b>
                        {info.skills.name}
                        <Underline />
                    </b>
                    <Paperclip />
                </span>
            )
        case 'education':
            return (
                <span className="news">
                    <b>{info.education.name}</b>
                    <span className="press">
                        <img alt="" draggable="false" src="/art/campus.webp" />
                        <span>
                            ANKARA
                            <br />
                            SAKARYA
                            <i />
                            <i />
                        </span>
                    </span>
                </span>
            )
        case 'contact':
            return <Letter />
    }
}

function Diagram() {
    return (
        <svg viewBox="0 0 160 172" stroke="currentColor" strokeWidth="1.3" fill="none">
            <rect x="18" y="23" width="54" height="39" rx="4" />
            <rect x="94" y="21" width="48" height="17" rx="3" />
            <path d="M45 62v17h63V58m-50 69v20h61v-35M72 44h10V29h12M18 35h54M35 51h21" />
            <path d="m104 62 4-5 5 5M94 140l7 7-7 6M57 79v22m-6-5 6 6 6-6" />
            <ellipse cx="121" cy="55" rx="21" ry="5" />
            <path d="M100 55v22a21 5 0 0 0 42 0V55" />
            <rect x="25" y="102" width="63" height="25" rx="2" />
            <circle cx="119" cy="101" r="11" />
            <path d="m114 100 4 5 7-9" />
        </svg>
    )
}

export function Scrap({ id }: { id: Layout['papers'][number]['id'] }) {
    switch (id) {
        case 'map':
            return <img src="/art/map.webp" alt="" draggable="false" />
        case 'street':
            return <img src="/art/galata.webp" alt="" draggable="false" />
        case 'istanbul':
            return <img src="/art/skyline.webp" alt="" draggable="false" />
        case 'film':
            return (
                <>
                    {['skyline', 'code', 'galata'].map((p) => (
                        <img key={p} alt="" src={`/art/${p}.webp`} draggable="false" />
                    ))}
                </>
            )
        case 'blueprint':
            return <Diagram />
        case 'ticket':
            return (
                <>
                    <b>ANKARA</b>
                    <span>2020 — 2024</span>
                    <i />
                </>
            )
        case 'receipt':
            return (
                <>
                    <b>TypeScript</b>
                    <i />
                    <i />
                    <b>React Native</b>
                    <i />
                </>
            )
        case 'notepad':
            return (
                <>
                    <i />
                    Web
                    <br />+ Mobile
                </>
            )
        case 'print':
            return (
                <>
                    <img className="sheet-photo" src="/art/gitorian.webp" alt="" draggable="false" />
                    <i />
                </>
            )
    }
}
