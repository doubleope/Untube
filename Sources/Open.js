// A video tapped in a list opens in a page of its own, so the list stays exactly as it was.
(() => {
    let passing = false;
    let tapped = null;
    window.addEventListener('click', event => {
        if (passing || location.pathname === '/watch') return;
        const link = event.target.closest?.('a[href^="/watch"], a[href^="/shorts/"]');
        // A card's menu button can sit inside its link.
        if (!link || event.target.closest('button')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        tapped = event.target;
        // A Short opens as an ordinary video.
        const watch = link.getAttribute('href').replace(/^\/shorts\/([\w-]+).*/, '/watch?v=$1');
        window.webkit.messageHandlers.fullscreen.postMessage({ watch, ...thumbnail(link, watch) });
    }, { capture: true });
    // The video's picture nearest to what was tapped, which can be its title.
    const thumbnail = (link, href) => {
        const id = new URL(href, location.origin).searchParams.get('v');
        for (let around = link; around && around !== document.body; around = around.parentElement) {
            for (const image of around.querySelectorAll('img')) {
                const { x, y, width, height } = image.getBoundingClientRect();
                if (width < 90 || height < 50 || !image.src.includes(`/${id}/`)) continue;
                // A preview playing over it is what should go on to the player, not its picture.
                const previewed = [...document.querySelectorAll('video')].some(video => {
                    const box = video.getBoundingClientRect();
                    return !video.paused && box.height && Math.abs(box.y - y) < 20;
                });
                return { ...(!previewed && { image: image.currentSrc || image.src }), x, y, width, height };
            }
        }
        return {};
    };
    // No page was ready for it, so this one opens it after all.
    window.tubeOpenHere = link => {
        // The site knows nothing of this card, nor of a link from another app.
        const href = link || tapped?.closest('.tube-last')?.getAttribute('href');
        if (href) return window.tubeGo(href, () => document.querySelector('ytm-watch'),
            window.tubeUnmute);
        passing = true;
        tapped?.click();
        passing = false;
        // The site does not take this for a tap, so it starts the video muted.
        window.tubeUnmute?.();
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
    let timer = null;
    // Goes to a video without loading the page again, and calls `done` once `ready` says it is there.
    window.tubeGo = (href, ready, done) => {
        // A video skipped before it arrived must not be loaded later on.
        clearInterval(timer);
        const id = new URL(href, location.origin).searchParams.get('v');
        const start = performance.now();
        let arrived = false;
        navigate(href);
        timer = setInterval(() => {
            const here = location.pathname === '/watch' && new URLSearchParams(location.search).get('v') === id;
            const waited = performance.now() - start;
            if (here && ready()) {
                clearInterval(timer);
                done?.();
            } else if (arrived && !here) {
                // Left again before it was ready.
                clearInterval(timer);
            } else if (waited > (here ? 5000 : 700)) {
                // The site no longer takes the event, so the video is loaded from scratch.
                clearInterval(timer);
                sessionStorage.setItem('tubeSound', '1');
                here ? location.reload() : location.assign(href);
            }
            arrived = here;
        }, 50);
    };
    const until = (ready, limit) => new Promise(resolve => {
        const start = performance.now();
        const check = () => {
            if (ready() || performance.now() - start > limit) resolve();
            else setTimeout(check, 30);
        };
        check();
    });
    // For the thumbnail flying to the player: when the page can be seen, and when the video can.
    window.tubeShown = () => until(() => location.pathname === '/watch' && !document.documentElement.style.visibility
        && document.getElementById('player-container-id')?.getBoundingClientRect().height, 3000);
    window.tubePlaying = () => until(() => {
        const video = document.querySelector('#movie_player video');
        return location.pathname === '/watch' && video && !video.paused && video.readyState > 2 && video.currentTime > 0
            && document.getElementById('movie_player').getPlayerState?.() === 1;
    }, 4000);
    window.tubeOpen = href => {
        const root = document.documentElement;
        // The start page is hidden so that it is not what slides up.
        root.style.visibility = 'hidden';
        window.tubeGo(href, () => document.querySelector('ytm-watch'), () => {
            root.style.visibility = '';
            window.tubeUnmute?.();
        });
        return true;
    };

    // A channel tapped on a video's page opens in the page under it, with the video in the
    // miniplayer. The site announces every such tap with this event, whatever was tapped.
    let visiting = false;
    window.addEventListener('navigate', event => {
        const { href, endpoint } = event.detail || {};
        if (visiting || location.pathname !== '/watch' || document.querySelector('[data-tube-fullscreen]')
            || endpoint?.commandMetadata?.webCommandMetadata?.webPageType !== 'WEB_PAGE_TYPE_CHANNEL') return;
        const rect = document.getElementById('player-container-id')?.getBoundingClientRect();
        if (!rect?.height) return;
        event.stopImmediatePropagation();
        window.webkit.messageHandlers.fullscreen.postMessage({
            channel: href, detail: JSON.stringify(event.detail),
            x: rect.x, y: rect.y, width: rect.width, height: rect.height,
        });
    }, { capture: true });
    window.tubeVisit = (href, detail) => {
        // Reopened from the miniplayer, the video can lie over the same channel already.
        if (decodeURI(location.pathname + '/').startsWith(decodeURI(href) + '/')) return;
        // A link from another app comes without the site's description of where it leads.
        if (!detail) return location.assign(href);
        let taken = false;
        window.addEventListener('state-navigatestart', () => { taken = true; }, { once: true });
        window.tubeCover?.();
        visiting = true;
        window.dispatchEvent(new CustomEvent('navigate', { detail: JSON.parse(detail) }));
        visiting = false;
        setTimeout(() => { if (!taken) location.assign(href); }, 700);
    };
})();
