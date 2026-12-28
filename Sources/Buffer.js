// iPhone tells the player to stop loading once about half a minute is buffered and to resume
// near ten seconds, so a skip can land past what is loaded. The player is never told to stop.
(() => {
    const source = window.ManagedMediaSource?.prototype;
    if (!source) return;
    Object.defineProperty(source, 'streaming', { configurable: true, get: () => true });
    Object.defineProperty(source, 'onendstreaming', { configurable: true, get: () => null, set: () => {} });
    source.addEventListener = function (type, ...rest) {
        if (type !== 'endstreaming') EventTarget.prototype.addEventListener.call(this, type, ...rest);
    };
})();
