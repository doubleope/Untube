# TODO

- [ ] Memory management for preloaded pages, before adding more of them: measure what each costs, cap how many stay live, drop the least recently used when iOS warns about memory and reload on return. Each page is a full copy of the site in memory, so consider one live page plus a screenshot per tab, shown at once while the real page loads (drawing the video lists ourselves is the much larger alternative). Also compare the memory it uses with what the YouTube app uses (Instruments' Activity Monitor on the phone, counting WebKit's own processes as Untube's), and look at saving the older screens of the current session to disk, so their pages can be dropped from memory and brought back later
- [ ] Watch together: a friend on Untube sees the same video, with play, pause and seeking in sync (try SharePlay first, which needs no server of our own)
- [ ] A paused video can start again: pause it and leave the app within about a second, and it resumes playing. It should stay paused
- [ ] The miniplayer's button can show pause when the video was already paused. It should show play
