import './about.css'

export default function AboutMe() {
    return (
        <section id="about">
            <div className="about">
                <div className="portrait">
                    <img src="/me.jpg" width="1920" height="2560" alt="Abdulrazak Armanazi" />
                    <svg viewBox="0 0 100 100" aria-hidden="true">
                        {[0, 30, 60, 90, 120, 150].map((angle) => (
                            <path
                                key={angle}
                                transform={`rotate(${angle} 50 50)`}
                                d="M50 0V100"
                                stroke="currentColor"
                                strokeWidth="12"
                            />
                        ))}
                    </svg>
                </div>
                <div className="bio">
                    <h2>
                        About me<span>.</span>
                    </h2>
                    <p>
                        I’m a full-stack engineer with 3+ years of experience building software in TypeScript. At Molham
                        Team, I lead development of the systems we use to manage purchases, suppliers and beneficiary
                        cases.
                    </p>
                    <p>
                        Field teams shouldn’t have to restart a survey when they lose signal. I built a mobile app that
                        saves answers on the device and resumes syncing when the connection returns.
                    </p>
                    <p>I’m also pursuing a master’s in software engineering at Sakarya University.</p>
                </div>
            </div>
        </section>
    )
}
