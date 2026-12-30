export function setupProjects(portfolio: HTMLElement) {
    const content = portfolio.querySelector<HTMLElement>('.content')!
    const overview = content.querySelector<HTMLElement>('.overview')!
    const rows = Array.from(content.querySelectorAll<HTMLElement>('.project'))
    const hover = matchMedia('(hover: hover) and (pointer: fine)')
    // Give the preview and the external link distinct targets on touch and compact layouts.
    const split = matchMedia('(any-pointer: coarse), (hover: none), (max-width: 759px), (max-aspect-ratio: 1/1)')
    let current: HTMLElement | undefined
    let selected: HTMLElement | undefined
    let pending = 0

    function show(row?: HTMLElement, delay = 0) {
        clearTimeout(pending)
        current?.removeAttribute('data-active')
        current = row
        row?.setAttribute('data-active', '')

        // Keep the last description readable while the pointer crosses several rows.
        function reveal() {
            overview.classList.toggle('previewing', !!row)
            projects.forEach(({ preview, item }) => preview.classList.toggle('visible', item === row))
        }
        if (delay) pending = window.setTimeout(reveal, delay)
        else reveal()
    }

    function select(row?: HTMLElement) {
        selected = row
        for (const { item, button } of projects) button.setAttribute('aria-pressed', String(item === row))
        show(row)
    }

    const projects = rows.map((item, index) => {
        const mark = item.querySelector('img')!
        const title = item.querySelector<HTMLElement>('.project-title')!
        const subtitle = item.querySelector<HTMLElement>('.project-subtitle')!
        const copy = item.querySelector<HTMLElement>('.project-copy')!
        const link = item.querySelector('a')
        title.id = item.dataset.project + '-title'
        copy.id = item.dataset.project + '-copy'
        item.style.setProperty('--order', String(index))

        // All previews share a grid cell. The longest one reserves space for the others.
        const preview = document.createElement('div')
        preview.className = 'preview'
        preview.setAttribute('aria-hidden', 'true')
        const name = document.createElement('strong')
        name.textContent = title.textContent
        const description = document.createElement('p')
        description.textContent = copy.textContent
        preview.append(name, description)
        overview.append(preview)

        const button = document.createElement('button')
        button.type = 'button'
        button.setAttribute('aria-describedby', copy.id)
        button.addEventListener('click', (event) => {
            select(selected === item ? undefined : item)
            // A short landscape viewport may have scrolled past the overview.
            const details = selected ? preview : overview
            if (details.getBoundingClientRect().top < 0) {
                const instant = event.detail === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches
                details.scrollIntoView({ block: 'nearest', behavior: instant ? 'instant' : 'smooth' })
            }
        })
        function point(event: PointerEvent) {
            if (current === item || !hover.matches || event.pointerType === 'touch') return
            if (!portfolio.hasAttribute('data-keyboard')) show(item, 75)
        }
        item.addEventListener('pointerenter', point)
        // After keyboard navigation the mouse may still be inside this row.
        item.addEventListener('pointermove', point)
        item.addEventListener('pointerleave', (event) => {
            if (current !== item || event.pointerType === 'touch' || portfolio.hasAttribute('data-keyboard')) return
            show(selected, 75)
        })
        item.addEventListener('focusin', (event) => {
            if (!split.matches || (event.target as HTMLElement).matches(':focus-visible')) show(item)
        })
        item.addEventListener('focusout', () => {
            if (current === item) show(selected)
        })
        item.addEventListener('keydown', (event) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
            const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
            if (!step) return
            event.preventDefault()
            const next = projects[(index + step + rows.length) % rows.length]!
            const target = split.matches ? next.button : (next.link ?? next.item)
            target.focus()
        })

        function arrange() {
            const target = link ?? item
            if (split.matches) {
                target.removeAttribute('aria-describedby')
                item.removeAttribute('role')
                item.removeAttribute('aria-labelledby')
                item.removeAttribute('tabindex')
                button.append(mark, title, subtitle)
                item.prepend(button)
            } else {
                button.replaceWith(mark, title, subtitle)
                target.setAttribute('aria-describedby', copy.id)
                if (!link) {
                    item.setAttribute('role', 'group')
                    item.setAttribute('aria-labelledby', title.id)
                    item.tabIndex = 0
                }
            }
        }
        return { item, button, link, preview, arrange }
    })

    function sync() {
        select()
        content.classList.toggle('split-actions', split.matches)
        for (const project of projects) project.arrange()
    }
    function dismissOutside(event: Event) {
        // Tabbing into the bio can interrupt a pointer preview, even with no pinned selection.
        if (!selected && event.type !== 'focusin') return
        if (event.target instanceof Element && !event.target.closest('.project')) select()
    }

    // WebKit delivers taps on non-interactive areas to body. Wait for click so
    // the same tap cannot activate a bio link as the preview disappears.
    document.body.addEventListener('click', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') select()
    })
    split.addEventListener('change', sync)
    content.classList.add('with-previews')
    sync()
}
