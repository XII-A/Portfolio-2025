export function setupProjects() {
    const content = document.querySelector<HTMLElement>('.content')!
    const overview = content.querySelector<HTMLElement>('.overview')!
    const rows = Array.from(content.querySelectorAll<HTMLElement>('.project'))
    // Keep the description beside its project whenever the overview might be offscreen.
    const desktop = matchMedia(
        '(hover: hover) and (pointer: fine) and (min-width: 760px) and (min-height: 560px) and (aspect-ratio > 1/1)'
    )
    let current: HTMLElement | undefined
    let pending = 0

    function show(row?: HTMLElement, delay = 0) {
        clearTimeout(pending)
        current?.removeAttribute('data-active')
        current = row
        row?.setAttribute('data-active', '')

        // Respond to the pointer immediately, but keep the last text readable
        // while it crosses several rows. Keyboard navigation skips the wait.
        function reveal() {
            overview.classList.toggle('previewing', !!row)
            previews.forEach((preview, index) => preview.classList.toggle('visible', rows[index] === row))
        }
        if (delay) pending = window.setTimeout(reveal, delay)
        else reveal()
    }

    const previews = rows.map((row, index) => {
        const title = row.querySelector<HTMLElement>('.project-title')!
        const copy = row.querySelector<HTMLElement>('.project-copy')!
        if (!(row instanceof HTMLAnchorElement)) title.id = row.dataset.project + '-title'
        copy.id = row.dataset.project + '-copy'
        row.style.setProperty('--order', String(index))

        // The original is the accessible description and the inline mobile copy.
        // Stack the visual previews in one grid cell so even the longest one fits.
        const preview = document.createElement('div')
        preview.className = 'preview'
        preview.setAttribute('aria-hidden', 'true')
        const name = document.createElement('strong')
        name.textContent = title.textContent
        const description = document.createElement('p')
        description.textContent = copy.textContent
        preview.append(name, description)
        overview.append(preview)

        row.addEventListener('pointerenter', (event) => {
            if (desktop.matches && event.pointerType !== 'touch') show(row, 75)
        })
        row.addEventListener('pointerleave', (event) => {
            if (current === row && event.pointerType !== 'touch') show(undefined, 75)
        })
        row.addEventListener('focus', () => {
            if (desktop.matches) show(row)
        })
        row.addEventListener('blur', () => {
            if (current === row) show()
        })
        row.addEventListener('keydown', (event) => {
            if (!desktop.matches || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
            const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
            if (!step) return
            event.preventDefault()
            rows[(index + step + rows.length) % rows.length]!.focus()
        })
        return preview
    })

    function sync() {
        show()
        content.classList.toggle('with-previews', desktop.matches)
        for (const row of rows) {
            if (desktop.matches) row.setAttribute('aria-describedby', row.dataset.project + '-copy')
            else row.removeAttribute('aria-describedby')
            // Links already get their accessible name from all their visible text.
            if (row instanceof HTMLAnchorElement) continue
            if (desktop.matches) {
                row.setAttribute('role', 'group')
                row.setAttribute('aria-labelledby', row.dataset.project + '-title')
                row.tabIndex = 0
            } else {
                row.removeAttribute('role')
                row.removeAttribute('aria-labelledby')
                row.removeAttribute('tabindex')
            }
        }
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') show()
    })
    desktop.addEventListener('change', sync)
    sync()
}
