// A video tapped in a list opens in a page of its own, so the list stays exactly as it was.
(() => {
    let passing = false;
    let tapped = null;
    window.addEventListener('click', event => {
        if (passing || location.pathname === '/watch') return;
        const link = event.target.closest?.('a[href^="/watch"]');
        // A card's menu button can sit inside its link.
        if (!link || event.target.closest('button')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        tapped = event.target;
        window.webkit.messageHandlers.fullscreen.postMessage({ watch: link.getAttribute('href') });
    }, { capture: true });
    // No page was ready for it, so this one opens it after all.
    window.tubeOpenHere = () => {
        passing = true;
        tapped?.click();
        passing = false;
    };
    // What the site's own cards send when tapped. Its router needs the video spelled out like
    // this: given only an address, it leaves the page blank in this web view.
    const navigate = href => {
        const query = new URL(href, location.origin).searchParams;
        const watchEndpoint = { videoId: query.get('v') };
        if (query.has('list')) watchEndpoint.playlistId = query.get('list');
        if (query.has('index')) watchEndpoint.index = Number(query.get('index')) - 1;
        if (query.has('pp')) watchEndpoint.playerParams = query.get('pp');
        if (parseInt(query.get('t'))) watchEndpoint.startTimeSeconds = parseInt(query.get('t'));
        const endpoint = {
            commandMetadata: { webCommandMetadata: { url: href, webPageType: 'WEB_PAGE_TYPE_WATCH', rootVe: 3832 } },
            watchEndpoint,
        };
        window.dispatchEvent(new CustomEvent('navigate', { detail: { href, params: {}, endpoint } }));
    };
    window.tubeOpen = href => {
        const root = document.documentElement;
        // The start page is hidden so that it is not what slides up.
        root.style.visibility = 'hidden';
        navigate(href);
        const start = performance.now();
        const timer = setInterval(() => {
            const waited = performance.now() - start;
            if (document.querySelector('ytm-watch')) {
                clearInterval(timer);
                root.style.visibility = '';
                window.tubeUnmute?.();
            } else if (waited > (location.pathname === '/watch' ? 3000 : 700)) {
                // The site no longer takes the event, so the video is loaded from scratch.
                clearInterval(timer);
                sessionStorage.setItem('tubeSound', '1');
                location.pathname === '/watch' ? location.replace(href) : location.assign(href);
            }
        }, 50);
        return true;
    };
})();
