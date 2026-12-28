// Removes Shorts, the home feed and the suggestions under videos. Comments stay.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        [tab-identifier="FEwhat_to_watch"],
        html[data-tube-path="/"] ytm-rich-grid-renderer,
        html[data-tube-path="/"] ytm-feed-filter-chip-bar-renderer,

        ytm-pivot-bar-item-renderer:has(.pivot-shorts),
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

        /* What YouTube lays over the end of a video. */
        .ytp-endscreen-content, .ytp-ce-element, .ytp-autonav-endscreen, .ytp-pause-overlay { display: none !important; }

        /* YouTube keeps the row under the video clear while it fits the buttons in, and with
           the download button among them it can stay that way. */
        .ytCompactifyVideoActionBarViewModelActionButtons { opacity: 1 !important; }
    `;

    // YouTube changes pages without reloading, so the path is tracked for the home-only rules.
    const update = () => {
        const short = location.pathname.match(/^\/shorts\/([\w-]+)/);
        if (short) return location.replace('/watch?v=' + short[1]);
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
