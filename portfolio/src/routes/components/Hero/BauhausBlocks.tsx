export default function BauhausBlocks() {
    return (
        <div className="bauhaus-art" aria-hidden="true">
            <svg viewBox="0 0 720 630" fill="none">
                <defs>
                    <pattern id="ruling" width="8" height="8" patternUnits="userSpaceOnUse">
                        <path d="M0 2H8" stroke="currentColor" strokeWidth="3.5" />
                    </pattern>
                </defs>

                {/* Overprinted fields of colour */}
                <path fill="var(--color-work-work)" d="M151 130H720V273H151Z" />
                <circle fill="var(--color-work-freelance)" cx="407" cy="268" r="211" />
                <path fill="var(--color-work-education)" fillOpacity=".88" d="M65 284L287 62V284Z" />
                <path fill="var(--color-accent)" fillOpacity=".85" d="M536 211H654V329H536Z" />
                <path fill="var(--color-work-education)" fillOpacity=".9" d="M638 0H720V96H638Z" />
                <path fill="var(--color-work-work)" d="M81 0H159V62H81Z" />

                {/* Three planes intersect along the diagonals */}
                <path fill="var(--color-skill-empty)" d="M48 590L259 379V590Z" />
                <path fill="var(--color-work-work)" fillOpacity=".94" d="M225 535L439 233L653 535Z" />
                <path fill="var(--color-work-work)" fillOpacity=".83" d="M75 319H422L300 493Z" />
                <path fill="url(#ruling)" d="M143 590L308 425L518 590Z" />
                <g transform="translate(479 252) rotate(-55)" fill="currentColor">
                    {Array.from({ length: 8 }, (_, i) => (
                        <rect key={i} x={i * 22} width="16" height="32" />
                    ))}
                </g>

                {/* The rules extend into the frame and meet at registration points. */}
                <g stroke="currentColor" strokeWidth="3.5">
                    <path d="M0 62H287V284H65M81 0V172L300 493L611 49" />
                    <path d="M638 0V96H720M682 96V447L594 535V630" />
                    <path d="M75 319H422M225 535L439 233L653 535Z" />
                    <path d="M0 561L48 609L278 379L546 590H67M0 630L272 358L565 590" />
                </g>
                <g fill="currentColor">
                    <circle cx="287" cy="62" r="12" />
                    <circle cx="81" cy="172" r="12" />
                    <circle cx="611" cy="49" r="12" />
                    <circle cx="75" cy="319" r="12" />
                    <g transform="translate(122 232) rotate(55.7)">
                        {[0, 36, 72].map((x) => (
                            <path key={x} transform={`translate(${x})`} d="M-13 -26L14 0L-13 26L-6 0Z" />
                        ))}
                    </g>
                </g>
            </svg>
            {/* This strip shares the action row so both edges snap to the same pixel. */}
            <svg viewBox="0 0 720 90" fill="currentColor">
                <path shapeRendering="crispEdges" d="M0 0H197V3.5H97.75V90H94.25V60H0Z" />
                <path d="M467 90L426 49H720M594 0V1.75H362" fill="none" stroke="currentColor" strokeWidth="3.5" />
                <circle cx="362" cy="1.75" r="12" />
                <circle cx="197" cy="1.75" r="12" />
            </svg>
        </div>
    )
}
