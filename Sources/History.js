// A field to search the videos watched, as in the YouTube app. The site answers such a search under
// the address the desktop site uses, but has no field for it on phones.
(() => {
    const path = '/feed/history';
    const style = document.createElement('style');
    style.textContent = `
        .tube-history { position: relative; display: flex; align-items: center; height: 44px; margin: 4px 12px 12px;
            border-radius: 22px; background: #272727; }
        html:not([data-tube-path="${path}"]) .tube-history { display: none; }
        .tube-history svg { flex: none; width: 24px; height: 24px; margin-left: 12px; fill: #f1f1f1; pointer-events: none; }
        /* Any smaller and iOS zooms in on it. */
        .tube-history input { flex: 1; min-width: 0; height: 100%; padding: 0 12px; border: 0; outline: none; background: none;
            color: #f1f1f1; font: 400 16px Roboto, sans-serif; -webkit-appearance: none; }
        .tube-history input::placeholder { color: #aaa; }
        .tube-history input::-webkit-search-cancel-button { display: none; }
        .tube-history button { flex: none; width: 44px; height: 44px; padding: 10px; border: 0; background: none; }
        .tube-history button svg { margin: 0; }
        .tube-history input:placeholder-shown + button { display: none; }
    `;
    const icon = d => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        shape.setAttribute('d', d);
        svg.append(shape);
        return svg;
    };
    // Kept from the start, as the site takes it out of the address.
    let asked = location.pathname === path && new URLSearchParams(location.search).get('query') || '';
    const leave = () => history.length > 1 ? history.back() : location.assign(path);
    const build = () => {
        const form = document.createElement('form');
        form.className = 'tube-history';
        const input = Object.assign(document.createElement('input'), {
            type: 'search', placeholder: 'Search watch history', enterKeyHint: 'search', autocomplete: 'off', value: asked,
        });
        const clear = Object.assign(document.createElement('button'), { type: 'button', ariaLabel: 'Clear' });
        clear.append(icon('M6.3 5 5 6.3 10.7 12 5 17.7 6.3 19 12 13.3 17.7 19 19 17.7 13.3 12 19 6.3 17.7 5 12 10.7Z'));
        form.append(icon('M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z'), input, clear);
        form.addEventListener('submit', event => {
            event.preventDefault();
            input.blur();
            const query = input.value.trim();
            if (query === asked) return;
            if (!query) return leave();
            const next = `${path}?query=${encodeURIComponent(query)}`;
            // One search after another is still one step back from the whole history.
            if (asked) location.replace(next);
            else location.assign(next);
        });
        clear.addEventListener('click', () => {
            input.value = '';
            if (asked) leave();
            else input.focus();
        });
        return form;
    };
    setInterval(() => {
        if (location.pathname !== path) {
            asked = '';
            return;
        }
        // Nothing found leaves no list, only a message.
        const list = document.querySelector('ytm-browse ytm-section-list-renderer')
            ?? (asked && document.querySelector('ytm-browse ytm-tab-renderer, ytm-browse .tab-content')?.lastElementChild);
        // Signed out there is no history to search.
        if (!list || list.previousElementSibling?.matches('.tube-history')
            || !(asked || list.querySelector('a[href*="/watch"]'))) return;
        if (!style.isConnected) document.head.append(style);
        document.querySelector('.tube-history')?.remove();
        list.before(build());
    }, 300);
})();
