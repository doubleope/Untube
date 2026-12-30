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
    // sometimes after, so both are covered.
    let playing = false;
    let pausedAt = 0;
    document.addEventListener('playing', () => { playing = true; }, true);
    document.addEventListener('pause', () => { playing = false; pausedAt = Date.now(); }, true);
    let wasPlaying = false;
    window.tubeRemember = () => {
        wasPlaying = playing || Date.now() - pausedAt < 1000;
    };
    window.tubeResume = () => {
        const video = document.querySelector('video');
        if (wasPlaying && video?.paused) video.play();
    };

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
