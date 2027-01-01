// Holding a video in a list opens its menu, as in the YouTube app. A web page would select text instead.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        html { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
        /* Worth copying from. */
        input, textarea, [contenteditable], ytm-comment-renderer, ytm-comment-thread-renderer,
        ytm-structured-description-content-renderer, ytm-expandable-video-description-body-renderer {
            -webkit-user-select: text; user-select: text; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    const menus = 'button[aria-label="Action menu"], button[aria-label="More actions"]';
    const menuOf = target => {
        if (!target.closest || target.closest('button, input, #player-container-id')) return null;
        for (let card = target; card && card !== document.body; card = card.parentElement) {
            const videos = new Set([...card.querySelectorAll('a[href^="/watch"], a[href^="/shorts/"]')]
                .map(link => link.getAttribute('href').match(/(?:v=|shorts\/)([\w-]{11})/)?.[1]));
            // Past the card, in the list.
            if (videos.size > 1) return null;
            const menu = videos.size && card.querySelector(menus);
            if (menu) return menu;
        }
        return null;
    };
    let start = null;
    let timer = 0;
    let held = false;
    window.addEventListener('touchstart', event => {
        clearTimeout(timer);
        held = false;
        if (event.touches.length !== 1) return;
        const { clientX: x, clientY: y } = event.touches[0];
        start = { x, y };
        const { target } = event;
        timer = setTimeout(() => {
            const menu = menuOf(target);
            if (!menu) return;
            held = true;
            window.webkit.messageHandlers.fullscreen.postMessage('held');
            menu.click();
        }, 450);
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', event => {
        const { clientX, clientY } = event.touches[0];
        if (!held && Math.hypot(clientX - start.x, clientY - start.y) > 10) clearTimeout(timer);
    }, { capture: true, passive: true });
    window.addEventListener('touchcancel', () => clearTimeout(timer), { capture: true, passive: true });
    // Letting go must neither open the video nor close the menu again.
    window.addEventListener('touchend', event => {
        clearTimeout(timer);
        if (held && event.cancelable) event.preventDefault();
    }, { capture: true, passive: false });
    window.addEventListener('click', event => {
        if (!held || !event.isTrusted) return;
        held = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, { capture: true });
})();
