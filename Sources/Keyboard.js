// The app puts the keyboard away when the page is scrolled. Lists that scroll inside it, such as the
// comments, need the same.
(() => {
    let touching = false;
    window.addEventListener('touchmove', () => { touching = true; }, { capture: true, passive: true });
    for (const name of ['touchend', 'touchcancel'])
        window.addEventListener(name, () => { touching = false; }, { capture: true, passive: true });
    document.addEventListener('scroll', event => {
        const typing = document.activeElement;
        // A long text scrolls too.
        if (!touching || !typing?.matches('input, textarea, [contenteditable]') || event.target === document
            || typing.contains(event.target) || event.target.matches?.('input, textarea')) return;
        typing.blur();
    }, { capture: true, passive: true });
})();
