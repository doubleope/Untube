// Each bottom tab keeps its own page, loaded ahead, so a tap asks the app to switch pages instead
// of letting the site load one.
(() => {
    const paths = { w2w: '/', subs: '/feed/subscriptions', you: '/feed/library' };
    let passing = false;
    let tapped = null;
    window.addEventListener('click', event => {
        if (passing) return;
        // Told apart by class, since the labels are in the account's language.
        const kind = event.target.closest?.('ytm-pivot-bar-item-renderer')?.innerHTML.match(/pivot-(w2w|subs|you)\b/)?.[1];
        if (!kind) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        tapped = event.target;
        window.webkit.messageHandlers.fullscreen.postMessage({ tab: paths[kind] });
    }, { capture: true });

    // The tab already showing was tapped, which the page handles itself.
    window.tubeReselect = () => {
        passing = true;
        tapped?.click();
        passing = false;
    };
    // The rise is held at its first step until the app has the page in front, so none of it plays
    // out of sight.
    let rising;
    // Resolves once a frame has been drawn. A page out of sight may draw none.
    const drawn = () => new Promise(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
        setTimeout(resolve, 100);
    });
    window.tubeRise = () => {
        rising?.cancel();
        rising = document.querySelector('ytm-app > .page-container')?.animate(
            [{ transform: 'translateY(48px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        rising?.pause();
        return drawn();
    };
    window.tubePlay = () => drawn().then(() => rising?.play());
})();
