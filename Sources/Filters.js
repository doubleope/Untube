// The search filters of the YouTube app, where the mobile site only offers two, and a pair of dates to
// search between. The site's address takes them all: the filters as a code, the dates as search words.
(() => {
    // The numbers are those of YouTube's own code: which field each choice sets, and to what.
    const groups = [
        ['Type', 2, { Videos: 1, Channels: 2, Playlists: 3, Movies: 4 }],
        ['Length', 3, { 'Under 3 minutes': 4, '3 to 20 minutes': 5, 'Over 20 minutes': 2 }],
        ['Upload date', 1, { Today: 2, 'This week': 3, 'This month': 4, 'This year': 5 }],
    ];
    const features = {
        Live: 8, '4K': 14, HD: 4, Subtitles: 5, 'Creative Commons': 6, '360°': 15, VR180: 26, '3D': 7, HDR: 25,
        Location: 23, Purchased: 9,
    };
    const popular = 3;
    // Field numbers above 15 take a second byte.
    const field = (number, value) => number < 16 ? [number << 3, value] : [(number << 3) & 127 | 128, number >> 4, value];
    const encode = ({ set, sort }) => {
        const inner = [...set].sort(([a], [b]) => a - b).flatMap(([number, value]) => field(number, value));
        const bytes = [...sort ? [8, sort] : [], ...inner.length ? [18, inner.length, ...inner] : []];
        return bytes.length ? btoa(String.fromCharCode(...bytes)) : '';
    };
    const decode = code => {
        const chosen = { set: new Map(), sort: 0 };
        let bytes = [];
        try { bytes = [...atob(decodeURIComponent(code || ''))].map(letter => letter.charCodeAt(0)); } catch { /* Not one of these. */ }
        for (let at = 0; at < bytes.length;) {
            let tag = bytes[at++];
            if (tag > 127) tag = tag & 127 | bytes[at++] << 7;
            const value = bytes[at++];
            // The filters sit inside one field, right after its length.
            if (tag === 18) continue;
            if (tag === 8 && at === 2) chosen.sort = value;
            else chosen.set.set(tag >> 3, value);
        }
        return chosen;
    };
    const day = (text, by) => {
        const date = new Date(`${text}T12:00:00Z`);
        date.setUTCDate(date.getUTCDate() + by);
        return date.toISOString().slice(0, 10);
    };
    const date = '(\\d{4}-\\d{2}-\\d{2})';
    const read = () => {
        const address = new URLSearchParams(location.search);
        const query = address.get('search_query') || address.get('q') || '';
        const from = query.match(new RegExp(`\\bafter:${date}`))?.[1] || '';
        const before = query.match(new RegExp(`\\bbefore:${date}`))?.[1];
        return {
            ...decode(address.get('sp')), from, to: before ? day(before, -1) : '',
            words: query.replace(new RegExp(`\\s*\\b(after|before):${date}`, 'g'), '').trim(),
        };
    };
    const open = chosen => {
        const words = [chosen.words, chosen.from && `after:${chosen.from}`, chosen.to && `before:${day(chosen.to, 1)}`];
        const query = words.filter(Boolean).join(' ');
        const code = encode(chosen);
        const href = `/results?search_query=${encodeURIComponent(query)}${code ? `&sp=${encodeURIComponent(code)}` : ''}`;
        const endpoint = {
            commandMetadata: { webCommandMetadata: { url: href, webPageType: 'WEB_PAGE_TYPE_SEARCH', rootVe: 4724 } },
            searchEndpoint: { query, ...code && { params: encodeURIComponent(code) } },
        };
        window.dispatchEvent(new CustomEvent('navigate', { detail: { href, params: {}, endpoint } }));
    };

    // The elements are built one by one because the site's content policy refuses HTML strings.
    const make = (tag, className, text, action) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        if (action) element.addEventListener('click', action);
        return element;
    };
    const style = make('style');
    style.textContent = `
        .tube-filters { position: fixed; inset: 0; z-index: 1000; display: flex; flex-direction: column;
            background: #0f0f0f; color: #f1f1f1; font-family: Roboto, sans-serif; }
        .tube-filters header { display: flex; align-items: center; flex: none; height: 48px; padding: 0 12px 0 4px;
            font-size: 18px; font-weight: 700; }
        .tube-filters header span { flex: 1; }
        .tube-filters header button { height: 36px; padding: 0 14px; border: 0; border-radius: 18px; background: none;
            color: #f1f1f1; font: 500 14px Roboto, sans-serif; }
        .tube-filters header button:last-child { background: #f1f1f1; color: #0f0f0f; }
        /* The bar with the tabs lies over the end. */
        .tube-filters main { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 0 16px 120px; }
        .tube-filters h3 { margin: 20px 0 10px; font-size: 14px; font-weight: 500; color: #aaa; }
        .tube-filters main div { display: flex; flex-wrap: wrap; gap: 8px; }
        .tube-filters main button { height: 36px; padding: 0 14px; border: 0; border-radius: 8px; background: #272727;
            color: #f1f1f1; font: 14px Roboto, sans-serif; }
        .tube-filters main button[aria-pressed="true"] { background: #f1f1f1; color: #0f0f0f; }
        .tube-filters label { flex: 1; font-size: 12px; color: #aaa; }
        .tube-filters input { display: block; box-sizing: border-box; width: 100%; height: 40px; margin-top: 6px;
            padding: 0 12px; border: 0; border-radius: 8px; background: #272727; color: #f1f1f1; color-scheme: dark;
            font: 16px Roboto, sans-serif; -webkit-appearance: none; }
        html[data-tube-filtered] .search-filter-icon :is(svg, svg *) { fill: rgb(var(--tube-light)) !important; }
    `;
    let panel = null;
    const close = () => {
        panel?.remove();
        panel = null;
    };
    const show = () => {
        close();
        let chosen = read();
        const updates = [];
        const update = () => updates.forEach(each => each());
        const list = make('main');
        const section = title => {
            const row = make('div');
            list.append(make('h3', '', title), row);
            return row;
        };
        const choice = (row, label, isOn, toggle) => {
            const button = make('button', '', label, () => { toggle(); update(); });
            updates.push(() => button.setAttribute('aria-pressed', String(isOn())));
            row.append(button);
        };
        const set = (number, value) => chosen.set.get(number) === value ? chosen.set.delete(number) : chosen.set.set(number, value);
        for (const [title, number, values] of groups) {
            const row = section(title);
            for (const [label, value] of Object.entries(values)) choice(row, label, () => chosen.set.get(number) === value, () => {
                set(number, value);
                // Two ways to say when, of which the last one counts.
                if (number === 1) chosen.from = chosen.to = '';
            });
        }
        const dates = section('Between two dates');
        for (const [label, name] of [['From', 'from'], ['To', 'to']]) {
            const holder = make('label', '', label);
            const input = make('input');
            input.type = 'date';
            input.min = '2005-04-23';
            input.addEventListener('change', () => {
                chosen[name] = input.value;
                if (input.value) chosen.set.delete(1);
                update();
            });
            updates.push(() => { if (input.value !== chosen[name]) input.value = chosen[name]; });
            holder.append(input);
            dates.append(holder);
        }
        const order = section('Show first');
        choice(order, 'Most relevant', () => !chosen.sort, () => { chosen.sort = 0; });
        choice(order, 'Most popular', () => chosen.sort === popular, () => { chosen.sort = popular; });
        const row = section('Features');
        for (const [label, number] of Object.entries(features)) choice(row, label, () => chosen.set.has(number), () => set(number, 1));

        const head = make('header');
        const cross = make('button', '', '✕', close);
        cross.setAttribute('aria-label', 'Close filters');
        head.append(cross, make('span', '', 'Search filters'), make('button', '', 'Clear', () => {
            chosen = { ...chosen, set: new Map(), sort: 0, from: '', to: '' };
            update();
        }), make('button', '', 'Apply', () => {
            close();
            open(chosen);
        }));
        panel = make('div', 'tube-filters');
        panel.append(head, list);
        update();
        document.body.append(panel);
        panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }],
            { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    };
    window.addEventListener('click', event => {
        if (!event.target.closest?.('.search-filter-icon')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        show();
    }, true);
    const mark = () => {
        if (!style.isConnected) document.documentElement.append(style);
        const { set, sort, from, to } = read();
        document.documentElement.toggleAttribute('data-tube-filtered',
            location.pathname === '/results' && !!(set.size || sort || from || to));
    };
    window.addEventListener('popstate', close);
    for (const name of ['state-navigateend', 'popstate', 'DOMContentLoaded']) window.addEventListener(name, mark);
})();
