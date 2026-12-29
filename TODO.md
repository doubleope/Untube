# TODO

- [ ] Check auto-resume: a video half watched on another device should continue from the same spot in MineTube
- [ ] Add to queue: line up videos to play after the current one
- [ ] Opening any video from anywhere (search, home, playlist, watch later, history): it moves up from where it was tapped into the player
- [ ] Animation, suggested: swiping down to the miniplayer follows the finger
- [ ] Tapping the channel on a video's page opens the channel with the video carrying on, uninterrupted, in the miniplayer
- [ ] Swipe left on the video to go fullscreen
- [ ] Memory management for preloaded pages, before adding more of them: measure what each costs, cap how many stay live, drop the least recently used when iOS warns about memory and reload on return. Each page is a full copy of the site in memory, so consider one live page plus a screenshot per tab, shown at once while the real page loads (drawing the video lists ourselves is the much larger alternative)
- [ ] Compare the size of MineTube with the YouTube app: installed size and the data each keeps
- [ ] Seeking back 10 seconds pauses to load for a moment, where the YouTube app is seamless: keep the last stretch of video already played
- [ ] Cache or preload so loading spinners don't show, as in the YouTube app: the previous page is already there when a video is swiped into the miniplayer, and comments are already loaded when opened
