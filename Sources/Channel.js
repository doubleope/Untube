// A channel's tabs change the list under them and nothing else, as in the YouTube app. The site takes
// each for a page of its own: it scrolls up and adds a step to the history. Loaded after the scripts
// that watch the history, which should not see a new page either.
(() => {
    const channel = /^\/(@|channel\/|c\/|user\/)/;
    const style = document.createElement('style');
    style.textContent = `
        /* Keeps the row of tabs at the top of the screen, for which nothing around it may scroll. */
        ytm-app:has(yt-tab-group-shape) { overflow: clip visible !important; }
        .single-column-browse-results-tab-bar:has(yt-tab-group-shape) { position: sticky; top: 48px; z-index: 3;
            background: var(--yt-spec-base-background, #0f0f0f); }
        ytm-app:has(yt-tab-group-shape) > ytm-mobile-topbar-renderer.out,
        ytm-mobile-topbar-renderer.out:has(~ * yt-tab-group-shape) { top: 0 !important; }
        /* Short or still empty, a list must not pull the page down with it. */
        ytm-single-column-browse-results-renderer:has(yt-tab-group-shape) { min-height: calc(100vh - 48px); }
        [data-tube-switching] ytm-single-column-browse-results-renderer .tab-content { visibility: hidden; }
        [data-tube-switching] ytm-single-column-browse-results-renderer::after { content: ''; position: absolute;
            left: 50%; top: 140px; width: 26px; height: 26px; margin-left: -16px; border-radius: 50%;
            border: 3px solid transparent; border-top-color: #aaa; border-left-color: #aaa;
            animation: tube-spin 0.8s linear infinite; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    // How far down each tab was left.
    const places = new Map();
    let switching = null;
    const scroll = window.scrollTo;
    window.scrollTo = function (...args) {
        const top = typeof args[0] === 'object' ? args[0]?.top : args[1];
        if (switching && !top) return;
        scroll.apply(this, args);
    };
    const pane = () => document.querySelector('ytm-single-column-browse-results-renderer .tab-content:not([hidden])');
    const titleOf = tab => tab?.getAttribute('tab-title');

    const arrived = () => {
        document.documentElement.removeAttribute('data-tube-switching');
        scroll.call(window, 0, switching.top);
        // The site scrolls up once more at the end.
        switching.ending = setTimeout(() => { switching = null; }, 500);
    };
    const check = () => {
        if (!switching || switching.ending) return;
        const now = pane();
        const late = performance.now() - switching.start > 6000;
        if (late || (now && now !== switching.from && (now.innerText.trim() || now.querySelector('img, input')))) arrived();
        else requestAnimationFrame(check);
    };
    window.addEventListener('click', event => {
        const tab = event.target.closest?.('yt-tab-shape');
        const list = tab?.closest('ytm-single-column-browse-results-renderer');
        if (!list || !channel.test(location.pathname) || tab.getAttribute('aria-selected') === 'true') return;
        clearTimeout(switching?.ending);
        // Where the row of tabs reaches the top of the screen.
        const stuck = Math.round(list.getBoundingClientRect().top + scrollY - 48);
        places.set(titleOf(list.querySelector('yt-tab-shape[aria-selected="true"]')), scrollY);
        const top = scrollY < stuck ? scrollY : Math.max(stuck, places.get(titleOf(tab)) ?? 0);
        switching = { from: pane(), top, start: performance.now() };
        document.documentElement.setAttribute('data-tube-switching', '');
        if (scrollY > stuck) scroll.call(window, 0, stuck);
        requestAnimationFrame(check);
    }, { capture: true });

    const push = history.pushState;
    history.pushState = function (...args) {
        const next = new URL(args[2] ?? '', location.href);
        if (switching && !switching.pushed && channel.test(next.pathname)) {
            switching.pushed = true;
            return history.replaceState(...args);
        }
        // Menus only add a hash.
        if (next.pathname !== location.pathname) places.clear();
        push.apply(this, args);
    };
    window.addEventListener('popstate', () => { if (!channel.test(location.pathname)) places.clear(); });
})();
