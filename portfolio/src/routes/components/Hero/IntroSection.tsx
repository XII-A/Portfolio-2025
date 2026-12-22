import { ArrowDownRightIcon } from '@phosphor-icons/react/dist/csr/ArrowDownRight'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'

export default function IntroSection() {
    return (
        <div className="intro">
            <div className="intro-copy">
                <div className="role">
                    <span className="shapes" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                    </span>
                    Software Engineer
                </div>
                <h1 id="name">
                    Abdulrazak
                    <br /> Armanazi<span>.</span>
                </h1>
                <p>I build web and mobile apps, from offline survey tools to procurement systems for nonprofits.</p>
            </div>
            <div className="actions">
                <a href="#projects">
                    View projects <ArrowDownRightIcon weight="bold" />
                </a>
                <a href="/cv.pdf" download="Abdulrazak-Armanazi-CV.pdf">
                    Download CV <DownloadSimpleIcon weight="bold" />
                </a>
            </div>
        </div>
    )
}
