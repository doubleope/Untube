// Rows of this app's own in the settings of a video, for things YouTube's player can do but has no
// button for.
(() => {
    const player = () => document.getElementById('movie_player');
    const video = () => player()?.querySelector('video');
    const isAd = () => !!player()?.classList.contains('ad-showing');
    const videoId = () => player()?.getVideoData?.().video_id;
    const clock = seconds => {
        const [h, m, s] = [seconds / 3600, seconds / 60 % 60, seconds % 60].map(Math.floor);
        return (h ? `${h}:${String(m).padStart(2, '0')}` : m) + ':' + String(s).padStart(2, '0');
    };
    // The elements are built one by one because the site's content policy refuses HTML strings.
    const make = (tag, className, text, action) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        if (action) element.addEventListener('click', action);
        return element;
    };
    const icon = path => {
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        shape.setAttribute('viewBox', '0 0 24 24');
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        line.setAttribute('d', path);
        shape.append(line);
        return shape;
    };

    const style = make('style');
    style.textContent = `
        .tube-extra { display: flex; align-items: center; box-sizing: border-box; width: 100%; height: 48px;
            padding: 0 22px; border: 0; background: none; color: #f1f1f1; font: 16px Roboto, sans-serif; text-align: left; }
        .tube-extra svg { width: 24px; height: 24px; flex: none; margin-right: 18px; fill: none; stroke: currentColor;
            stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
        .tube-extra span { flex: 1; }
        .tube-extra b { font-weight: 400; font-size: 14px; color: #aaa; }
        player-settings-menu[data-tube-choosing] > :not(.tube-choices) { display: none !important; }
        /* On the video, clear of the page's own controls. */
        .tube-pill { position: absolute; z-index: 60; display: flex; align-items: center; height: 32px;
            border-radius: 16px; background: rgba(0, 0, 0, 0.6); color: #fff; font: 500 13px Roboto, sans-serif; }
        .tube-pill[hidden], html[data-tube-mini] .tube-pill,
        #player-container-id:has(.ad-showing) .tube-pill { display: none; }
        .tube-pill button { height: 32px; min-width: 36px; padding: 0 12px; border: 0; background: none;
            color: inherit; font: inherit; }
        .tube-pill svg { display: block; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.4;
            stroke-linecap: round; stroke-linejoin: round; }
        .tube-repeat { left: 8px; top: 8px; }
        /* Once both ends are set, it comes and goes with the controls. */
        .tube-repeat { transition: opacity 0.2s; }
        #player-container-id:not(:has(#player-control-overlay.fadein)) .tube-repeat[data-tube-set] {
            opacity: 0; pointer-events: none; }
        [data-tube-fullscreen] .tube-repeat { left: 48px; top: 60px; }
        .tube-frames { left: 50%; top: calc(50% + 30px); transform: translateX(-50%); }
        [data-tube-fullscreen] .tube-frames { top: calc(50% + 48px); }
    `;
    const place = pill => {
        if (!style.isConnected) document.documentElement.append(style);
        const host = document.getElementById('player-container-id');
        if (host && pill.parentElement !== host) host.append(pill);
    };
    const close = () => document.querySelector('bottom-sheet-container ytw-scrim button')?.click();

    // Repeating a part: the start and the end are set while watching.
    const part = { id: null, start: null, end: null };
    const repeat = make('div', 'tube-pill tube-repeat');
    const stop = () => {
        Object.assign(part, { id: null, start: null, end: null });
        repeat.remove();
    };
    const draw = () => {
        const buttons = [];
        if (part.start === null) buttons.push(make('button', '', 'Set start', () => {
            part.start = video().currentTime;
            draw();
        }));
        else if (part.end === null) buttons.push(make('button', '', `${clock(part.start)} – Set end`, () => {
            // Short of the very end, which would bring on the next video.
            const end = Math.min(video().currentTime, video().duration - 0.5);
            if (end < part.start + 0.5) return;
            part.end = end;
            player().seekTo(part.start, true);
            draw();
        }));
        else buttons.push(make('button', '', `${clock(part.start)} – ${clock(part.end)}`, () => {
            player().seekTo(part.start, true);
        }));
        const cross = make('button', '', '', stop);
        cross.setAttribute('aria-label', 'Stop repeating');
        cross.append(icon('M6 6l12 12M18 6L6 18'));
        repeat.toggleAttribute('data-tube-set', part.end !== null);
        repeat.replaceChildren(...buttons, cross);
        place(repeat);
    };
    const keepToPart = () => {
        if (!part.id || isAd() || !video()) return;
        if (videoId() !== part.id) return stop();
        if (part.end !== null && video().currentTime >= part.end) player().seekTo(part.start, true);
    };
    // The video reports its time only four times a second, too coarse for the end of a short part.
    setInterval(keepToPart, 50);
    window.addEventListener('timeupdate', keepToPart, true);

    // Frame by frame, with two arrows while the video is paused.
    let isStepping = false;
    // How many frames a second, from the times of the first ones shown each time the video plays.
    let rate = 30;
    window.addEventListener('playing', event => {
        if (event.target !== video() || isAd()) return;
        const playing = event.target;
        let before = null;
        let least = Infinity;
        let left = 15;
        const sample = (now, { mediaTime }) => {
            if (before !== null && mediaTime > before) least = Math.min(least, mediaTime - before);
            before = mediaTime;
            left -= 1;
            if (left) playing.requestVideoFrameCallback(sample);
            else if (least < 1) rate = 1 / least;
        };
        playing.requestVideoFrameCallback(sample);
    }, true);
    const step = by => {
        // The middle of a frame, as a time on the edge can show the one before.
        const frame = Math.floor(video().currentTime * rate + 0.01) + by;
        video().currentTime = Math.max(0, Math.min(video().duration - 0.05, (frame + 0.5) / rate));
    };
    const frames = make('div', 'tube-pill tube-frames');
    for (const [by, label, path] of [[-1, 'Previous frame', 'M15 5l-7 7 7 7'], [1, 'Next frame', 'M9 5l7 7-7 7']]) {
        const arrow = make('button', '', '', () => step(by));
        arrow.setAttribute('aria-label', label);
        arrow.append(icon(path));
        frames.append(arrow);
    }
    frames.insertBefore(make('span', '', 'Frame'), frames.lastChild);
    const showFrames = () => {
        frames.hidden = !isStepping || !video()?.paused || isAd();
        if (isStepping) place(frames);
    };
    for (const name of ['pause', 'play', 'playing', 'loadeddata']) window.addEventListener(name, showFrames, true);

    // The sleep timer is kept in the site's storage, as the next video can be on a page of its own.
    const key = 'tubeSleep';
    const asleep = () => localStorage.getItem(key);
    const sleepText = () => !asleep() ? 'Off' : asleep() === 'end' ? 'End of video'
        : `${Math.max(1, Math.ceil((asleep() - Date.now()) / 60000))} min`;
    window.addEventListener('timeupdate', event => {
        const at = asleep();
        if (!at || event.target !== video() || isAd() || event.target.paused) return;
        const { currentTime, duration, playbackRate } = event.target;
        // Before the very end, which would bring on the next video.
        if (at === 'end' ? duration - currentTime > 0.5 * playbackRate : Date.now() < at) return;
        localStorage.removeItem(key);
        event.target.pause();
    }, true);
    window.addEventListener('play', () => {
        // Ran out long ago with nothing playing, so it is not meant for this video.
        if (Number(asleep()) && Date.now() - asleep() > 60000) localStorage.removeItem(key);
    }, true);
    const choices = {
        Off: null, '10 minutes': 10, '15 minutes': 15, '20 minutes': 20, '30 minutes': 30,
        '45 minutes': 45, '60 minutes': 60, 'End of video': 'end',
    };

    const row = (label, path, value, action) => {
        const element = make('button', 'tube-extra', '', event => {
            // The site closes the menu on a tap that reaches it.
            event.stopPropagation();
            action();
        });
        element.setAttribute('role', 'menuitem');
        if (path) element.append(icon(path));
        element.append(make('span', '', label));
        if (value) element.append(make('b', '', value));
        return element;
    };
    const grow = (menu, by) => {
        // The sheet is sized for the rows it came with.
        const content = menu.closest('.ytSpecBottomSheetLayoutContentWrapper');
        const height = parseFloat(content?.style.maxHeight);
        if (height) content.style.maxHeight = `${Math.min(height + by * 48, innerHeight * 0.85)}px`;
        if (content) content.style.overflowY = 'auto';
    };
    const chooseSleep = menu => {
        const list = make('div', 'tube-choices');
        const now = sleepText();
        for (const [label, minutes] of Object.entries(choices)) {
            const isNow = label === now || (label === 'Off' && now === 'Off');
            list.append(row(label, isNow ? 'M5 12l5 5L19 7' : 'M0 0', '', () => {
                if (minutes === null) localStorage.removeItem(key);
                else localStorage.setItem(key, minutes === 'end' ? 'end' : Date.now() + minutes * 60000);
                window.tubeToast(minutes === null ? 'Sleep timer off'
                    : minutes === 'end' ? 'Stopping at the end of this video' : `Stopping in ${label}`);
                close();
            }));
        }
        menu.dataset.tubeChoosing = '';
        menu.append(list);
    };
    const offer = () => {
        const menu = document.querySelector('bottom-sheet-container player-settings-menu');
        if (!menu || menu.querySelector('.tube-extra') || !menu.children.length) return;
        if (!style.isConnected) document.documentElement.append(style);
        const rows = [
            row('Repeat a part', 'M4 7h13l-3-3M20 17H7l3 3M12 10v4', part.id ? 'On' : 'Off', () => {
                if (part.id) stop();
                else {
                    part.id = videoId();
                    draw();
                }
                close();
            }),
            row('Frame by frame', 'M4 5h16v14H4zM9 5v14M15 5v14', isStepping ? 'On' : 'Off', () => {
                isStepping = !isStepping;
                if (isStepping) video()?.pause();
                showFrames();
                close();
            }),
            row('Sleep timer', 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z', sleepText(), () => chooseSleep(menu)),
            row('Copy link at this time', 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1',
                clock(video()?.currentTime || 0), () => {
                    const link = `https://youtu.be/${videoId()}?t=${Math.floor(video().currentTime)}`;
                    window.webkit.messageHandlers.fullscreen.postMessage({ copy: link });
                    window.tubeToast('Link copied');
                    close();
                }),
        ];
        menu.append(...rows);
        grow(menu, rows.length);
    };
    new MutationObserver(offer).observe(document, { childList: true, subtree: true });
})();
