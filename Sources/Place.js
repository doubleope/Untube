// Going back, the site builds the list again from its first results and leaves it at the top. This
// returns to where it was left, by what was on screen, since a distance alone means nothing in a
// list that is still loading.
(() => {
    const url = () => location.pathname + location.search;
    const places = new Map();
    let current = url();
    let leaving = false;
    let returning = null;
    const style = document.createElement('style');
    style.textContent = `
        [data-tube-returning] ytm-app > .page-container { opacity: 0 !important; }
        /* Only for a place so far down that it takes a while. */
        [data-tube-returning]::after { content: ''; position: fixed; left: 50%; top: 50%; width: 32px; height: 32px;
            margin: -19px; border-radius: 50%; border: 3px solid transparent; border-top-color: #aaa;
            border-left-color: #aaa; animation: tube-spin 0.8s linear infinite, tube-late 0.4s step-end; }
        @keyframes tube-late { from { opacity: 0; } }
    `;

    const nameOf = link => {
        const { pathname, searchParams } = new URL(link.href);
        return searchParams.get('v') || pathname;
    };
    const links = () => [...document.querySelectorAll('ytm-app > .page-container a[href^="/"]')];
    const remember = () => {
        if (leaving || returning || url() !== current || location.pathname === '/watch') return;
        // At the top there is nothing to return to.
        if (scrollY < 100) {
            places.delete(current);
            return;
        }
        const seen = links().filter(link => {
            const { top, height } = link.getBoundingClientRect();
            return height && top >= 48 && top < innerHeight;
        });
        // A channel can be all over a list, a video hardly ever.
        const link = seen.find(link => link.pathname === '/watch') || seen[0];
        if (link) places.set(current, { name: nameOf(link), top: link.getBoundingClientRect().top, y: scrollY });
    };
    let waiting = null;
    window.addEventListener('scroll', () => {
        clearTimeout(waiting);
        waiting = setTimeout(remember, 100);
    }, { passive: true });
    // The site scrolls up before it leaves, which must not count.
    window.addEventListener('navigate', () => {
        remember();
        leaving = true;
        setTimeout(() => { leaving = false; }, 1000);
    }, { capture: true });
    const push = history.pushState;
    history.pushState = function (...args) {
        remember();
        // The app takes a picture for swiping back here. Menus only add a hash, and a video has the
        // list it came from under it.
        const next = new URL(args[2] ?? '', location.href);
        if (next.pathname + next.search !== url() && location.pathname !== '/watch')
            window.webkit.messageHandlers.fullscreen?.postMessage('leave');
        push.apply(this, args);
        current = url();
        leaving = false;
        finish();
    };
    // The site can reword the address of the page it is on.
    const replace = history.replaceState;
    history.replaceState = function (...args) {
        const same = url() === current;
        replace.apply(this, args);
        if (same) current = url();
    };

    const finish = () => {
        if (!returning) return;
        clearInterval(returning.timer);
        document.documentElement.removeAttribute('data-tube-returning');
        const { done } = returning;
        returning = null;
        done();
    };
    const goTo = place => {
        finish();
        if (!style.isConnected) document.documentElement.append(style);
        document.documentElement.setAttribute('data-tube-returning', '');
        const start = performance.now();
        let found = 0;
        const step = () => {
            const passed = performance.now() - start;
            // The page being left can show the same video.
            if (!returning.arrived && passed < 1500) return;
            // The same video can be in a list twice.
            const [link] = links().filter(link => nameOf(link) === place.name && link.getBoundingClientRect().height)
                .sort((a, b) => Math.abs(a.getBoundingClientRect().top + scrollY - place.y - place.top)
                    - Math.abs(b.getBoundingClientRect().top + scrollY - place.y - place.top));
            if (link) {
                scrollBy(0, link.getBoundingClientRect().top - place.top);
                found ||= passed;
                document.documentElement.removeAttribute('data-tube-returning');
                returning.done();
                // The site still scrolls up once or twice, and rows above can change height.
                if (passed - found > 500) finish();
            } else if (passed > 5000) {
                scrollTo(0, place.y);
                finish();
            } else {
                // The end coming into view is what makes the site load more.
                scrollTo(0, document.documentElement.scrollHeight);
            }
        };
        returning = { timer: setInterval(step, 16), step };
        returning.placed = new Promise(resolve => { returning.done = resolve; });
    };
    window.addEventListener('state-navigateend', () => {
        if (!returning || returning.arrived) return;
        returning.arrived = true;
        returning.step();
    });
    window.tubePlaced = () => returning?.placed;

    // The app can drop a tab's page and load it again later, under a picture of how it was. What
    // the first returns is handed to the second then, which ends once the page looks like that.
    const inView = element => {
        const { top, bottom, width } = element.getBoundingClientRect();
        return width > 100 && bottom > 48 && top < innerHeight;
    };
    const pictures = () => [...document.querySelectorAll('ytm-app > .page-container img')].filter(inView);
    window.tubePlace = () => {
        remember();
        return { places: [...places], place: places.get(current) || null, pictured: pictures().length > 0 };
    };
    window.tubeRestore = async ({ place, pictured, places: earlier = [] }) => {
        // For swiping further back.
        for (const [address, left] of earlier) places.set(address, left);
        if (place) {
            goTo(place);
            // A fresh page has no other list to be mistaken for this one.
            returning.arrived = true;
        }
        await looksReady(pictured);
    };
    // After a swipe back.
    window.tubeLanded = () => looksReady(true);
    const looksReady = async pictured => {
        const start = performance.now();
        const pause = () => new Promise(resolve => setTimeout(resolve, 30));
        // Until the site has stopped scrolling too.
        while (returning) await pause();
        const ready = () => {
            if (location.pathname === '/') return window.tubeHomeReady?.();
            if (!pictured) return document.querySelector('ytm-app > .page-container')?.innerText.trim();
            const seen = pictures();
            return seen.length && seen.every(image => image.complete && image.naturalWidth);
        };
        while (!ready() && performance.now() - start < 6000) await pause();
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    };
    window.addEventListener('touchstart', () => {
        if (returning && !document.documentElement.hasAttribute('data-tube-returning')) finish();
    }, { capture: true, passive: true });
    window.addEventListener('popstate', () => {
        // Menus only change the hash.
        if (url() === current) return;
        clearTimeout(waiting);
        current = url();
        const place = places.get(current);
        if (place && location.pathname !== '/watch') goTo(place);
        else finish();
    }, { capture: true });
})();
