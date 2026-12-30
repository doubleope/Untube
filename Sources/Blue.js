// YouTube's red in the dark blue of this app's icon. The site's own rules are rewritten where they
// stand, so whatever is red anywhere on it follows, without a list of every place.
(() => {
    const blue = [43, 78, 158];
    // Its reds run into pink, on the seek bar for one.
    const light = [74, 118, 214];
    // Not part of the looks: errors, and age ratings whose colors are laid down by law.
    const kept = /StatusError|RatingR|RatingS|RatingL|RatingRed/;
    const style = document.createElement('style');
    style.textContent = `
        path[fill="#FF0033" i], path[fill="#F03" i], path[fill="#FF0000" i], path[fill="#F00" i],
        path[fill="red" i], path[fill="#E1002D" i] { fill: rgb(${blue}) !important; }
        /* The bursts on liking and subscribing are drawn frame by frame, so they are turned as a whole. */
        lottie-component { filter: hue-rotate(248deg) saturate(0.7); }
    `;

    const turned = (r, g, b) => {
        // Reds and pinks only: orange, brown and skin tones have too much green or too little of it all.
        if (r < 200 || r - g < 130 || r - b < 60 || g > 110) return null;
        return b > 100 ? light : blue;
    };
    const color = /#([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/gi;
    const turn = value => value.replace(color, (whole, hex, r, g, b, alpha) => {
        if (hex) {
            const long = hex.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex;
            [r, g, b] = [0, 2, 4].map(at => parseInt(long.slice(at, at + 2), 16));
        }
        const to = turned(+r, +g, +b);
        return to ? `rgba(${to}, ${alpha ?? 1})` : whole;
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
            if (!rules || sheet.ownerNode === style || done.get(sheet) === rules.length) continue;
            done.set(sheet, rules.length);
            rewrite(rules);
        }
    };
    const isSheet = node => node.nodeName === 'STYLE' || node.nodeName === 'LINK';
    new MutationObserver(changes => {
        if (!style.isConnected && document.documentElement) document.documentElement.append(style);
        if (changes.some(({ target, addedNodes }) => isSheet(target) || [...addedNodes].some(isSheet))) update();
    }).observe(document, { childList: true, subtree: true });
    window.addEventListener('load', event => { if (event.target.nodeName === 'LINK') update(); }, true);
    window.addEventListener('load', update);
})();
