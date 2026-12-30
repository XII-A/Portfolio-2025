interface Project {
    subtitle: string
    paragraphs: string[]
    links?: Record<string, string>
}

const projects: Record<string, Project> = {
    gitorian: {
        subtitle: 'Git activity journal',
        paragraphs: [
            'What did I ship this week? I built Gitorian to answer that question across all my Git repositories.',
            'The desktop app keeps a searchable journal of commits, pull requests and reviews. Entries stay local unless you publish them to Notion.'
        ],
        links: { 'Visit Gitorian': 'https://gitorian.netlify.app/', 'Source code': 'https://github.com/XII-A/gitorian' }
    },
    riwaq: {
        subtitle: 'Bilingual website',
        paragraphs: [
            'Riwaq is a flooring and waterproofing contractor in Aleppo. I built their website in Arabic and English.',
            'Visitors can browse the services, watch videos from job sites and get in touch with the team about a project.'
        ],
        links: { 'Visit Riwaq': 'https://riwaqbuildings.com/' }
    },
    slick: {
        subtitle: 'Aid operations',
        paragraphs: [
            'I lead development of the software Molham Team uses to manage aid cases, vehicles and cash advances.',
            'I built a visual editor for approval rules. It routes requests by office, department and project role.'
        ],
        links: { 'About Molham Team': 'https://molhamteam.com/en' }
    },
    procurement: {
        subtitle: 'Supplier screening',
        paragraphs: [
            'I automated the supplier checks Molham Team runs before a purchase, saving about ten minutes per request.',
            'I also built tools to compare bids and translate documents between Arabic and English.'
        ],
        links: { 'About Molham Team': 'https://molhamteam.com/en' }
    },
    surveys: {
        subtitle: 'Offline survey app',
        paragraphs: [
            'When field teams lose signal mid-survey, my app saves each answer on the phone and syncs it when the connection returns.',
            'I also built a web editor where teams can show or skip questions based on earlier answers.'
        ],
        links: { 'About Molham Team': 'https://molhamteam.com/en' }
    }
}

export function setupProjects(reduced: MediaQueryList) {
    const index = document.querySelector<HTMLElement>('.index')!
    const panel = document.querySelector<HTMLElement>('#project')!
    const title = panel.querySelector<HTMLHeadingElement>('h2')!
    const notes = panel.querySelector<HTMLElement>('.notes')!
    const visit = panel.querySelector<HTMLElement>('.visit')!
    const next = panel.querySelector<HTMLButtonElement>('.next')!
    const nextName = next.querySelector('span')!
    const back = panel.querySelector<HTMLButtonElement>('.back')!
    const buttons = Array.from(index.querySelectorAll<HTMLButtonElement>('[data-project]'))
    const items = buttons.map((button) => {
        const id = button.dataset.project!
        const name = button.textContent!.trim()
        const mark = new Image()
        mark.alt = ''
        mark.src = '/marks/' + id + '.svg'
        return { ...projects[id]!, button, name, mark }
    })
    let current = -1

    function enter(parts: Element[], direction = 1) {
        if (reduced.matches) return
        parts.forEach((part, order) => {
            // Keep each label blended with the room throughout its return.
            // An animated parent would hide the sunlight until the last frame.
            const targets = part.matches('.work') ? part.querySelectorAll('h2, button > *') : [part]
            for (const target of targets) {
                for (const animation of target.getAnimations()) {
                    if (animation.id === 'reveal') animation.cancel()
                }
                const from: Keyframe = { opacity: 0, translate: '0 ' + 7 * direction + 'px' }
                if (!(target instanceof HTMLImageElement)) from.filter = 'blur(2px)'
                // Let the final opacity and transforms come from hover and focus.
                target.animate([from, {}], {
                    id: 'reveal',
                    duration: 320,
                    delay: order * 22,
                    fill: 'backwards',
                    easing: 'cubic-bezier(.23,1,.32,1)'
                })
            }
        })
    }
    function focus(target: HTMLElement) {
        target.focus({ preventScroll: true })
        const rect = target.getBoundingClientRect()
        if (rect.top < 12 || rect.bottom > innerHeight - 12) {
            target.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' })
        }
    }
    function open(position: number) {
        const item = items[position]!
        const initial = current === -1
        current = position
        panel.hidden = false
        index.inert = true
        title.replaceChildren(item.mark.cloneNode(), item.name)
        notes.replaceChildren(
            ...item.paragraphs.map((copy) => {
                const p = document.createElement('p')
                p.textContent = copy
                return p
            })
        )
        visit.replaceChildren(
            ...Object.entries(item.links ?? {}).map(([label, href]) => {
                const link = document.createElement('a')
                link.href = href
                link.target = '_blank'
                link.rel = 'noopener'
                link.innerHTML = '<svg aria-hidden="true"><use href="#out"/></svg>'
                link.prepend(label)
                return link
            })
        )
        const following = items[(position + 1) % items.length]!.name
        nextName.textContent = following
        next.setAttribute('aria-label', 'Next project, ' + following)
        focus(title)
        enter(initial ? [back, title, notes, visit, next] : [title, notes, visit, nextName])
    }
    function close() {
        if (current < 0) return false
        index.inert = false
        panel.hidden = true
        focus(items[current]!.button)
        enter([...index.children], -1)
        current = -1
        return true
    }
    items.forEach(({ button, mark, subtitle }, position) => {
        const name = document.createElement('span')
        name.className = 'project-title'
        name.textContent = button.textContent!.trim()
        const label = document.createElement('span')
        label.className = 'project-subtitle'
        label.textContent = subtitle
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        arrow.setAttribute('aria-hidden', 'true')
        arrow.innerHTML = '<use href="#arrow"/>'
        button.replaceChildren(mark, name, label, arrow)
        button.setAttribute('aria-controls', 'project')
        button.closest('li')!.style.setProperty('--order', String(position))
        button.addEventListener('click', () => open(position))
        button.addEventListener('keydown', (event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
            const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
            if (!step) return
            event.preventDefault()
            focus(buttons[(position + buttons.length + step) % buttons.length]!)
        })
    })
    next.addEventListener('click', () => open((current + 1) % items.length))
    back.addEventListener('click', close)
    return close
}
