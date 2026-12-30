# TODO

- [ ] Check that the last video's card on Home, signed in, carries on where the video stopped. If it starts from zero, save the position in the app
- [ ] Memory management for preloaded pages, before adding more of them: measure what each costs, cap how many stay live, drop the least recently used when iOS warns about memory and reload on return. Each page is a full copy of the site in memory, so consider one live page plus a screenshot per tab, shown at once while the real page loads (drawing the video lists ourselves is the much larger alternative). Also compare the memory it uses with what the YouTube app uses, and look at saving the older screens of the current session to disk, so their pages can be dropped from memory and brought back later
- [ ] Compare the size of Untube with the YouTube app: installed size and the data each keeps
- [ ] Watch together: a friend on Untube sees the same video, with play, pause and seeking in sync (try SharePlay first, which needs no server of our own)
