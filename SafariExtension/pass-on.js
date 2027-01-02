// Passes a YouTube link opened in Safari on to MeTube, for the pages it can show. Going from page to
// page on YouTube itself is left alone, as is a page that is reloaded or gone back to.
(() => {
    const arrived = performance.getEntriesByType('navigation')[0]?.type ?? 'navigate';
    const from = document.referrer ? new URL(document.referrer).hostname : '';
    if (arrived !== 'navigate' || /(^|\.)youtube\.com$/.test(from)) return;
    if (!/^\/(watch|shorts|live|playlist|channel|c|user|@)/.test(location.pathname)) return;
    location.href = location.href.replace(/^https?:/, 'metube:');
})();
