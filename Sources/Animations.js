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

    // Closing a panel by its small handle is the site's own. The YouTube app takes a pull down from
    // anywhere on it once it is scrolled to the top.
    let pull = null;
    const closing = sheet => sheet.querySelector(`.engagement-panel-section-list-header .close-button button,
        .ytVideoTitleHeaderViewModelHeaderButton button, .playlist-engagement-panel-header-close-button button`);
    const atTop = (element, sheet) => {
        for (; element && element !== sheet.parentElement; element = element.parentElement)
            if (element.scrollTop > 0) return false;
        return true;
    };
    window.addEventListener('touchstart', event => {
        const sheet = event.target.closest?.('.engagement-panel-section-list-background');
        pull = null;
        if (!sheet || event.touches.length > 1 || !closing(sheet) || !atTop(event.target, sheet)
            || event.target.closest('.engagement-panel-drag-container, input, textarea, [contenteditable]')) return;
        const { clientX: x, clientY: y } = event.touches[0];
        pull = { sheet, x, y, at: performance.now(), pulling: null };
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', event => {
        if (!pull) return;
        const { clientX, clientY } = event.touches[0];
        const down = clientY - pull.y;
        // The first movement decides, as scrolling cannot be stopped later.
        pull.pulling ??= down > Math.abs(clientX - pull.x);
        if (!pull.pulling) { pull = null; return; }
        event.preventDefault();
        event.stopImmediatePropagation();
        pull.sheet.style.transform = `translateY(${Math.max(0, down)}px)`;
    }, { capture: true, passive: false });
    for (const name of ['touchend', 'touchcancel']) window.addEventListener(name, event => {
        if (!pull?.pulling) { pull = null; return; }
        const { sheet, y, at } = pull;
        pull = null;
        event.stopImmediatePropagation();
        const down = event.changedTouches[0].clientY - y;
        const fast = down > 40 && down / (performance.now() - at) > 0.5;
        const from = sheet.style.transform;
        if (name === 'touchend' && (fast || down > sheet.clientHeight / 3)) {
            closing(sheet)?.click();
            // Once it is off the screen, as the site can use the same one again.
            setTimeout(() => { sheet.style.transform = ''; }, 350);
        } else {
            sheet.style.transform = '';
            sheet.animate([{ transform: from }, { transform: 'none' }],
                { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        }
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
    // The site has its arrow in playlists only. Every page opened from another gets one here, in
    // place of the logo.
    const roots = ['/', '/feed/subscriptions', '/feed/library', '/feed/you'];
    const back = document.createElement('style');
    const deep = `html:not(${roots.map(path => `[data-tube-path="${path}"]`).join()}) ytm-home-logo`;
    const shape = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10.293 4.293 2.586 12l7.707 7.706a1 1 0 101.414-1.413L6.414 13H20a1 1 0 000-2H6.414l5.293-5.292a1 1 0 00-1.414-1.415Z'/%3E%3C/svg%3E")`;
    back.textContent = `
        ${deep}, ${deep} button { width: 48px !important; }
        ${deep} button { position: relative; }
        ${deep} button > * { visibility: hidden; }
        ${deep} button::after { content: ''; position: absolute; left: 12px; top: 12px; width: 24px; height: 24px;
            background: var(--yt-spec-text-primary, #f1f1f1); -webkit-mask: ${shape} center / 24px no-repeat; }
    `;
    document.addEventListener('DOMContentLoaded', () => document.head.append(back));
    let returning = false;
    window.addEventListener('click', event => {
        const own = event.target.closest?.('.mobile-topbar-back-arrow');
        const logo = event.target.closest?.('ytm-home-logo');
        if (logo && roots.includes(location.pathname)) {
            // The site would open Home in this tab.
            if (location.pathname === '/') return;
            event.preventDefault();
            event.stopImmediatePropagation();
            window.webkit.messageHandlers.fullscreen.postMessage({ tab: '/' });
            return;
        }
        if (!(own || logo) || returning) return;
        // A page opened first has none before it, and the logo leads to Home.
        if (logo && !(window.navigation?.canGoBack ?? history.length > 1)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        arrow = own;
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
        if (arrow) arrow.click();
        else history.back();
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
