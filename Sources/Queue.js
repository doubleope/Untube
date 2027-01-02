// A queue of videos, which the mobile site does not have. As in the YouTube app, a video stays in it
// after playing. It is kept in the site's own storage, so it outlives the app and every page of the
// app sees the same one.
(() => {
    const read = () => { try { return JSON.parse(localStorage.getItem('tubeQueue')) || []; } catch { return []; } };
    const write = queue => { localStorage.setItem('tubeQueue', JSON.stringify(queue)); render(); };
    const watching = () => location.pathname === '/watch' && new URLSearchParams(location.search).get('v');
    const inPlaylist = () => new URLSearchParams(location.search).has('list');
    // Where the queue has got to: the video on screen, or the last queued one watched before it.
    const position = queue => {
        const here = queue.findIndex(video => video.id === watching());
        return here >= 0 ? here : queue.findIndex(video => video.id === localStorage.getItem('tubeAt'));
    };
    const following = () => { const queue = read(); return queue[position(queue) + 1]; };
    const preceding = () => {
        const queue = read();
        const here = queue.findIndex(video => video.id === watching());
        return here > 0 ? queue[here - 1] : undefined;
    };
    const remove = id => {
        const queue = read();
        const index = queue.findIndex(video => video.id === id);
        // The queue carries on from the video before the one taken out.
        if (localStorage.getItem('tubeAt') === id) localStorage.setItem('tubeAt', queue[index - 1]?.id || '');
        queue.splice(index, 1);
        write(queue);
    };
    const add = (video, next) => {
        const queue = read().filter(other => other.id !== video.id || other.id === watching());
        // The video being watched leads the way to the one added.
        const current = watching();
        const data = document.getElementById('movie_player')?.getVideoData?.();
        if (current && data && !queue.some(other => other.id === current)) {
            queue.splice(position(queue) + 1, 0, { id: current, title: data.title, author: data.author });
            localStorage.setItem('tubeAt', current);
        }
        if (!queue.some(other => other.id === video.id))
            queue.splice(next ? position(queue) + 1 : queue.length, 0, video);
        write(queue);
    };

    const open = video => {
        localStorage.setItem('tubeAt', video.id);
        const player = () => document.getElementById('movie_player');
        window.tubeGo('/watch?v=' + video.id,
            () => document.querySelector('ytm-watch') && player()?.getVideoData?.().video_id === video.id,
            window.tubeUnmute);
    };
    // The site starts a video muted when nothing was tapped on its page.
    let unmuting = null;
    window.tubeUnmute = () => {
        clearInterval(unmuting);
        const start = performance.now();
        let settled = 0;
        unmuting = setInterval(() => {
            const player = document.getElementById('movie_player');
            // Not a preview still playing in the list, whose sound the video would not take over.
            const playing = player?.getPlayerState?.() === 1 && player.getVideoData().video_id === watching();
            if (playing && player.isMuted()) {
                player.unMute();
                settled = 0;
            } else if (playing) {
                settled += 1;
            }
            if (settled > 5 || performance.now() - start > 30000) clearInterval(unmuting);
        }, 100);
    };
    window.addEventListener('popstate', () => {
        const player = document.getElementById('movie_player');
        if (watching() && player?.getPlayerState?.() > 0 && !player.isMuted()) window.tubeUnmute();
    }, true);
    // Left for the video's own page when this one is only passing by on the way to it.
    if (watching() && sessionStorage.getItem('tubeSound')) {
        sessionStorage.removeItem('tubeSound');
        window.tubeUnmute();
    }

    window.addEventListener('ended', event => {
        const player = event.target.closest?.('#movie_player');
        const next = following();
        if (!next || !player || player.classList.contains('ad-showing')) return;
        event.stopImmediatePropagation();
        open(next);
    }, true);

    // Previous and next share their classes, and next comes last.
    const skips = () => [...document.querySelectorAll(
        '.player-controls-middle-core-buttons .player-middle-controls-prev-next-button')];
    // The player's own buttons would go to the site's picks.
    window.addEventListener('click', event => {
        const pressed = event.target.closest?.('.player-middle-controls-prev-next-button');
        const buttons = skips();
        if (!pressed || !buttons.includes(pressed)) return;
        const forward = pressed === buttons[buttons.length - 1];
        const video = forward ? following() : preceding();
        // A playlist has its own way on once the queue has nothing.
        if (!video && (!forward || inPlaylist())) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (video) open(video);
    }, true);
    const able = (element, on) => {
        if (element.getAttribute('aria-disabled') !== String(!on)) element.setAttribute('aria-disabled', String(!on));
        element.classList.toggle('icon-disable', !on);
    };
    // The player redraws its buttons as it likes, so they are set again and again.
    setInterval(() => {
        const [back, forward] = skips();
        if (!forward) return;
        able(forward, !!following() || inPlaylist());
        if (preceding()) {
            back.dataset.tubeAble = 'true';
            able(back, true);
        } else if (back.dataset.tubeAble) {
            delete back.dataset.tubeAble;
            able(back, false);
        }
    }, 300);

    // The elements are built one by one because the site's content policy refuses HTML strings.
    const make = (tag, className, text) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    };
    const button = (className, text, action) => {
        const element = make('button', className, text);
        element.addEventListener('click', action);
        return element;
    };

    const style = make('style');
    style.textContent = `
        .tube-next, .tube-list { position: fixed; left: 0; right: 0; z-index: 4; color: #f1f1f1;
            font-family: Roboto, sans-serif; }
        .tube-next { left: 8px; right: 8px; bottom: 48px; height: 56px; display: flex; flex-direction: column;
            justify-content: center; padding: 0 16px; border: 0; border-radius: 12px; background: rgb(var(--tube-dark));
            text-align: left; font-size: 13px; }
        .tube-next span, .tube-row span { display: block; white-space: nowrap; overflow: hidden;
            text-overflow: ellipsis; max-width: 100%; }
        .tube-next span + span, .tube-row span + span { color: #aaa; font-size: 12px; }
        .tube-list { bottom: 0; display: flex; flex-direction: column; background: #0f0f0f;
            border-radius: 12px 12px 0 0; z-index: 5; }
        .tube-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 8px 16px;
            border-bottom: 1px solid #333; font-size: 18px; font-weight: 700; }
        .tube-head button, .tube-row > button:not(:first-child) { width: 44px; height: 44px; flex: none; border: 0;
            background: none; color: inherit; font-size: 20px; }
        .tube-head .tube-clear { width: auto; margin-left: auto; padding: 0 12px; font-size: 14px; color: #aaa; }
        .tube-rows { overflow-y: auto; overscroll-behavior: contain; padding-bottom: 32px; }
        .tube-row { display: flex; align-items: center; padding: 6px 4px 6px 12px; background: #0f0f0f; }
        .tube-row.tube-now { background: #272727; }
        .tube-row.tube-dragged { position: relative; z-index: 1; box-shadow: 0 2px 12px #000; }
        .tube-row > .tube-handle { touch-action: none; }
        .tube-row > button:first-child { flex: 1; min-width: 0; display: flex; gap: 12px; align-items: center;
            border: 0; background: none; color: inherit; text-align: left; font-size: 14px; padding: 0; }
        .tube-row img { width: 112px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px; flex: none; }
        .tube-row div { min-width: 0; }
        .tube-toast { position: fixed; left: 8px; right: 8px; bottom: 112px; z-index: 6; padding: 14px 16px;
            border-radius: 8px; background: #f1f1f1; color: #0f0f0f; font: 14px Roboto, sans-serif; }
        .tube-choice { display: flex !important; align-items: center; min-height: 46px; }
        .tube-plain { padding: 0 22px; font: 16px Roboto, sans-serif; color: #f1f1f1; }
        .tube-plain .tube-icon { margin-right: 18px; }
        .tube-grip { width: 24px; height: 24px; fill: #aaa; }
        .tube-icon { width: 24px; height: 24px; flex: none; margin-right: 12px; fill: currentColor; }
        /* The queue comes before the playlist, so its bar takes the other's place. */
        html.tube-queued ytm-playlist-panel-entry-point,
        html.tube-queued .playlist-entrypoint-background-protection { display: none !important; }
        html:not([data-tube-path="/watch"]) :is(.tube-next, .tube-list) { display: none; }
        /* The comments and the description have things of their own down there. */
        html:has(panel-container > ytm-engagement-panel) .tube-next { display: none; }
        @media (orientation: landscape) { .tube-next, .tube-list { display: none; } }
    `;

    let bar = null;
    let list = null;
    const close = () => {
        const closing = list;
        list = null;
        closing?.animate({ transform: 'translateY(100%)' }, { duration: 200, easing: 'ease-in', fill: 'forwards' })
            .finished.then(() => closing.remove());
    };

    const icon = (path, className) => {
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        shape.setAttribute('viewBox', '0 0 24 24');
        shape.setAttribute('class', className);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        line.setAttribute('d', path);
        shape.append(line);
        return shape;
    };

    // The row follows the finger on its handle and the others make room, as in the YouTube app.
    const draggable = (handle, element, index) => {
        let drag = null;
        handle.addEventListener('touchstart', event => {
            event.preventDefault();
            const rows = element.parentElement;
            drag = { y: event.touches[0].clientY, scroll: rows.scrollTop, to: index };
            element.classList.add('tube-dragged');
        }, { passive: false });
        handle.addEventListener('touchmove', event => {
            if (!drag) return;
            event.preventDefault();
            const rows = element.parentElement;
            const y = event.touches[0].clientY;
            const box = rows.getBoundingClientRect();
            if (y > box.bottom - 60) rows.scrollTop += 8;
            else if (y < box.top + 40) rows.scrollTop -= 8;
            const moved = y - drag.y + rows.scrollTop - drag.scroll;
            const height = element.offsetHeight;
            drag.to = Math.max(0, Math.min(rows.children.length - 1, index + Math.round(moved / height)));
            [...rows.children].forEach((other, i) => {
                const shift = i > index && i <= drag.to ? -height : i < index && i >= drag.to ? height : 0;
                other.style.transform = `translateY(${other === element ? moved : shift}px)`;
            });
        }, { passive: false });
        for (const name of ['touchend', 'touchcancel']) handle.addEventListener(name, () => {
            if (!drag) return;
            const queue = read();
            if (name === 'touchend') queue.splice(drag.to, 0, ...queue.splice(index, 1));
            drag = null;
            write(queue);
        });
    };

    const row = (video, index) => {
        const element = make('div', video.id === watching() ? 'tube-row tube-now' : 'tube-row');
        const pick = button('', '', () => { close(); if (video.id !== watching()) open(video); });
        const picture = make('img');
        picture.src = `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`;
        const words = make('div');
        words.append(make('span', '', video.title), make('span', '', video.author));
        pick.append(picture, words);
        const cross = button('', '✕', () => remove(video.id));
        cross.setAttribute('aria-label', 'Remove from queue');
        const handle = make('button', 'tube-handle');
        handle.setAttribute('aria-label', 'Drag to reorder');
        handle.append(icon('M4 8h16v2H4zm0 6h16v2H4z', 'tube-grip'));
        draggable(handle, element, index);
        element.append(pick, cross, handle);
        return element;
    };

    const show = () => {
        list = make('div', 'tube-list');
        // From just under the video to the bottom of the screen.
        const player = document.getElementById('movie_player')?.getBoundingClientRect();
        list.style.top = `${player?.bottom > 0 ? player.bottom : innerHeight / 3}px`;
        const head = make('div', 'tube-head', 'Queue');
        const cross = button('', '✕', close);
        cross.setAttribute('aria-label', 'Close queue');
        const clear = button('tube-clear', 'Clear', () => {
            localStorage.removeItem('tubeAt');
            write([]);
        });
        head.append(clear, cross);
        list.append(head, make('div', 'tube-rows'));
        document.body.append(list);
        list.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }],
            { duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
        render();
    };

    function render() {
        if (!document.body) return;
        if (!style.isConnected) document.documentElement.append(style);
        const queue = read();
        const here = queue.findIndex(video => video.id === watching());
        if (here >= 0) localStorage.setItem('tubeAt', watching());
        const at = position(queue);
        const next = queue[at + 1];
        document.documentElement.classList.toggle('tube-queued', !!next);
        // With nothing left in the queue, a playlist's own bar is the one to show.
        if (!queue.length || (!next && inPlaylist())) {
            bar?.remove();
            bar = null;
            close();
            return;
        }
        if (!bar?.isConnected) {
            bar = button('tube-next', '', show);
            document.body.append(bar);
        }
        const title = make('span');
        if (next) title.append(make('b', '', 'Next: '), next.title);
        else title.append(make('b', '', 'End of queue'));
        const count = at >= 0 ? `${at + 1}/${queue.length}` : queue.length;
        bar.replaceChildren(title, make('span', '', `Queue • ${count}`));
        list?.querySelector('.tube-rows').replaceChildren(...queue.map(row));
    }

    const toast = text => {
        document.querySelector('.tube-toast')?.remove();
        const element = make('div', 'tube-toast', text);
        document.body.append(element);
        setTimeout(() => element.remove(), 2000);
    };

    window.tubeToast = toast;

    // The menu that opens does not say which video it is for, so that is noted from the button.
    let picked = null;
    const videoAt = target => {
        if (target.closest('ytm-slim-video-metadata-section-renderer')) {
            const data = document.getElementById('movie_player')?.getVideoData?.();
            return watching() && data ? { id: watching(), title: data.title, author: data.author } : null;
        }
        for (let card = target; card && card !== document.body; card = card.parentElement) {
            const ids = new Set([...card.querySelectorAll('a[href*="/watch?"]')]
                .map(link => new URL(link.href).searchParams.get('v')));
            if (ids.size > 1) return null;
            const heading = ids.size && card.querySelector('h3, h4');
            if (!heading) continue;
            const byline = card.querySelector('ytm-badge-and-byline-renderer span, .ytContentMetadataViewModelMetadataRow span');
            return { id: [...ids][0], title: heading.innerText.trim(), author: byline?.innerText.trim() || '' };
        }
        return null;
    };
    window.addEventListener('click', event => {
        const menu = event.target.closest?.('button[aria-label="Action menu"], button[aria-label="More actions"]');
        picked = menu ? videoAt(menu) : null;
    }, true);

    const icons = {
        'Play next': 'M3 5h12v2H3zm0 6h9v2H3zm0 6h9v2H3zm12-6 7 4-7 4z',
        'Add to queue': 'M3 5h12v2H3zm0 6h12v2H3zm0 6h8v2H3zm15-6h2v3h3v2h-3v3h-2v-3h-3v-2h3z',
    };
    const offer = () => {
        // The site has two kinds of menu: cards open one, and the row under the video the other.
        const sheet = document.querySelector('bottom-sheet-container :is(.bottom-sheet-media-menu-item, yt-list-view-model)');
        const card = sheet?.matches('.bottom-sheet-media-menu-item');
        const model = card && sheet.querySelector('button.menu-item-button');
        if (!picked || !sheet || (card && !model) || sheet.dataset.tubeQueue) return;
        sheet.dataset.tubeQueue = 'true';
        const video = picked;
        const rows = Object.entries(icons).map(([label, path]) => {
            // The second kind's rows lose their styling when copied, so those are drawn here.
            const choice = card ? model.cloneNode(true) : make('div', 'tube-plain');
            if (card) choice.querySelector('.ytAttributedStringHost').textContent = label;
            // The site's icon element draws itself again when copied, and empty, so it is swapped out.
            const shape = icon(path, 'tube-icon');
            if (card) choice.querySelector('c3-icon')?.replaceWith(shape);
            else choice.append(shape, label);
            choice.classList.add('tube-choice');
            choice.addEventListener('click', () => {
                add(video, label === 'Play next');
                toast(label === 'Play next' ? 'Playing next' : 'Added to queue');
                document.querySelector('bottom-sheet-container ytw-scrim button')?.click();
            });
            return choice;
        });
        (card ? model.closest('.bottom-sheet-media-menu-item > *') : sheet).prepend(...rows);
        // The sheet is sized for the rows it came with.
        const content = sheet.closest('.ytSpecBottomSheetLayoutContentWrapper');
        const height = parseFloat(content?.style.maxHeight);
        if (height) content.style.maxHeight = `${height + rows.length * 48}px`;
    };

    const watch = () => {
        new MutationObserver(offer).observe(document.documentElement, { childList: true, subtree: true });
        render();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
    else watch();
    window.addEventListener('state-navigateend', render);
    window.addEventListener('storage', event => { if (event.key === 'tubeQueue') render(); });
})();
