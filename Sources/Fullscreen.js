// iPhone has no element fullscreen, so the YouTube player falls back to Apple's video player,
// which lacks double-tap to skip. This stands in for the missing API by stretching the element
// over the page, which keeps YouTube's own controls.
(() => {
    // What the page asked for and what is stretched differ when it asks for the bare video.
    let requested = null;
    let current = null;
    // Menus change only the hash, so this is what tells them apart from leaving the video.
    const url = () => location.pathname + location.search;
    let watching = null;
    const style = document.createElement('style');
    style.textContent = `
        [data-tube-fullscreen] { position: fixed !important; inset: 0 !important; width: 100vw !important;
            height: 100vh !important; max-width: none !important; max-height: none !important;
            margin: 0 !important; z-index: 2147483647 !important; background: #000 !important; }
        [data-tube-fullscreen-parent] { transform: none !important; filter: none !important; perspective: none !important;
            contain: none !important; will-change: auto !important; z-index: 2147483647 !important;
            overflow: visible !important; }
        [data-tube-fullscreen] #player, [data-tube-fullscreen] .html5-video-player,
        [data-tube-fullscreen] .html5-video-container { width: 100% !important; height: 100% !important;
            padding: 0 !important; margin: 0 !important; transform: none !important; }
        /* Menus such as the gear's open over the video. */
        /* The site leaves the glow around a fullscreen video in place, over the page, when the
           video changed while fullscreen. */
        html:not(:has([data-tube-fullscreen])) ytm-cinematic-container-renderer.fullscreen { display: none !important; }
        html:has([data-tube-fullscreen]) bottom-sheet-container { z-index: 2147483647 !important; }
        /* The row with like and share lies over the time and the button that leaves fullscreen. They
           go above it, as in the YouTube app, and the empty part of the row lets taps through. */
        [data-tube-fullscreen]:has(.fullscreen-action-menu) :is(.player-controls-bottom, yt-progress-bar) {
            translate: 0 -48px; }
        .fullscreen-action-menu, .fullscreen-action-menu * { pointer-events: none; }
        .fullscreen-action-menu button, .fullscreen-action-menu button * { pointer-events: auto; }
        .tube-title { display: none; }
        [data-tube-fullscreen]:has(#player-control-overlay.fadein):not(:has(.ad-showing)) .tube-title {
            display: block; position: absolute; left: 48px; top: 14px; max-width: 50%; z-index: 3;
            pointer-events: none; font: 500 16px/22px Roboto, sans-serif; color: #fff; text-shadow: 0 0 4px #0008; }
        .tube-title > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .tube-title > :last-child { font-size: 12px; line-height: 16px; font-weight: 400; color: #ddd; }
        /* The "More videos" suggestions that come up with the controls. */
        ytm-fullscreen-related-videos-entry-point-view-model, .ytmFullscreenRelatedVideosEntryPointViewModelHost,
        .fullscreen-recommendations-wrapper, .fullscreen-watch-next-entrypoint-wrapper,
        .fullscreen-more-videos-endpoint, .ytp-fullscreen-grid, ytm-endscreen-video-renderer,
        [class*="ytFullscreenVideoRecommendations"] { display: none !important; }
        /* YouTube sizes the video with inline pixel values, so pin it to the screen itself. */
        [data-tube-fullscreen] video { position: fixed !important; left: 0 !important; top: 0 !important;
            width: 100vw !important; height: 100vh !important; margin: 0 !important;
            transform: none !important; object-fit: contain !important; }
    `;

    const markParents = (element, on) => {
        for (let parent = element.parentElement; parent; parent = parent.parentElement)
            parent.toggleAttribute('data-tube-fullscreen-parent', on);
    };
    const announce = target => {
        window.webkit.messageHandlers.fullscreen.postMessage(!!current);
        for (const name of ['fullscreenchange', 'webkitfullscreenchange'])
            target.dispatchEvent(new Event(name, { bubbles: true }));
        window.dispatchEvent(new Event('resize'));
    };
    // What is playing, at the top while the controls show, as the page with its title is covered.
    const title = document.createElement('div');
    title.className = 'tube-title';
    title.append(document.createElement('span'), document.createElement('span'));
    const name = () => {
        const data = document.getElementById('movie_player')?.getVideoData?.();
        if (!current || !data?.title) return;
        title.firstChild.textContent = data.title;
        title.lastChild.textContent = data.author || '';
        if (title.parentElement !== current) current.append(title);
    };
    // The next video can start without leaving fullscreen.
    for (const event of ['loadedmetadata', 'playing']) document.addEventListener(event, name, { capture: true });
    const enter = function () {
        // YouTube asks for the bare video on iPhone. Its controls and double-tap live beside
        // the video, inside the player container.
        const target = this.tagName === 'VIDEO' && this.closest('#player-container-id') || this;
        // The player's fullscreen button can ask to enter again instead of calling exit.
        // It can name a different part of the same player, so nesting counts as the same.
        if (current && (current.contains(target) || target.contains(current))) return exit();
        if (current) exit();
        if (!style.isConnected) document.documentElement.appendChild(style);
        requested = this;
        watching = url();
        current = target;
        markParents(target, true);
        target.setAttribute('data-tube-fullscreen', '');
        name();
        setTimeout(() => announce(this));
        return Promise.resolve();
    };
    const exit = () => {
        const previous = requested;
        if (current) {
            current.removeAttribute('data-tube-fullscreen');
            markParents(current, false);
            current = requested = null;
            setTimeout(() => announce(previous));
        }
        return Promise.resolve();
    };

    // The site measures the progress bar when the window changes size, which is before the phone has
    // finished turning. It would keep the wrong width, so that dragging the bar lands elsewhere.
    let settled = 0;
    window.addEventListener('resize', event => {
        if (!event.isTrusted) return;
        clearTimeout(settled);
        settled = setTimeout(() => window.dispatchEvent(new Event('resize')), 500);
    });

    const define = (object, names, descriptor) => {
        for (const name of names) Object.defineProperty(object, name, { configurable: true, ...descriptor });
    };
    define(Element.prototype, ['requestFullscreen', 'webkitRequestFullscreen', 'webkitRequestFullScreen'], { value: enter });
    define(Document.prototype, ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen'], { value: exit });
    define(Document.prototype, ['fullscreenElement', 'webkitFullscreenElement', 'webkitCurrentFullScreenElement'], { get: () => requested });
    define(Document.prototype, ['fullscreenEnabled', 'webkitFullscreenEnabled'], { get: () => true });
    define(Document.prototype, ['webkitIsFullScreen'], { get: () => !!current });

    define(HTMLVideoElement.prototype, ['webkitExitFullscreen', 'webkitExitFullScreen'], { value: exit });
    define(HTMLVideoElement.prototype, ['webkitDisplayingFullscreen'], { get: () => !!current });

    // The site only notices when it is the video that goes fullscreen, as with its own button.
    const enterPlayer = player => enter.call(player.querySelector('video') ?? player);

    // Called by the app when the phone itself is turned. Only a video being watched goes fullscreen.
    window.tubeRotate = landscape => {
        if (!landscape) return exit();
        const player = location.pathname === '/watch' && document.getElementById('player-container-id');
        if (player && !current) enterPlayer(player);
    };

    // Swipe up to float the video, on the video when upright and from the lower third in
    // fullscreen. Swipe down leaves fullscreen, or shrinks an upright video to the miniplayer.
    // Swipe sideways to enter or leave fullscreen. Upward drags in fullscreen would open the list
    // of other videos, so they are kept from the page, which needs these listeners to be
    // registered before its own.
    let start = null;
    let vertical = null;
    let sideways = false;
    let pointer = null;
    let touched = null;
    // The page saw the finger go down and will not see it lift, so it would take a swipe for a
    // hold and stay at 2x speed. Telling it the touch was cancelled ends the hold.
    const release = () => {
        if (!touched) return;
        const { target, touches } = touched;
        touched = null;
        if (pointer) pointer.target.dispatchEvent(new PointerEvent('pointercancel',
            { pointerId: pointer.id, pointerType: 'touch', isPrimary: true, bubbles: true, composed: true }));
        target.dispatchEvent(new TouchEvent('touchcancel', { changedTouches: touches, bubbles: true, composed: true }));
    };
    window.addEventListener('pointerdown', event => {
        pointer = { id: event.pointerId, target: event.target };
    }, { capture: true, passive: true });
    window.addEventListener('touchstart', event => {
        // Menus are left alone so that they can be scrolled.
        const onMenu = event.target.closest?.('bottom-sheet-container');
        const onPlayer = current || (location.pathname === '/watch' && event.target.closest?.('#player-container-id'));
        const touch = onPlayer && !onMenu && event.touches.length === 1 ? event.touches[0] : null;
        // Copy the coordinates: the Touch object can follow the finger.
        start = touch && {
            clientX: touch.clientX, clientY: touch.clientY, at: performance.now(),
            onBar: !!event.target.closest('yt-progress-bar'),
            // The play button is where a thumb lands, so swipes can start on buttons too, but a
            // tap that slides a little must still press them.
            slack: event.target.closest('button, [role="button"]') ? 40 : 24,
        };
        vertical = null;
        sideways = false;
        touched = start && { target: event.target, touches: event.changedTouches };
    }, { capture: true, passive: true });
    for (const name of ['touchmove', 'touchend', 'pointermove', 'pointerup']) {
        window.addEventListener(name, event => {
            if (!start) return;
            const point = event.changedTouches ? event.changedTouches[0] : event;
            const dx = point.clientX - start.clientX;
            const dy = point.clientY - start.clientY;
            // The direction is fixed by the first real movement, so a wandering finger stays put.
            if (vertical === null && Math.hypot(dx, dy) > start.slack) {
                vertical = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
                // Dragging along the progress bar seeks, and a finger held down for 2x speed can drift.
                sideways = !vertical && !start.onBar && performance.now() - start.at < 400;
                // The app moves the video along with the finger from here on.
                if (vertical > 0 && !current) {
                    const rect = document.getElementById('player-container-id').getBoundingClientRect();
                    // The finger may have pulled the whole page down a little, which springs back.
                    const pulled = Math.min(0, scrollY);
                    window.webkit.messageHandlers.fullscreen.postMessage(
                        { x: rect.x, y: rect.y + pulled, width: rect.width, height: rect.height });
                }
            }
            if (!vertical && !sideways) return;
            // Kept from the page and from scrolling.
            event.stopImmediatePropagation();
            if (event.cancelable) event.preventDefault();
            release();
            if (name !== 'touchend') return;
            if (sideways) {
                if (Math.abs(dx) < 60) return;
                if (current) exit();
                else enterPlayer(document.getElementById('player-container-id'));
                return;
            }
            if (Math.abs(dy) < 60) return;
            // The app has to start picture-in-picture, because a swipe does not count as the user
            // gesture WebKit asks for.
            if (vertical < 0 && (!current || start.clientY > innerHeight * 2 / 3))
                window.webkit.messageHandlers.fullscreen.postMessage('pip');
            else if (vertical > 0 && current) exit();
        }, { capture: true, passive: false });
    }

    // Navigating away removes the player without an exit call.
    window.addEventListener('yt-navigate-start', exit);
    window.addEventListener('popstate', () => { if (url() !== watching) exit(); });
})();
