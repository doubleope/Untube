// YouTube's red in the color chosen for this app. The site's own rules are rewritten where they
// stand, so whatever is red anywhere on it follows, without a list of every place.
(() => {
    // Not part of the looks: errors, and age ratings whose colors are laid down by law.
    const kept = /StatusError|RatingR|RatingS|RatingL|RatingRed/;
    const style = document.createElement('style');
    const colors = document.createElement('style');
    // Variables, so that another choice shows at once on a page already rewritten.
    window.tubeSetTheme = name => {
        const { main, light, dark, burst } = window.tubeThemes[window.tubeTheme = name];
        colors.textContent = `:root { --tube-main: ${main}; --tube-light: ${light}; --tube-dark: ${dark};
            --tube-burst: ${burst}; }`;
    };
    window.tubeSetTheme(window.tubeTheme);
    style.textContent = `
        path[fill="#FF0033" i], path[fill="#F03" i], path[fill="#FF0000" i], path[fill="#F00" i],
        path[fill="red" i], path[fill="#E1002D" i] { fill: rgb(var(--tube-main)) !important; }
        /* The bursts on liking and subscribing are drawn frame by frame, so they are turned as a whole. */
        lottie-component { filter: var(--tube-burst); }
        .tube-themes { padding: 24px 16px 32px; color: #f1f1f1; font-family: Roboto, sans-serif; }
        .tube-themes h2 { margin: 0 0 16px; font-size: 18px; font-weight: 700; }
        .tube-themes div { display: flex; justify-content: space-between; }
        .tube-themes button { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 60px; padding: 0;
            border: 0; background: none; color: #aaa; font: 12px Roboto, sans-serif; }
        .tube-themes i { width: 36px; height: 36px; border: 3px solid #0f0f0f; border-radius: 50%;
            box-shadow: 0 0 0 2px transparent; }
        .tube-themes [aria-checked="true"] { color: #f1f1f1; }
        .tube-themes [aria-checked="true"] i { box-shadow: 0 0 0 2px #f1f1f1; }
    `;

    const turned = (r, g, b) => {
        // Reds and pinks only: orange, brown and skin tones have too much green or too little of it all.
        if (r < 200 || r - g < 130 || r - b < 60 || g > 110) return null;
        // Its reds run into pink, on the seek bar for one.
        return b > 100 ? '--tube-light' : '--tube-main';
    };
    const color = /#([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/gi;
    const turn = value => value.replace(color, (whole, hex, r, g, b, alpha) => {
        if (hex) {
            const long = hex.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex;
            [r, g, b] = [0, 2, 4].map(at => parseInt(long.slice(at, at + 2), 16));
        }
        const to = turned(+r, +g, +b);
        return to ? `rgba(var(${to}), ${alpha ?? 1})` : whole;
    });
    const rewrite = rules => {
        for (const rule of rules) {
            if (rule.style && !kept.test(rule.selectorText)) {
                const text = rule.style.cssText;
                // Most rules have no color at all, and reading them one property at a time is slow.
                if (text.includes('#') || text.includes('rgb')) {
                    const next = turn(text);
                    if (next !== text) rule.style.cssText = next;
                }
            }
            if (rule.cssRules?.length) rewrite(rule.cssRules);
        }
    };
    const done = new WeakMap();
    const update = () => {
        for (const sheet of document.styleSheets) {
            let rules;
            // Those of other sites cannot be read, and hold only fonts.
            try { rules = sheet.cssRules; } catch { continue; }
            if (!rules || sheet.ownerNode === style || sheet.ownerNode === colors || done.get(sheet) === rules.length) continue;
            done.set(sheet, rules.length);
            rewrite(rules);
        }
    };
    const isSheet = node => node.nodeName === 'STYLE' || node.nodeName === 'LINK';
    new MutationObserver(changes => {
        if (!style.isConnected && document.documentElement) document.documentElement.append(colors, style);
        if (changes.some(({ target, addedNodes }) => isSheet(target) || [...addedNodes].some(isSheet))) update();
    }).observe(document, { childList: true, subtree: true });
    window.addEventListener('load', event => { if (event.target.nodeName === 'LINK') update(); }, true);
    window.addEventListener('load', update);

    // The choice, at the end of the You tab.
    const names = { blue: 'Blue', orange: 'Orange', green: 'Green', purple: 'Purple', red: 'Red' };
    const make = (tag, className, text) => {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    };
    const choice = make('div', 'tube-themes');
    choice.append(make('h2', '', 'Theme color'));
    const row = make('div');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-label', 'Theme color');
    const mark = () => {
        for (const button of row.children) button.setAttribute('aria-checked', button.dataset.theme === window.tubeTheme);
    };
    for (const [name, label] of Object.entries(names)) {
        const button = make('button');
        button.dataset.theme = name;
        button.setAttribute('role', 'radio');
        const dot = make('i');
        dot.style.background = `rgb(${window.tubeThemes[name].main})`;
        button.append(dot, make('span', '', label));
        button.addEventListener('click', () => {
            if (name !== window.tubeTheme) window.webkit.messageHandlers.fullscreen.postMessage({ theme: name });
        });
        row.append(button);
    }
    choice.append(row);
    setInterval(() => {
        if (location.pathname !== '/feed/library') return;
        mark();
        // Only once there is something above it, or it would be pushed down.
        const page = document.querySelector('ytm-browse ytm-tab-renderer');
        if (page?.firstElementChild && page.lastElementChild !== choice) page.append(choice);
    }, 300);
})();
