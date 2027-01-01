// Search suggestions in the YouTube app's shape: taller rows, white, with a clock before what was
// searched for earlier and a magnifying glass before the rest.
(() => {
    const icon = path => `url('data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7"
            stroke-linecap="round" stroke-linejoin="round">${path}</svg>`).replace(/'/g, '%27')}')`;
    const glass = icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>');
    const clock = icon('<path d="M4.5 7.5a8.7 8.7 0 1 1-1.2 4.5M4 3.5v4.3h4.3M12 7.5V12l3 2"/>');
    const cross = icon('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
    const row = '.ytSuggestionComponentMweb.ytSuggestionComponentSuggestion';
    const earlier = `${row}.ytSuggestionComponentPersonalizedSuggestion`;
    const style = document.createElement('style');
    style.textContent = `
        ${row} { min-height: 48px; border-bottom: 0; font-size: 1.5rem;
            justify-content: flex-start;
            color: var(--yt-spec-text-primary, #f1f1f1) !important; }
        ${row}:not(.ytSuggestionComponentHighlighted) { background: var(--yt-spec-base-background, #0f0f0f); }
        ${row}::before { content: ''; flex: none; width: 24px; height: 24px; margin: 0 12px 0 16px;
            background: currentColor; -webkit-mask: ${glass} center / 24px no-repeat; }
        ${earlier}::before { -webkit-mask-image: ${clock}; }
        ${earlier}, ${row}:not(:has(.ytSuggestionComponentBold)) { font-weight: 500; }
        ${row} > :last-child:not(:first-child) { margin-left: auto; }
        ${row} .ytSuggestionComponentText { padding-left: 0; }
        ${row} .ytSuggestionComponentQueryBuilderButton { background: none; width: 48px; padding: 0;
            justify-content: center; }
        /* The word Remove becomes a cross of the same use. */
        ${row} .ytSuggestionComponentRemoveLink { flex: none; width: 48px; height: 48px; padding: 0; font-size: 0;
            position: relative; }
        ${row} .ytSuggestionComponentRemoveLink::after { content: ''; position: absolute; inset: 0;
            background: var(--yt-spec-text-secondary, #aaa); -webkit-mask: ${cross} center / 20px no-repeat; }
        .ytSuggestionComponentRemovedText { height: 48px; line-height: 48px; padding-left: 52px; font-size: 1.5rem;
            background: var(--yt-spec-base-background, #0f0f0f); color: var(--yt-spec-text-secondary, #aaa); }
    `;
    const add = () => document.documentElement.appendChild(style);
    if (document.documentElement) add();
    else document.addEventListener('DOMContentLoaded', add);
})();
