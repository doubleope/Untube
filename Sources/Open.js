// A video tapped in a list opens in a page of its own, so the list stays exactly as it was.
(() => {
    let passing = false;
    let tapped = null;
    window.addEventListener('click', event => {
        if (passing || location.pathname === '/watch') return;
        const link = event.target.closest?.('a[href^="/watch"]');
        // A card's menu button can sit inside its link.
        if (!link || event.target.closest('button')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        tapped = event.target;
        window.webkit.messageHandlers.fullscreen.postMessage({ watch: link.getAttribute('href') });
    }, { capture: true });
    // No page was ready for it, so this one opens it after all.
    window.tubeOpenHere = () => {
        passing = true;
        tapped?.click();
        passing = false;
    };
    // The spare page loads the video from scratch: sent there by the site's own router, it stays
    // blank in this web view. Its start page is hidden so that it is not what slides up.
    window.tubeOpen = href => {
        document.documentElement.style.visibility = 'hidden';
        sessionStorage.setItem('tubeSound', '1');
        location.assign(href);
        return true;
    };
})();
