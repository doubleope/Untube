// Only the play button pauses, and a double tap anywhere beside it skips, as in the YouTube app.
(() => {
    // The site is trying out pausing on any tap while the controls show. Its settings arrive in
    // pieces while the page loads, and are read once the player starts.
    let settings;
    const settle = () => {
        const flags = settings?.get?.('EXPERIMENT_FLAGS');
        if (flags) flags.mweb_enable_click_to_play_pause = false;
    };
    Object.defineProperty(window, 'ytcfg', {
        configurable: true,
        enumerable: true,
        get: () => settings,
        set(value) {
            settings = value;
            const set = value?.set;
            if (typeof set !== 'function') return;
            value.set = function () {
                const result = set.apply(this, arguments);
                settle();
                return result;
            };
            settle();
        },
    });

    const style = document.createElement('style');
    style.textContent = `
        /* The gaps between previous, play and next count as the video. */
        div:has(> player-middle-controls), player-middle-controls, .player-controls-middle-core-buttons,
        .player-controls-middle-core-buttons > div { pointer-events: none !important; }
        #player-control-overlay.fadein .player-controls-middle-core-buttons button { pointer-events: auto; }
        /* The first tap of a double tap brings up the controls, so the second would land on a
           button that was not there when the finger set out. */
        html[data-tube-tapped] #player-control-overlay .player-controls-middle-core-buttons button {
            pointer-events: none !important; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    let start = null;
    let timer = 0;
    window.addEventListener('touchstart', event => {
        const touch = event.touches.length === 1 && event.target.closest?.('.player-controls-background')
            ? event.touches[0] : null;
        start = touch && { x: touch.clientX, y: touch.clientY, at: performance.now() };
    }, { capture: true, passive: true });
    window.addEventListener('touchend', event => {
        const touch = event.changedTouches[0];
        if (!start || performance.now() - start.at > 300
            || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) return;
        document.documentElement.setAttribute('data-tube-tapped', '');
        clearTimeout(timer);
        timer = setTimeout(() => document.documentElement.removeAttribute('data-tube-tapped'), 350);
        // iPhone holds a click back in case a second tap follows, and can then drop the first of
        // the two, so the click is made here instead.
        if (event.cancelable) event.preventDefault();
        const { target } = event;
        const box = target.getBoundingClientRect();
        // The site only skips in the outer thirds.
        const clientX = touch.clientX < box.left + box.width / 2 ? box.left + 1 : box.right - 1;
        setTimeout(() => target.dispatchEvent(new PointerEvent('click', {
            bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
            pointerType: 'touch', isPrimary: true, clientX, clientY: touch.clientY,
        })));
    }, { capture: true, passive: false });
})();
