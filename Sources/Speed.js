// Speeds above 2x, where YouTube's own stop. They are set on the video itself, past the player, which
// goes on thinking it runs at the speed chosen before.
(() => {
    const speeds = [2.5, 3, 3.5, 4];
    let chosen = 0;
    let isTouched = false;
    const player = () => document.getElementById('movie_player');
    const video = () => player()?.querySelector('video');
    const apply = () => {
        // Holding a finger on the video plays it at 2x until it lifts. Ads run as they are.
        if (!chosen || isTouched || !video() || player().classList.contains('ad-showing')) return;
        if (video().playbackRate !== chosen) video().playbackRate = chosen;
    };
    for (const name of ['ratechange', 'playing', 'loadeddata']) window.addEventListener(name, apply, true);
    window.addEventListener('touchstart', () => { isTouched = true; }, { capture: true, passive: true });
    for (const name of ['touchend', 'touchcancel']) window.addEventListener(name, event => {
        isTouched = event.touches.length > 0;
        setTimeout(apply, 300);
    }, { capture: true, passive: true });

    const style = document.createElement('style');
    style.textContent = `
        .tube-speeds { display: flex; gap: 8px; padding: 12px 16px 8px; }
        .tube-speeds button { flex: 1; height: 32px; border: 0; border-radius: 16px; background: rgba(255, 255, 255, 0.1);
            color: #f1f1f1; font: 500 12px Roboto, sans-serif; }
        .tube-speeds button[aria-pressed="true"] { background: #f1f1f1; color: #0f0f0f; }
    `;
    const show = () => {
        if (!chosen) return;
        const sheet = document.querySelector('bottom-sheet-container:not([hidden])');
        const shown = sheet?.querySelector('.ytwVariableSpeedControllerViewModelPlaybackSpeedDisplay')
            ?? [...sheet?.querySelectorAll('player-settings-menu > yt-list-item-view-model') ?? []]
                .find(row => row.querySelector('.ytListItemViewModelTitle')?.textContent === 'Speed')
                ?.querySelector('.ytListItemViewModelSelectionText');
        if (shown && shown.textContent !== `${chosen}x`) shown.textContent = `${chosen}x`;
    };
    const offer = () => {
        show();
        const sheet = document.querySelector('bottom-sheet-container variable-speed-controller-view-model');
        if (!sheet || sheet.querySelector('.tube-speeds')) return;
        if (!style.isConnected) document.documentElement.append(style);
        const row = document.createElement('div');
        row.className = 'tube-speeds';
        const mark = () => [...row.children].forEach((button, index) =>
            button.setAttribute('aria-pressed', String(speeds[index] === chosen)));
        for (const speed of speeds) {
            const button = document.createElement('button');
            button.textContent = `${speed}x`;
            button.addEventListener('click', () => {
                chosen = speed;
                isTouched = false;
                apply();
                mark();
                show();
            });
            row.append(button);
        }
        mark();
        // YouTube's own controls take over again. Choosing the speed the player thinks it has does
        // nothing there, so it is put on the video here.
        const release = event => {
            if (!chosen || row.contains(event.target)) return;
            chosen = 0;
            mark();
            setTimeout(() => {
                const rate = player()?.getPlaybackRate?.() || 1;
                if (video()) video().playbackRate = rate;
                const shown = sheet.querySelector('.ytwVariableSpeedControllerViewModelPlaybackSpeedDisplay');
                if (shown) shown.textContent = `${rate}x`;
            }, 50);
        };
        for (const name of ['click', 'input']) sheet.addEventListener(name, release, true);
        sheet.append(row);
        // The sheet is sized for what it came with.
        const content = sheet.closest('.ytSpecBottomSheetLayoutContentWrapper');
        const height = parseFloat(content?.style.maxHeight);
        if (height) content.style.maxHeight = `${height + 52}px`;
    };
    new MutationObserver(offer).observe(document, { childList: true, subtree: true, characterData: true });
})();
