// The mobile site swaps panels, menus and pages at once, where the YouTube app moves them.
// Closing a panel by dragging is already animated by the page.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes tube-slide-up { from { transform: translateY(100%); } }
        @keyframes tube-fade-in { from { opacity: 0; } }
        .engagement-panel-section-list-background, .ytSpecBottomSheetLayoutHost {
            animation: tube-slide-up 0.3s cubic-bezier(0.2, 0, 0, 1); }
        .ytWebScrimHostBottomSheet { animation: tube-fade-in 0.3s; }
        @keyframes tube-spin { to { transform: rotate(1turn); } }
        .tube-cover { position: fixed; inset: 0; z-index: 2147483646; display: flex; align-items: center;
            justify-content: center; background: var(--yt-spec-base-background, #0f0f0f); }
        .tube-cover > div { width: 32px; height: 32px; border-radius: 50%; border: 3px solid transparent;
            border-top-color: #aaa; border-left-color: #aaa; animation: tube-spin 0.8s linear infinite; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    // Closing is held back until the sheet is off the screen, then the tap is passed on.
    let passing = false;
    window.addEventListener('click', event => {
        if (passing) return;
        // The X of the comments, description or playlist panel, or a tap outside a panel or menu.
        // The last two have headers of their own.
        const close = event.target.closest?.(`.engagement-panel-section-list-header .close-button button,
            .ytVideoTitleHeaderViewModelHeaderButton button,
            .playlist-engagement-panel-header-close-button button`);
        const outside = event.target.closest?.(
            'bottom-sheet-container ytw-scrim, ytm-engagement-panel-section-list-renderer ytw-scrim');
        const sheet = close?.closest('.engagement-panel-section-list-background')
            || outside?.closest('bottom-sheet-container, ytm-engagement-panel-section-list-renderer')
                .querySelector('.ytSpecBottomSheetLayoutHost, .engagement-panel-section-list-background');
        if (!sheet) return;
        const target = close || event.target;
        event.preventDefault();
        event.stopImmediatePropagation();
        const slide = sheet.animate({ transform: 'translateY(100%)' },
            { duration: 200, easing: 'ease-in', fill: 'forwards' });
        slide.onfinish = () => {
            passing = true;
            target.click();
            passing = false;
            // The page can reuse the sheet, so it must not stay moved down.
            setTimeout(() => slide.cancel(), 100);
        };
    }, { capture: true });

    // Only the arrow of the playlist's "Next" bar opens the list, where the YouTube app takes a tap
    // anywhere on the bar. The click iOS makes from such a tap misses the bar, so the touch is read.
    let pressed = null;
    window.addEventListener('touchstart', event => {
        const bar = event.target.closest?.('ytm-playlist-panel-entry-point');
        const { clientX: x, clientY: y } = event.touches[0];
        pressed = bar && !event.target.closest('button, a') ? { bar, x, y } : null;
    }, { capture: true, passive: true });
    window.addEventListener('touchend', event => {
        if (!pressed) return;
        const { bar, x, y } = pressed;
        pressed = null;
        const { clientX, clientY } = event.changedTouches[0];
        if (Math.hypot(clientX - x, clientY - y) > 10) return;
        event.preventDefault();
        bar.querySelector('button')?.click();
    }, { capture: true });

    // Back swaps the page too. The app takes a picture of it first and then calls tubeBack, so
    // that the picture can slide off the page before.
    let arrow = null;
    let returning = false;
    window.addEventListener('click', event => {
        const button = event.target.closest?.('.mobile-topbar-back-arrow');
        if (!button || returning) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        arrow = button;
        window.webkit.messageHandlers.fullscreen.postMessage('back');
    }, { capture: true });
    window.tubeBack = () => new Promise(resolve => {
        const arrived = () => {
            window.removeEventListener('state-navigateend', arrived);
            clearTimeout(timeout);
            // Two frames, so that the page is on screen and not only in place.
            const show = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            Promise.resolve(window.tubePlaced?.()).then(show);
        };
        const timeout = setTimeout(arrived, 1000);
        window.addEventListener('state-navigateend', arrived);
        returning = true;
        arrow?.click();
        returning = false;
    });

    // Opening a page slides in a stand-in with a spinner at once, as the app does with its own
    // screens. The site has one place for every page, so the new one cannot move until it is there.
    // Videos and the bottom tabs are not steps forward in that sense. Going back and forward by
    // swiping is animated by the web view and never pushes.
    let cover = null;
    const reveal = () => {
        if (!cover) return;
        const { panel, slide, timeout } = cover;
        cover = null;
        clearTimeout(timeout);
        slide.finished
            .then(() => panel.animate({ opacity: 0 }, { duration: 150, fill: 'forwards' }).finished)
            .then(() => panel.remove());
    };
    const slideIn = (still = false) => {
        // Already covered ahead of the page change.
        if (cover?.still) return;
        clearTimeout(cover?.timeout);
        cover?.panel.remove();
        const panel = document.createElement('div');
        panel.className = 'tube-cover';
        panel.appendChild(document.createElement('div'));
        // The bottom tabs stay where they are.
        const tabs = document.querySelector('ytm-pivot-bar-renderer')?.getBoundingClientRect();
        if (tabs?.height) panel.style.bottom = `${innerHeight - tabs.top}px`;
        document.documentElement.appendChild(panel);
        const slide = panel.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }],
            { duration: still ? 0 : 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        cover = { still, panel, slide, timeout: setTimeout(reveal, 3000) };
    };
    window.tubeCover = () => slideIn(true);
    // Search results take over the history entry of the search box instead of pushing one.
    for (const name of ['pushState', 'replaceState']) {
        const original = history[name];
        history[name] = function (...args) {
            // Menus only push a hash, which must not count as a new page.
            const url = () => location.pathname + location.search;
            const from = url();
            const searching = location.hash === '#searching';
            original.apply(this, args);
            if (url() === from || (name === 'replaceState' && !searching)
                || /^\/($|watch$|shorts\/|feed\/(library|subscriptions)$)/.test(location.pathname)) return;
            slideIn();
        };
    }
    window.addEventListener('state-navigateend', reveal);
    window.addEventListener('popstate', () => { if (location.hash !== '#bottom-sheet') reveal(); });
})();
