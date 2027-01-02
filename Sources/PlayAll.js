// "Play all" in the menu of a channel. YouTube keeps a playlist of every channel's videos, newest
// first and without Shorts, and does not link to it anywhere.
(() => {
    const isChannel = () => /^\/(@|channel\/|c\/|user\/)/.test(decodeURI(location.pathname));
    const open = async () => {
        // Asked for anew, as what the page was loaded with can be about another channel.
        const page = await (await fetch(location.pathname)).text();
        const id = page.match(/externalId(?:"|\\x22):(?:"|\\x22)UC([\w-]{22})/)?.[1];
        if (!id) return window.tubeToast('Could not find the videos');
        const href = `/playlist?list=UULF${id}`;
        const endpoint = {
            commandMetadata: { webCommandMetadata: { url: href, webPageType: 'WEB_PAGE_TYPE_PLAYLIST', rootVe: 5754 } },
            browseEndpoint: { browseId: `VLUULF${id}` },
        };
        window.dispatchEvent(new CustomEvent('navigate', { detail: { href, params: {}, endpoint } }));
    };
    const offer = () => {
        const menu = document.querySelector('bottom-sheet-container .bottom-sheet-menu-item');
        // The menu of the page has Help in it, those of videos do not.
        if (!menu || menu.querySelector('.tube-all') || !isChannel()
            || !menu.querySelector('a[href*="support.google.com/youtube"]')) return;
        const item = document.createElement('ytm-menu-item');
        item.className = 'tube-all';
        const button = document.createElement('button');
        button.className = 'menu-item-button';
        button.textContent = 'Play all';
        button.addEventListener('click', event => {
            event.stopPropagation();
            document.querySelector('bottom-sheet-container ytw-scrim button')?.click();
            // Closing the menu takes a step back in the page's history, which has to be over first.
            setTimeout(open, 400);
        });
        item.append(button);
        menu.prepend(item);
        const content = menu.closest('.ytSpecBottomSheetLayoutContentWrapper');
        const height = parseFloat(content?.style.maxHeight);
        if (height) content.style.maxHeight = `${height + 48}px`;
    };
    new MutationObserver(offer).observe(document, { childList: true, subtree: true });
})();
