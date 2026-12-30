# TODO

- [ ] Check that the last video's card on Home, signed in, carries on where the video stopped. If it starts from zero, save the position in the app
- [ ] Memory management for preloaded pages, before adding more of them: measure what each costs, cap how many stay live, drop the least recently used when iOS warns about memory and reload on return. Each page is a full copy of the site in memory, so consider one live page plus a screenshot per tab, shown at once while the real page loads (drawing the video lists ourselves is the much larger alternative). Also compare the memory it uses with what the YouTube app uses, and look at saving the older screens of the current session to disk, so their pages can be dropped from memory and brought back later
- [ ] Compare the data Untube keeps with what the YouTube app keeps (Settings, General, iPhone Storage). On 2026-12-30 Untube was 0.6 MB and kept 185 MB, nearly all WebKit's cache; YouTube 21.51.1 is listed at 411 MB
- [ ] Watch together: a friend on Untube sees the same video, with play, pause and seeking in sync (try SharePlay first, which needs no server of our own)
