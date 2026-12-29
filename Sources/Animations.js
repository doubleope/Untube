// The mobile site swaps panels and pages at once, where the YouTube app moves them. Closing a
// panel by dragging is already animated by the page.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes tube-panel-up { from { transform: translateY(100%); } }
        .engagement-panel-section-list-background { animation: tube-panel-up 0.3s cubic-bezier(0.2, 0, 0, 1); }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    // The X is held back until the panel is off the screen, then pressed for the page.
    let closing = false;
    window.addEventListener('click', event => {
        const button = event.target.closest?.('.engagement-panel-section-list-header .close-button button');
        const panel = button?.closest('.engagement-panel-section-list-background');
        if (!panel || closing) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const slide = panel.animate({ transform: 'translateY(100%)' },
            { duration: 200, easing: 'ease-in', fill: 'forwards' });
        slide.onfinish = () => {
            closing = true;
            button.click();
            closing = false;
            // The page reuses the panel, so it must not stay moved down.
            setTimeout(() => slide.cancel(), 100);
        };
    }, { capture: true });

    // Opening a playlist or the history slides it in from the right, as going forward does.
    // Going back and forward by swiping is animated by the web view and never pushes.
    let incoming = null;
    const arrive = () => {
        if (!incoming) return;
        const { page, timeout } = incoming;
        incoming = null;
        clearTimeout(timeout);
        page.style.opacity = '';
        page.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }],
            { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    };
    const pushState = history.pushState;
    history.pushState = function (...args) {
        // Menus only push a hash, which must not count as a new page.
        const url = () => location.pathname + location.search;
        const from = url();
        pushState.apply(this, args);
        const page = document.querySelector('ytm-app > .page-container');
        if (!page || url() === from || !/^\/(playlist|feed\/(history|playlists))$/.test(location.pathname)) return;
        // Hidden until it has loaded, or it would show in place before sliding in.
        page.style.opacity = '0';
        incoming = { page, timeout: setTimeout(arrive, 3000) };
    };
    window.addEventListener('state-navigateend', arrive);
})();
