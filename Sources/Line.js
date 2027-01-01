// With the controls hidden the site shows nothing of how far a video is. The YouTube app keeps a
// thin line along the bottom of it.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        .tube-line { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; pointer-events: none;
            background: rgba(255, 255, 255, 0.3); transition: opacity 0.2s; }
        .tube-line div { height: 100%; width: 0; background: #fff; }
        /* The controls and ads have lines of their own, and so does the app's miniplayer. */
        #player-container-id:has(#player-control-overlay.fadein, .ad-showing) .tube-line,
        [data-tube-fullscreen] .tube-line, html[data-tube-mini] .tube-line { opacity: 0; }
    `;
    const line = document.createElement('div');
    line.className = 'tube-line';
    line.append(document.createElement('div'));
    const update = event => {
        const video = event.target;
        const player = video.closest?.('#player-container-id');
        if (!player) return;
        // A live video has no length.
        const timed = Number.isFinite(video.duration) && video.duration > 0;
        line.style.display = timed ? '' : 'none';
        if (timed) line.firstChild.style.width = `${video.currentTime / video.duration * 100}%`;
        if (!style.isConnected) document.documentElement.append(style);
        if (line.parentElement !== player) player.append(line);
    };
    for (const name of ['timeupdate', 'seeking', 'loadedmetadata']) document.addEventListener(name, update, true);
})();
