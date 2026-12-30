export function setupInteractions(portfolio: HTMLElement) {
    const links = portfolio.querySelector<HTMLElement>('.links')!
    let lastX: number | undefined
    let lastY: number | undefined

    // Set the input mode before focus moves or a project handles the key.
    function keyboard() {
        if (portfolio.hasAttribute('data-keyboard')) return
        portfolio.setAttribute('data-keyboard', '')
        links.removeAttribute('data-tips-ready')
    }
    function pointer(event: PointerEvent) {
        // Keyboard scrolling can deliver pointer events without any mouse movement.
        if (event.type === 'pointermove' && event.clientX === lastX && event.clientY === lastY) return
        lastX = event.clientX
        lastY = event.clientY
        if (portfolio.hasAttribute('data-keyboard')) portfolio.removeAttribute('data-keyboard')
    }
    document.addEventListener('pointermove', pointer, true)
    document.addEventListener('pointerdown', pointer, true)
    document.addEventListener(
        'keydown',
        (event) => {
            if (!event.ctrlKey && !event.metaKey && !event.altKey) keyboard()
        },
        true
    )
    portfolio.addEventListener('focusin', (event) => {
        const target = event.target
        if (!(target instanceof Element) || !target.matches(':focus-visible')) return
        keyboard()
        // An early Tab should never land on an invisible control.
        const group = target.closest('.overview, .project, .links')
        for (const animation of group?.getAnimations() ?? []) {
            if (animation instanceof CSSAnimation && animation.animationName === 'arrive') animation.finish()
        }
    })

    // A tooltip's transition starts only after its hover delay has elapsed.
    links.addEventListener('transitionstart', (event) => {
        if (event.pseudoElement !== '::after' || event.propertyName !== 'opacity') return
        if (event.target instanceof Element && event.target.matches('[data-tip]:hover')) {
            links.setAttribute('data-tips-ready', '')
        }
    })
    links.addEventListener('pointerout', (event) => {
        if (!(event.relatedTarget instanceof Element && event.relatedTarget.closest('[data-tip]'))) {
            links.removeAttribute('data-tips-ready')
        }
    })
}
