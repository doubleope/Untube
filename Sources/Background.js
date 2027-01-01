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
    // Locking pauses it before the app can ask, sometimes before the pause event has arrived and
    // sometimes after, so both are covered. A pause that went through the page was asked for, and
    // is left alone.
    let playing = false;
    let asked = false;
    let interruptedAt = 0;
    let wasPlaying = false;
    const pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
        const running = !this.paused;
        pause.call(this);
        if (!running || !this.paused) return;
        asked = true;
        playing = wasPlaying = false;
    };
    document.addEventListener('playing', () => { playing = true; asked = false; }, true);
    document.addEventListener('pause', () => {
        if (!asked) interruptedAt = Date.now();
        playing = asked = false;
    }, true);
    window.tubeRemember = () => {
        wasPlaying = playing || Date.now() - interruptedAt < 1000;
    };
    window.tubeResume = () => {
        const video = document.querySelector('video');
        if (wasPlaying && video?.paused) video.play();
    };

    // The miniplayer's button shows what the video is doing, whoever started or stopped it, its line
    // how far the video is, and its shape is the picture's own. A live video has no length.
    window.tubePlayback = () => {
        const video = document.querySelector('video');
        if (!video) return;
        window.webkit.messageHandlers.fullscreen?.postMessage({
            paused: video.paused,
            ratio: video.videoHeight ? video.videoWidth / video.videoHeight : 0,
            played: Number.isFinite(video.duration) && video.duration ? video.currentTime / video.duration : 0,
        });
    };
    for (const name of ['play', 'pause']) document.addEventListener(name, () => window.tubePlayback(), true);
    for (const name of ['timeupdate', 'resize']) document.addEventListener(name, event => {
        if (event.target.tagName === 'VIDEO' && document.documentElement.hasAttribute('data-tube-mini'))
            window.tubePlayback();
    }, true);

    // Coming back to the app brings the floating video back too, as the YouTube app does.
    window.tubeReturn = () => {
        const video = document.querySelector('video');
        if (video?.webkitPresentationMode === 'picture-in-picture') setMode?.call(video, 'inline');
    };

    // Picture-in-picture only starts while the app is on screen: leaving it is too late.
    window.tubePictureInPicture = () => {
        const video = document.querySelector('video');
        if (!video) return;
        video.disablePictureInPicture = false;
        const floating = video.webkitPresentationMode === 'picture-in-picture';
        setMode?.call(video, floating ? 'inline' : 'picture-in-picture');
        // Floating the video is for using other apps, so the app is left too, once the video
        // has had time to float. If it did not, the app stays open.
        if (!floating) setTimeout(() => {
            if (video.webkitPresentationMode === 'picture-in-picture')
                window.webkit.messageHandlers.fullscreen.postMessage('home');
        }, 700);
    };
})();
