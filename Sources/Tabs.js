// Each bottom tab keeps its own page, loaded ahead, so a tap asks the app to switch pages instead
// of letting the site load one.
(() => {
    const paths = { w2w: '/', subs: '/feed/subscriptions', you: '/feed/library' };
    let passing = false;
    let tapped = null;
    const kindOf = item => item?.innerHTML.match(/pivot-(w2w|subs|you)\b/)?.[1];
    window.addEventListener('click', event => {
        if (passing) return;
        // Told apart by class, since the labels are in the account's language.
        const kind = kindOf(event.target.closest?.('ytm-pivot-bar-item-renderer'));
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

    if (!window.tubeNativeBar) return;
    // The app draws its own bar over the page's, which stays in place unseen: whether it is the
    // thing on top there says whether a menu, the player or a search is covering it.
    const style = document.createElement('style');
    style.textContent = 'ytm-pivot-bar-renderer { opacity: 0 !important; }';
    document.documentElement.append(style);
    const items = () => [...document.querySelectorAll('ytm-pivot-bar-item-renderer')];
    let reported;
    const report = () => {
        // A page still loading says nothing, so the bar does not blink.
        if (!document.querySelector('ytm-app > .page-container')) return;
        const box = document.querySelector('ytm-pivot-bar-renderer')?.getBoundingClientRect();
        // A video's page never has the bar, but the one before it can still be in place.
        const shown = location.pathname !== '/watch' && box?.height && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
            ?.closest('ytm-pivot-bar-renderer');
        const bar = shown ? items().map(item => paths[kindOf(item)]).filter(Boolean) : [];
        if (bar.join() === reported) return;
        reported = bar.join();
        window.webkit.messageHandlers.fullscreen.postMessage({ bar });
    };
    setInterval(report, 200);
    window.tubeReport = () => {
        reported = undefined;
        report();
    };
    window.tubeTap = path => {
        const item = items().find(item => paths[kindOf(item)] === path);
        item?.querySelector(`.pivot-${kindOf(item)}`)?.click();
    };
})();
