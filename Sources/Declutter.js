// Removes Shorts, the home feed and the suggestions under videos. Comments stay.
// Home gets a search card where the feed was.
(() => {
    // The player's own autoplay switch. The site turns itself back on if only its cookie is changed.
    window.addEventListener('timeupdate', () => {
        document.querySelector('button.ytwAutonavToggleButtonHost[aria-pressed="true"]')?.click();
    }, true);

    const style = document.createElement('style');
    style.textContent = `
        [tab-identifier="FEwhat_to_watch"],
        html[data-tube-path="/"] ytm-rich-grid-renderer,
        html[data-tube-path="/"] ytm-feed-filter-chip-bar-renderer,

        ytm-pivot-bar-item-renderer:has(.pivot-shorts),
        yt-tab-shape[tab-title="Shorts"],
        ytm-reel-shelf-renderer,
        ytm-shorts-lockup-view-model,
        grid-shelf-view-model:has(ytm-shorts-lockup-view-model),
        ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model),
        ytm-video-with-context-renderer:has(a[href^="/shorts/"]),

        /* Only the videos: signed in, the same section can hold the comments. */
        [section-identifier="related-items"] :is(ytm-video-with-context-renderer, ytm-compact-video-renderer,
            yt-lockup-view-model, ytm-rich-item-renderer, ytm-compact-radio-renderer, ytm-radio-renderer,
            ytm-compact-playlist-renderer, ytm-continuation-item-renderer),

        /* "Open App" sits in the header's sign-in slot. Signing in stays under the You tab. */
        .mobile-topbar-header-sign-in-button,

        /* Rows in menus that YouTube's own app has no use for. "Open App" is always two above Help, and
           the two for finding faults are the only ones in the gear's menu made this way. */
        ytm-menu-item:has(> button):has(+ ytm-menu-item + ytm-menu-item > a[href*="support.google.com/youtube"]),
        bottom-sheet-container:has(switch-list-item-view-model) yt-list-item-view-model[role="presentation"],

        /* What YouTube lays over the end of a video. */
        .ytp-endscreen-content, .ytp-ce-element, .ytp-autonav-endscreen, .ytp-pause-overlay { display: none !important; }

        /* YouTube keeps the row under the video clear and untappable while it fits the buttons
           in, and with the download button among them it can stay that way. */
        .ytCompactifyVideoActionBarViewModelUnmeasured,
        .ytCompactifyVideoActionBarViewModelActionButtons { opacity: 1 !important; pointer-events: auto !important; }
        .ytCompactifyVideoActionBarViewModelActionButtons button { pointer-events: auto !important; }

        /* With the suggestions gone, there is nothing under the comments to divide them from. */
        ytm-single-column-watch-next-results-renderer ytm-item-section-renderer { border-bottom: 0 !important; }
        /* A video is at the very top, as in the YouTube app. */
        html[data-tube-path="/watch"] ytm-mobile-topbar-renderer { display: none !important; }
        html[data-tube-path="/watch"] .player-container { top: 0 !important; }
        html[data-tube-path="/watch"] ytm-app { padding-top: 0 !important; }
        html[data-tube-path="/watch"] { scroll-padding-top: 56.25vw !important; }
        @media (orientation: portrait) {
            html[data-tube-path="/watch"] ytm-engagement-panel { top: 56.25vw !important; }
        }
        /* The miniplayer has buttons of its own. */
        #player-control-overlay { transition: opacity 0.15s; }
        html[data-tube-mini] #player-control-overlay { opacity: 0 !important; }
        /* The playlist's "Next" bar, lifted off the bottom edge. */
        ytm-playlist-panel-entry-point { bottom: 48px !important; }

        .tube-search { padding: 48px 23px 0; font-family: Roboto, sans-serif; }
        html:not([data-tube-path="/"]) .tube-search { display: none; }
        .tube-search > svg { display: block; margin: 0 auto 18px; }
        .tube-search div { display: flex; gap: 8px; }
        .tube-search button { height: 40px; border: 0; border-radius: 20px; background: #272727;
            padding: 0; color: #f1f1f1; }
        .tube-search .tube-field { flex: 1; padding: 0 16px; color: #717171; text-align: left;
            font: 16px Roboto, sans-serif; }
        .tube-search .tube-mic { width: 40px; display: flex; align-items: center; justify-content: center; }
        .tube-search .tube-last { display: flex; gap: 12px; margin-top: 28px; border-radius: 12px;
            overflow: hidden; background: #1a1a1a; color: #f1f1f1; text-decoration: none; }
        .tube-search .tube-last[hidden] { display: none; }
        .tube-search .tube-last-picture { display: block; position: relative; flex: none; width: 142px; height: 80px; }
        .tube-last img { display: block; width: 100%; height: 100%; object-fit: cover; background: #272727; }
        .tube-search .tube-last-bar { display: block; position: absolute; inset: auto 0 0; height: 4px;
            background: rgba(255, 255, 255, 0.3); }
        .tube-search .tube-last-bar[hidden] { display: none; }
        .tube-search .tube-last-bar div { display: block; height: 100%; background: rgb(var(--tube-main)); }
        .tube-search .tube-last-text { flex: 1; min-width: 0; flex-direction: column; justify-content: center;
            gap: 3px; padding-right: 12px; }
        .tube-search .tube-last-text div { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden;
            -webkit-line-clamp: 1; color: #aaa; font-size: 12px; line-height: 16px; }
        .tube-search .tube-last-text .tube-last-title { -webkit-line-clamp: 2; color: #f1f1f1; font-size: 14px;
            line-height: 18px; }

        /* Private and deleted videos in a playlist, which have neither a channel nor a length. Said at
           the end, as the first of them may only load later and would push the list down. */
        ytm-playlist-video-renderer:has(.YtmCompactMediaItemSubhead:empty):has(.thumbnailBottomOverlayGroupHost:empty) {
            display: none !important; }
        ytm-playlist-video-list-renderer:has(.YtmCompactMediaItemSubhead:empty):has(.thumbnailBottomOverlayGroupHost:empty)::after {
            content: 'Unavailable videos are hidden'; display: block; padding: 16px 12px; color: #aaa; font-size: 12px; }

        /* The site places the line under the chosen tab by adding up the tabs before it, and still
           counts the space next to the hidden one. */
        yt-tab-group-shape .tabGroupShapeSlider { transition-property: transform, width, translate; }
        yt-tab-group-shape:has(yt-tab-shape[tab-title="Shorts"] ~ yt-tab-shape[aria-selected="true"])
            .tabGroupShapeSlider { translate: -24px; }
    `;

    // The site moves that line a moment after choosing the tab. Without waiting for it, the line
    // would first hop the wrong way.
    window.addEventListener('click', event => {
        const line = event.target.closest?.('yt-tab-shape')?.closest('yt-tab-group-shape')
            ?.querySelector('.tabGroupShapeSlider');
        if (!line) return;
        line.style.translate = getComputedStyle(line).translate;
        const release = () => {
            moved.disconnect();
            line.style.translate = '';
        };
        const moved = new MutationObserver(release);
        moved.observe(line, { attributeFilter: ['style'] });
        setTimeout(release, 1000);
    }, { capture: true });

    // Home as the YouTube app shows it to someone with no feed: the logo over a search field.
    const svg = (width, height, box, paths) => {
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        for (const [name, value] of Object.entries({ width, height, viewBox: box })) icon.setAttribute(name, value);
        for (const [d, fill] of paths) {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            path.setAttribute('fill', fill);
            icon.append(path);
        }
        return icon;
    };
    const card = document.createElement('div');
    card.className = 'tube-search';
    const row = document.createElement('div');
    // The header's own buttons do the work, so both ways in behave the same.
    const button = (name, label, target) => {
        const element = document.createElement('button');
        element.className = name;
        element.setAttribute('aria-label', label);
        element.addEventListener('click', () => document.querySelector(target)?.click());
        row.append(element);
        return element;
    };
    button('tube-field', 'Search YouTube', '.topbar-button-search-button').textContent = 'Search YouTube';
    button('tube-mic', 'Search with your voice', 'ytm-mobile-topbar-renderer .icon-microphone_on button')
        .append(svg(22, 22, '0 0 24 24', [['M12 2a4 4 0 0 0-4 4v6a4 4 0 0 0 8 0V6a4 4 0 0 0-4-4zM5 11h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.9V21h-2v-3.1A7 7 0 0 1 5 11z', 'currentColor']]));
    card.append(svg(80, 56, '0 0 80 56', [
        ['M78.3 8.8a10 10 0 0 0-7-7C65 0 40 0 40 0S15 0 8.7 1.8a10 10 0 0 0-7 7C0 15 0 28 0 28s0 13 1.7 19.2a10 10 0 0 0 7 7C15 56 40 56 40 56s25 0 31.3-1.8a10 10 0 0 0 7-7C80 41 80 28 80 28s0-13-1.7-19.2z', '#ff0033'],
        ['M32 40 53 28 32 16z', '#fff'],
    ]), row, window.tubeLast());
    new MutationObserver(() => {
        if (!card.isConnected && location.pathname === '/') {
            document.querySelector('ytm-app > .page-container')?.append(card);
            window.tubeLast();
        }
    }).observe(document, { childList: true, subtree: true });

    // For the app's opening animation, which lasts until Home is there to be seen. Being in the page is
    // not enough: until the next frame is drawn, the site's gray placeholders are still on screen.
    let drawn;
    window.tubeHomeReady = () => {
        if (drawn === undefined && card.isConnected && card.getBoundingClientRect().width > 0
            && document.querySelector('.topbar-button-search-button')) {
            drawn = false;
            requestAnimationFrame(() => requestAnimationFrame(() => { drawn = true; }));
        }
        return drawn === true;
    };

    // YouTube changes pages without reloading, so the path is tracked for the home-only rules.
    const update = () => {
        const short = location.pathname.match(/^\/shorts\/([\w-]+)/);
        if (short) {
            // Has the sound turned on, since the site starts a freshly loaded video muted.
            sessionStorage.setItem('tubeSound', '1');
            return location.replace('/watch?v=' + short[1]);
        }
        document.documentElement.dataset.tubePath = location.pathname;
        if (!style.isConnected) document.documentElement.appendChild(style);
    };
    for (const name of ['pushState', 'replaceState']) {
        const original = history[name];
        history[name] = function (...args) {
            original.apply(this, args);
            update();
        };
    }
    window.addEventListener('popstate', update);
    update();
})();
