// The video last being watched, on Home. Only which one it is gets saved, in the site's own storage,
// which every page of the app shares. YouTube itself resumes it where it stopped.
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
        if (video) localStorage.setItem(key, JSON.stringify(video));
    }, true);
    window.addEventListener('ended', event => {
        if (watched(event)?.id === read()?.id) localStorage.removeItem(key);
    }, true);
    // It belongs to whoever was signed in.
    if (location.pathname === '/logout') localStorage.removeItem(key);

    const element = (name, parent, className) => {
        const made = document.createElement(name);
        made.className = className;
        parent?.append(made);
        return made;
    };
    const card = element('a', null, 'tube-last');
    const image = element('img', card, '');
    image.alt = '';
    const text = element('div', card, 'tube-last-text');
    element('div', text, 'tube-last-label').textContent = 'Continue watching';
    const title = element('div', text, 'tube-last-title');
    const author = element('div', text, 'tube-last-author');
    const render = () => {
        const video = read();
        card.hidden = !video;
        if (!video) return;
        card.href = '/watch?v=' + video.id;
        const source = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
        if (image.src !== source) image.src = source;
        title.textContent = video.title;
        author.textContent = video.author;
    };
    window.addEventListener('storage', event => { if (event.key === key || event.key === null) render(); });
    window.tubeLast = () => {
        render();
        return card;
    };
})();
