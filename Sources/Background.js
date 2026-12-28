// Keeps playback going when the app is left or the phone locked, and adds picture-in-picture.
(() => {
    // YouTube pauses when it sees the page hidden, so it is never told.
    for (const [name, value] of [['hidden', false], ['webkitHidden', false],
                                 ['visibilityState', 'visible'], ['webkitVisibilityState', 'visible']])
        Object.defineProperty(Document.prototype, name, { configurable: true, get: () => value });
    // The last one also keeps the player from closing picture-in-picture again.
    for (const name of ['visibilitychange', 'webkitvisibilitychange', 'webkitpresentationmodechanged'])
        window.addEventListener(name, event => event.stopImmediatePropagation(), true);

    // Only the app switches modes. The page's own calls would close picture-in-picture.
    const setMode = HTMLVideoElement.prototype.webkitSetPresentationMode;
    HTMLVideoElement.prototype.webkitSetPresentationMode = () => {};

    // WebKit can pause the video itself on the way to the background, so the app calls these around it.
    let wasPlaying = false;
    window.tubeRemember = () => {
        const video = document.querySelector('video');
        wasPlaying = !!video && !video.paused;
    };
    window.tubeResume = () => {
        const video = document.querySelector('video');
        if (wasPlaying && video?.paused) video.play();
    };

    // Built node by node: signed-in YouTube rejects markup assigned as a string.
    const shape = (tag, attributes) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
        return node;
    };
    const icon = shape('svg', { width: 22, height: 18, viewBox: '0 0 22 18', fill: 'none', stroke: '#fff', 'stroke-width': 2 });
    icon.append(shape('rect', { x: 1, y: 1, width: 20, height: 16, rx: 2 }),
                shape('rect', { x: 11, y: 9, width: 7, height: 5, fill: '#fff' }));

    // Picture-in-picture only starts while the app is on screen, so it needs a button.
    const button = document.createElement('button');
    button.setAttribute('aria-label', 'Picture in picture');
    button.append(icon);
    // Halfway down the right edge: in thumb reach, and clear of YouTube's corner controls.
    button.style.cssText = 'position:absolute;top:calc(50% - 16px);right:8px;z-index:2147483647;width:36px;height:32px;'
        + 'display:flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:16px;'
        + 'background:rgba(0,0,0,.45);';
    button.addEventListener('click', event => {
        event.stopPropagation();
        const video = document.querySelector('video');
        if (!video) return;
        video.disablePictureInPicture = false;
        setMode?.call(video, video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
    });
    // Placed inside YouTube's controls, so it shows and fades with them. The player is rebuilt
    // between videos, so it is placed again on the video's own events and on taps.
    const place = () => {
        const controls = location.pathname === '/watch' && document.querySelector('#player-control-overlay .player-controls-content');
        if (controls && !controls.contains(button)) controls.appendChild(button);
        else if (!controls) button.remove();
    };
    for (const name of ['loadedmetadata', 'playing', 'timeupdate', 'touchend'])
        window.addEventListener(name, place, true);
})();
