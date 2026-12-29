// The mobile site makes the comments and description panel appear at once, where the YouTube
// app slides it up, and does the same on closing with the X. Closing by dragging is already
// animated by the page.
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
})();
