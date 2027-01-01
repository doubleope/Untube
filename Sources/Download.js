// A button under the video that opens the video in the YouTube app, which can save it for offline.
(() => {
    const shape = (tag, attributes) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
        return node;
    };
    // Built node by node: signed-in YouTube rejects markup assigned as a string.
    const icon = shape('svg', { width: 24, height: 24, viewBox: '0 0 20 20', fill: 'none', stroke: '#fff', 'stroke-width': 2 });
    icon.append(shape('path', { d: 'M10 2v11M5 9l5 5 5-5M3 18h14' }));

    const button = document.createElement('button');
    button.setAttribute('aria-label', 'Download in the YouTube app');
    icon.style.flex = 'none';
    button.append(icon);
    button.style.cssText = 'display:flex;align-items:center;justify-content:center;'
        + 'height:40px;padding:0;border:0;background:none;';
    button.addEventListener('click', event => {
        event.stopPropagation();
        // Otherwise the audio carries on behind the other app.
        document.querySelector('video')?.pause();
        window.webkit.messageHandlers.fullscreen.postMessage('download');
    });

    // With one button more than the site planned for, the row is too wide for a small phone and runs
    // under the Subscribe button. Each button gives up some of the empty space around its icon.
    const style = document.createElement('style');
    const rows = '.ytCompactifyVideoActionBarViewModelActionButtons';
    style.textContent = `
        ${rows} { box-sizing: border-box; padding-left: 12px; }
        ${rows} > * { flex: 0 1 48px !important; min-width: 36px !important; margin-left: -7px !important; }
        ${rows} :is(toggle-button-view-model, button-view-model) { min-width: 0; }
        ${rows} > *, ${rows} button-view-model { justify-content: center; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    // Placed with Like and Share, before the overflow menu. The row is rebuilt between videos,
    // so it is placed again on the video's own events and on taps.
    const place = () => {
        const row = document.querySelector(rows);
        if (!row) return;
        // The overflow menu can arrive after the rest of the row.
        const more = row.querySelector('yt-overflow-menu-button-view-model');
        if (button.parentElement !== row || (more && button.nextElementSibling !== more)) row.insertBefore(button, more);
    };
    for (const name of ['loadedmetadata', 'playing', 'timeupdate', 'touchend'])
        window.addEventListener(name, place, true);
})();
