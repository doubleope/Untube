// Channels and History have their name in large at the top, and the bar above repeats it. It appears
// there only once the large one has scrolled under the bar, as in the YouTube app.
(() => {
    const style = document.createElement('style');
    style.textContent = `
        h1.mobile-topbar-title { transition: opacity .15s; }
        html[data-tube-titled] .mobile-topbar-header-content.non-search-mode h1.mobile-topbar-title { opacity: 0; }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);

    const check = () => {
        const isTitled = /^\/(@|channel\/|c\/|user\/|feed\/history)/.test(decodeURI(location.pathname));
        // While the page loads, the large one is still to come.
        let isBelow = isTitled;
        if (isTitled) {
            const large = [...document.querySelectorAll('ytm-browse h1, ytm-browse h2.title')]
                .find(title => title.getBoundingClientRect().height);
            if (large) isBelow = large.getBoundingClientRect().bottom > 52;
        }
        document.documentElement.toggleAttribute('data-tube-titled', isBelow);
    };
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('state-navigatestart', check);
    setInterval(check, 250);
})();
