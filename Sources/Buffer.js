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

// Skipping to an exact moment makes the phone decode every frame since the last complete picture
// before it shows anything, which takes up to seconds in high quality even when all of it is
// loaded. A skip of 10 seconds therefore goes to the complete picture nearest to where it would land.
(() => {
    // Where those pictures are, in seconds, for the video being loaded. Each piece of video the
    // site hands over starts with one and says when it is.
    let starts = [];
    let scale = 0;
    const videos = new WeakSet();
    const find = (bytes, name, limit) => {
        const code = [...name].map(letter => letter.charCodeAt(0));
        for (let i = 0; i < Math.min(limit, bytes.length - 24); i++)
            if (code.every((byte, k) => bytes[i + k] === byte)) return i + 4;
        return -1;
    };
    const note = bytes => {
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const long = at => view.getUint32(at) * 2 ** 32 + view.getUint32(at + 4);
        // MP4: the header gives the units of time, and each piece its start in them.
        const header = find(bytes, 'mdhd', 2000);
        if (header > 0) scale = view.getUint32(header + (bytes[header] ? 20 : 12));
        const piece = find(bytes, 'moof', 8) > 0 ? find(bytes, 'tfdt', 400) : -1;
        if (piece > 0 && scale) starts.push((bytes[piece] ? long(piece + 4) : view.getUint32(piece + 4)) / scale);
        // WebM: a cluster, its size, then its time in milliseconds.
        if (bytes.length > 24 && view.getUint32(0) === 0x1f43b675) {
            const at = 4 + Math.clz32(bytes[4]) - 23;
            const length = bytes[at + 1] & 0x7f;
            if (bytes[at] !== 0xe7 || length > 6) return;
            let time = 0;
            for (let i = 0; i < length; i++) time = time * 256 + bytes[at + 2 + i];
            starts.push(time / 1000);
        }
    };
    const sources = window.ManagedMediaSource && Object.getPrototypeOf(ManagedMediaSource.prototype);
    const own = [window.ManagedMediaSource?.prototype, sources, window.MediaSource?.prototype]
        .find(object => object && Object.hasOwn(object, 'addSourceBuffer'));
    // Not reachable by name on iPhone.
    const buffers = window.ManagedSourceBuffer ? Object.getPrototypeOf(ManagedSourceBuffer.prototype)
        : window.SourceBuffer?.prototype;
    const time = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
    if (!own || !buffers || !time) return;

    const add = own.addSourceBuffer;
    own.addSourceBuffer = function (type) {
        const buffer = add.call(this, type);
        if (type.startsWith('video/')) {
            videos.add(buffer);
            starts = [];
            scale = 0;
        }
        return buffer;
    };
    const append = buffers.appendBuffer;
    buffers.appendBuffer = function (data) {
        if (videos.has(this)) {
            try {
                note(ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
                    : new Uint8Array(data));
            } catch { /* An unknown format only means exact skips. */ }
        }
        return append.call(this, data);
    };
    // The last skip: when it was, and the picture it went to.
    let skipped = -Infinity;
    let landed = null;
    const recent = () => performance.now() - skipped < 1500;
    Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
        ...time,
        set(target) {
            const distance = Math.abs(target - time.get.call(this));
            const tens = Math.round(distance / 10);
            const skip = tens > 0 && tens <= 6 && Math.abs(distance - tens * 10) < 0.5;
            // Once no more taps follow, the player goes to the exact spot after all.
            const correction = !skip && recent();
            if (skip || correction) {
                const nearest = starts.reduce((best, start) =>
                    Math.abs(start - target) < Math.abs(best - target) ? start : best, Infinity);
                if (Math.abs(nearest - target) < 4) {
                    // Already playing from close by, so the player is only told that it arrived.
                    if (correction && Math.abs(target - landed) < 5) {
                        for (const name of ['seeking', 'timeupdate', 'seeked'])
                            setTimeout(() => this.dispatchEvent(new Event(name)));
                        return;
                    }
                    // Just after it, since landing a frame too early means decoding from the one before.
                    target = nearest + 0.1;
                    landed = nearest;
                    if (skip) skipped = performance.now();
                }
            }
            time.set.call(this, target);
        },
    });
    // The player holds the video still while it waits for more taps.
    const pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
        if (performance.now() - skipped < 100) return;
        pause.call(this);
    };
})();
