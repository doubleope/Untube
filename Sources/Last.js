// The video last being watched, on Home: the first one in the You page's history, wherever it was
// watched, linking to where it stopped as its card there does. It is saved in the site's own storage,
// which every page of the app shares, so that Home has it to show before the history has been read.
(() => {
    const key = 'tubeLast';
    const read = () => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
    const watched = event => {
        const player = event.target.closest?.('#movie_player');
        const data = player?.getVideoData?.();
        // An advert plays in the same player.
        if (location.pathname !== '/watch' || !data?.title || player.classList.contains('ad-showing')
            || data.video_id !== new URLSearchParams(location.search).get('v')) return null;
        return { id: data.video_id, title: data.title, author: data.author };
    };
    window.addEventListener('playing', event => {
        const video = watched(event);
        // Resumed, it is already saved with how far it got.
        if (video && video.id !== read()?.id) localStorage.setItem(key, JSON.stringify(video));
    }, true);
    window.addEventListener('ended', event => {
        if (watched(event)?.id === read()?.id) localStorage.removeItem(key);
    }, true);
    const seconds = time => time.split(':').reduce((total, part) => total * 60 + Number(part), 0);
    // `undefined` without a history to go by, as when signed out, and `null` once it was watched to its end.
    const newest = page => {
        const source = page.match(/ytInitialData\s*=\s*'((?:[^'\\]|\\.)*)'/s)?.[1];
        if (!source) return undefined;
        const data = JSON.parse(source.replace(/\\(?:x([0-9a-f]{2})|(.))/gis,
            (_, code, character) => code ? String.fromCharCode(parseInt(code, 16)) : character));
        const shelf = data.contents?.singleColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
            ?.sectionListRenderer?.contents?.flatMap(section => section.itemSectionRenderer?.contents || [])
            .map(item => item.horizontalShelfViewModel)
            .find(shelf => shelf && JSON.stringify(shelf.header || '').includes('"/feed/history"'));
        // Shorts are in the same row.
        const video = shelf?.items?.map(item => item.lockupViewModel)
            .find(item => item?.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO');
        let href = video?.rendererContext?.commandContext?.onTap?.innertubeCommand
            ?.commandMetadata?.webCommandMetadata?.url;
        if (!href) return undefined;
        const picture = JSON.stringify(video.contentImage);
        const percent = Number(picture.match(/"startPercent":(\d+)/)?.[1] || 0);
        if (percent >= 95) return null;
        const length = picture.match(/"text":"(\d+(?::\d+)+)"/)?.[1];
        // Some cards have a bar but no position in their link. The bar is never drawn shorter than 10%,
        // so that much says nothing.
        if (!/[?&]t=/.test(href) && percent > 10 && length) {
            href += `&t=${Math.floor(seconds(length) * percent / 100)}s`;
        }
        const details = video.metadata?.lockupMetadataViewModel;
        return {
            id: video.contentId, href, percent, title: details?.title?.content || '',
            author: details?.metadata?.contentMetadataViewModel?.metadataRows?.[0]?.metadataParts?.[0]?.text?.content || '',
        };
    };
    let reading = false;
    window.tubeReadLast = async () => {
        if (reading || location.pathname !== '/') return;
        reading = true;
        try {
            const before = localStorage.getItem(key);
            const video = newest(await (await fetch('/feed/library')).text());
            // A video started in the meantime is newer than what was read.
            if (video === undefined || localStorage.getItem(key) !== before) return;
            if (video) localStorage.setItem(key, JSON.stringify(video));
            else localStorage.removeItem(key);
            render();
        } catch {
            // Offline, or the site has changed: the saved one stays.
        } finally {
            reading = false;
        }
    };
    // It belongs to whoever was signed in.
    if (location.pathname === '/logout') localStorage.removeItem(key);

    const element = (name, parent, className) => {
        const made = document.createElement(name);
        made.className = className;
        parent?.append(made);
        return made;
    };
    const card = element('a', null, 'tube-last');
    const picture = element('div', card, 'tube-last-picture');
    const image = element('img', picture, '');
    image.alt = '';
    const bar = element('div', picture, 'tube-last-bar');
    const watchedPart = element('div', bar, '');
    const text = element('div', card, 'tube-last-text');
    element('div', text, 'tube-last-label').textContent = 'Continue watching';
    const title = element('div', text, 'tube-last-title');
    const author = element('div', text, 'tube-last-author');
    const render = () => {
        const video = read();
        card.hidden = !video;
        if (!video) return;
        card.href = video.href || '/watch?v=' + video.id;
        const source = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
        if (image.src !== source) image.src = source;
        bar.hidden = !video.percent;
        watchedPart.style.width = `${video.percent || 0}%`;
        title.textContent = video.title;
        author.textContent = video.author;
    };
    window.addEventListener('storage', event => { if (event.key === key || event.key === null) render(); });
    window.tubeLast = () => {
        render();
        return card;
    };
})();
