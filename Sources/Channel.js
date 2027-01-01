// A channel's tabs change the list under them and nothing else, as in the YouTube app. The site takes
// each for a page of its own: it scrolls up and adds a step to the history. Loaded after the scripts
// that watch the history, which should not see a new page either.
(() => {
    const channel = /^\/(@|channel\/|c\/|user\/)/;
    const style = document.createElement('style');
    style.textContent = `
        /* Keeps the row of tabs at the top of the screen, for which nothing around it may scroll. */
        ytm-app:has(yt-tab-group-shape) { overflow: clip visible !important; }
        .single-column-browse-results-tab-bar:has(yt-tab-group-shape) { position: sticky; top: 48px; z-index: 3;
            background: var(--yt-spec-base-background, #0f0f0f); }
        ytm-app:has(yt-tab-group-shape) > ytm-mobile-topbar-renderer.out,
        ytm-mobile-topbar-renderer.out:has(~ * yt-tab-group-shape) { top: 0 !important; }
        /* When a page is scrolled by script, iOS draws what is sticky a few frames late, but not what is fixed. */
        [data-tube-held] .single-column-browse-results-tab-bar { position: fixed; left: 0; right: 0; }
        [data-tube-held] { padding-top: var(--tube-row); }
        /* Short or still empty, a list must not pull the page down with it. */
        ytm-single-column-browse-results-renderer:has(yt-tab-group-shape) { min-height: calc(100vh - 48px); }
        [data-tube-switching] ytm-single-column-browse-results-renderer .tab-content:not(.tube-copy) { visibility: hidden; }
        .ytTabShapeTab { transition: none !important; }
        yt-tab-group-shape:has([data-tube-chosen]) .ytTabShapeTab { color: var(--yt-spec-text-secondary, #aaa) !important; }
        yt-tab-group-shape [data-tube-chosen] .ytTabShapeTab { color: var(--yt-spec-text-primary, #f1f1f1) !important; }
        /* A line for a mouse resting on a tab. A finger leaves it under the last one touched. */
        .ytTabShapeHost .ytTabShapeTabBar { height: 0 !important; }
        yt-tab-group-shape[data-tube-line] .tabGroupShapeSlider { width: var(--tube-width) !important;
            transform: translateX(var(--tube-left)) !important; translate: none !important; }
        /* The list of the tab being moved to, until the site has it: a copy or a spinner. Fixed, as the
           page under it still scrolls to its place. */
        .tube-side { position: fixed; left: 0; width: 100%; min-height: 200vh; z-index: 1; pointer-events: none;
            background: var(--yt-spec-base-background, #0f0f0f); }
        .tube-side.tube-empty::after { content: ''; position: absolute; left: 50%; top: 92px; width: 26px;
            height: 26px; margin-left: -16px; border-radius: 50%; border: 3px solid transparent;
            border-top-color: #aaa; border-left-color: #aaa; animation: tube-spin 0.8s linear infinite; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    // How far down each tab was left, and a copy of what was on screen then.
    const places = new Map();
    const copies = new Map();
    const forget = () => {
        places.clear();
        copies.clear();
        for (const row of document.querySelectorAll('[data-tube-line]')) row.removeAttribute('data-tube-line');
    };
    let switching = null;
    const scroll = window.scrollTo;
    window.scrollTo = function (...args) {
        const top = typeof args[0] === 'object' ? args[0]?.top : args[1];
        if (switching && !top) return;
        scroll.apply(this, args);
    };
    const pane = () => document.querySelector(
        'ytm-single-column-browse-results-renderer .tab-content:not([hidden], .tube-copy)');
    const nameOf = tab => tab?.getAttribute('tab-title');
    const selected = list => list.querySelector('yt-tab-shape[aria-selected="true"]');

    // Only what is on screen or close to it, as a list can be thousands of elements long. The rest
    // keeps its height, give or take a margin, which the first thing on screen makes up for.
    const copy = (element, mark) => {
        const { top, bottom, height } = element.getBoundingClientRect();
        const near = bottom > -innerHeight && top < innerHeight * 2;
        if (near && height < innerHeight) {
            const twin = element.cloneNode(true);
            if (height && top >= 0 && !mark.twin) Object.assign(mark, { twin, y: top + scrollY });
            return twin;
        }
        const twin = element.cloneNode(false);
        if (near) {
            for (const child of element.childNodes) twin.append(child.nodeType === 1 ? copy(child, mark) : child.cloneNode());
        } else {
            Object.assign(twin.style, { height: `${height}px`, boxSizing: 'border-box' });
        }
        return twin;
    };
    const keep = list => {
        const from = pane();
        const name = nameOf(selected(list));
        // Nothing of this tab is there yet.
        if (!from || !name || (switching && !switching.ending)) return;
        // The site opens a tab sorted the usual way again, as another list.
        const sorting = from.querySelector('[role="tablist"] [role="tab"][aria-selected="true"]');
        if (sorting && sorting !== sorting.closest('[role="tablist"]').querySelector('[role="tab"]')) {
            places.delete(name);
            copies.delete(name);
            return;
        }
        const mark = {};
        const twin = copy(from, mark);
        twin.classList.add('tube-copy');
        twin.style.transform = '';
        for (const image of twin.querySelectorAll('img')) {
            image.decoding = 'sync';
            image.loading = 'eager';
        }
        places.set(name, scrollY);
        copies.set(name, { twin, mark });
    };

    // Where the page is scrolled to once a tab is open. The header stays as far up as it is.
    const landing = (list, name) => {
        // Where the row of tabs reaches the top of the screen.
        const stuck = Math.round(list.getBoundingClientRect().top + scrollY - 48);
        return { stuck, top: scrollY < stuck ? scrollY : Math.max(stuck, places.get(name) ?? 0) };
    };
    // The site underlines a tab only once its list is there. From then on the line stays ours, as the
    // site would first move it back to where it last had it.
    const underline = (list, tab) => {
        for (const other of list.querySelectorAll('[data-tube-chosen]'))
            if (other !== tab) other.removeAttribute('data-tube-chosen');
        tab.setAttribute('data-tube-chosen', '');
        const line = list.querySelector('.tabGroupShapeSlider');
        if (!line) return;
        const { left, width } = tab.getBoundingClientRect();
        const row = line.parentElement;
        row.style.setProperty('--tube-width', `${width}px`);
        row.style.setProperty('--tube-left', `${left - row.getBoundingClientRect().left}px`);
        line.closest('yt-tab-group-shape').setAttribute('data-tube-line', '');
    };

    let side = null;
    const removeSide = () => {
        side?.element.remove();
        side = null;
    };
    const showSide = (list, name) => {
        removeSide();
        const element = document.createElement('div');
        const { twin, mark } = copies.get(name) ?? {};
        element.className = twin ? 'tube-side' : 'tube-side tube-empty';
        if (twin) element.append(twin);
        const row = list.querySelector('.single-column-browse-results-tab-bar').getBoundingClientRect();
        const { stuck, top } = landing(list, name);
        const y = stuck + 48 + row.height - (twin ? top : Math.min(top, stuck));
        const place = at => {
            element.style.top = `${at}px`;
            // Nothing of it above the row of tabs, which leaves a gap as thin as a hair.
            element.style.clipPath = `inset(${Math.max(0, 48 + row.height - at)}px 0 0 0)`;
        };
        place(y);
        list.append(element);
        if (mark?.twin) place(y + mark.y - top - mark.twin.getBoundingClientRect().top);
        side = { element, name, copied: !!twin };
    };

    const hold = list => {
        list.style.setProperty('--tube-row', `${list.querySelector('.single-column-browse-results-tab-bar').offsetHeight}px`);
        list.setAttribute('data-tube-held', '');
    };
    const end = () => {
        clearTimeout(switching.ending);
        const { list, tab } = switching;
        tab.removeAttribute('data-tube-chosen');
        // The list never came. The site may have made the tabs anew.
        if (nameOf(selected(list)) !== nameOf(tab)) list.querySelector('[data-tube-line]')?.removeAttribute('data-tube-line');
        list.removeAttribute('data-tube-held');
        switching = null;
    };
    const settle = () => {
        if (!switching || switching.ending) return;
        scroll.call(window, 0, switching.top);
        removeSide();
        // The site scrolls up once more at the end.
        switching.ending = setTimeout(end, 500);
    };
    const loaded = element => [...element?.querySelectorAll('img') ?? []].filter(image => {
        const { top, bottom, width } = image.getBoundingClientRect();
        return width && bottom > 48 && top < innerHeight && image.complete && image.naturalWidth;
    });
    // The list is there, but under a copy it still has to get to the same place and load its pictures.
    const match = () => {
        if (!switching?.arrived || switching.ending || !side) return;
        const { scrollHeight } = document.documentElement;
        const far = scrollHeight < switching.top + innerHeight;
        // The end coming into view is what makes the site load more.
        scroll.call(window, 0, far ? scrollHeight : switching.top);
        // The site puts its images in one by one, over gray.
        const ready = !far && loaded(pane()).length >= loaded(side.element).length;
        if (ready || performance.now() - switching.arrived > 3000) requestAnimationFrame(settle);
        else requestAnimationFrame(match);
    };
    const check = () => {
        if (!switching || switching.arrived) return;
        const now = pane();
        const late = performance.now() - switching.start > 6000;
        if (late || (now && now !== switching.from && (now.innerText.trim() || now.querySelector('img, input')))) {
            switching.arrived = performance.now();
            document.documentElement.removeAttribute('data-tube-switching');
            if (side?.copied && !late) match();
            else settle();
        } else requestAnimationFrame(check);
    };
    window.addEventListener('click', event => {
        const tab = event.target.closest?.('yt-tab-shape');
        const list = tab?.closest('ytm-single-column-browse-results-renderer');
        if (!list || !channel.test(location.pathname) || tab.getAttribute('aria-selected') === 'true') return;
        keep(list);
        if (switching?.ending) end();
        const { stuck, top } = landing(list, nameOf(tab));
        // A swipe has brought it in already.
        if (side?.name !== nameOf(tab)) showSide(list, nameOf(tab));
        underline(list, tab);
        switching = { list, tab, from: pane(), top, start: performance.now() };
        document.documentElement.setAttribute('data-tube-switching', '');
        if (scrollY >= stuck) hold(list);
        // Once the row is drawn as fixed.
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (scrollY > stuck) scroll.call(window, 0, stuck);
            check();
        }));
    }, { capture: true });

    // A swipe across the list goes to the tab beside it. The edge of the screen is for going back.
    const edge = 24;
    let swipe = null;
    const scrollsSideways = (element, list) => {
        for (; element && element !== list; element = element.parentElement)
            if (element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(element).overflowX))
                return true;
        return false;
    };
    const neighbor = (list, step) => {
        // A hidden tab has no width.
        const tabs = [...list.querySelectorAll('yt-tab-shape')].filter(tab => tab.clientWidth);
        const index = tabs.indexOf(selected(list));
        return index < 0 ? undefined : tabs[index + step];
    };
    const slide = (to, duration) => {
        const { from, step } = swipe;
        const moves = [[from, to], [side?.element, to + step * innerWidth]];
        for (const [element, x] of moves) {
            if (!element) continue;
            element.style.transition = duration ? `transform ${duration}ms cubic-bezier(0.2, 0, 0, 1)` : 'none';
            element.style.transform = `translateX(${x}px)`;
        }
    };
    const clear = ({ from }) => {
        from.style.transition = from.style.transform = '';
    };
    window.addEventListener('touchstart', event => {
        // Whoever scrolls on does not want to be taken elsewhere.
        if (switching?.arrived) settle();
        if (switching?.ending) switching.list.removeAttribute('data-tube-held');
        if (swipe?.ending) return;
        if (swipe?.step) cancel();
        swipe = null;
        const { target, touches } = event;
        const list = target.closest?.('ytm-single-column-browse-results-renderer');
        const from = pane();
        if (touches.length > 1 || (switching && !switching.ending) || !channel.test(location.pathname)
            || !list?.querySelector('yt-tab-group-shape') || !from || target.closest('.single-column-browse-results-tab-bar')
            || touches[0].clientX < edge || target.closest('input, textarea') || scrollsSideways(target, list)) return;
        swipe = { list, from, x: touches[0].clientX, y: touches[0].clientY, step: 0, trail: [] };
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', event => {
        if (!swipe || swipe.ending) return;
        const { clientX, clientY } = event.touches[0];
        const moved = clientX - swipe.x;
        // The first movement decides, as scrolling cannot be stopped later.
        if (!swipe.sideways && (!event.cancelable || Math.abs(moved) <= Math.abs(clientY - swipe.y))) {
            swipe = null;
            return;
        }
        swipe.sideways = true;
        event.preventDefault();
        event.stopImmediatePropagation();
        const step = moved < 0 ? 1 : -1;
        if (step !== swipe.step) {
            swipe.step = step;
            swipe.tab = neighbor(swipe.list, step);
            if (swipe.tab) showSide(swipe.list, nameOf(swipe.tab));
            else removeSide();
        }
        swipe.moved = swipe.tab ? moved : 0;
        swipe.trail = [...swipe.trail.filter(({ at }) => event.timeStamp - at < 100), { x: clientX, at: event.timeStamp }];
        slide(swipe.moved, 0);
    }, { capture: true, passive: false });
    const cancel = () => {
        clear(swipe);
        removeSide();
        swipe = null;
    };
    for (const name of ['touchend', 'touchcancel']) window.addEventListener(name, event => {
        if (!swipe?.sideways || swipe.ending) return;
        event.stopImmediatePropagation();
        const { step, tab, moved, trail, list } = swipe;
        if (!tab) return cancel();
        const [first] = trail;
        const speed = (event.changedTouches[0].clientX - first.x) / Math.max(1, event.timeStamp - first.at);
        // Thrown back, it stays however far it came.
        const goes = name === 'touchend' && speed * step < 0.2
            && (Math.abs(moved) > innerWidth / 3 || speed * step < -0.3);
        const duration = goes ? 220 : 180;
        if (goes) underline(list, tab);
        slide(goes ? -step * innerWidth : 0, duration);
        swipe.ending = setTimeout(() => {
            if (!goes) return cancel();
            tab.click();
            clear(swipe);
            swipe = null;
            // The row of tabs follows when the tab is not all in view.
            const row = list.querySelector('.single-column-browse-results-tabs');
            const { left, width } = tab.getBoundingClientRect();
            row?.scrollTo({ left: row.scrollLeft + left + width / 2 - innerWidth / 2, behavior: 'smooth' });
        }, duration);
    }, { capture: true });

    let here = location.pathname;
    const push = history.pushState;
    history.pushState = function (...args) {
        const next = new URL(args[2] ?? '', location.href);
        if (switching && !switching.pushed && channel.test(next.pathname)) {
            switching.pushed = true;
            here = next.pathname;
            return history.replaceState(...args);
        }
        // Menus only add a hash.
        if (next.pathname !== location.pathname) forget();
        here = next.pathname;
        push.apply(this, args);
    };
    // Menus go back a step under the same address.
    window.addEventListener('popstate', () => {
        if (location.pathname !== here) forget();
        here = location.pathname;
    });
})();
