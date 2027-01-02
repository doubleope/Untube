# Checks

What MeTube relies on from m.youtube.com, and how to tell each feature still works. A new feature gets a line in both tables.

## Quick check (browser, no simulator)

Open m.youtube.com at a phone size, put each page in the state shown, and confirm the parts exist. A missing part means the feature needs the full check. The browser is not WebKit and is usually signed out, so passing does not prove the feature works.

| Page or state | Parts that must exist | Used for |
|---|---|---|
| Any page | `ytm-app > .page-container` | search card, tab animation |
| Any page | `.topbar-button-search-button`, `ytm-mobile-topbar-renderer .icon-microphone_on button` | home search card |
| Home | `[tab-identifier="FEwhat_to_watch"]`, `ytm-rich-grid-renderer`, `ytm-feed-filter-chip-bar-renderer` | hiding the feed |
| Any page | `ytm-pivot-bar-renderer`, `ytm-pivot-bar-item-renderer` containing `pivot-w2w`, `pivot-subs`, `pivot-you`, `pivot-shorts` | bottom tabs, hiding Shorts |
| Channel | `ytm-single-column-browse-results-renderer` holding `.single-column-browse-results-tab-bar` with `yt-tab-group-shape`, and `.tab-content` with all but one `hidden` | channel tabs |
| Any page with Shorts | `ytm-reel-shelf-renderer`, `ytm-shorts-lockup-view-model`, `a[href^="/shorts/"]`, on a channel `yt-tab-shape[tab-title="Shorts"]` | hiding Shorts |
| Video page | `ytm-watch` | showing a video opened from a list |
| Watch page | `#movie_player` with `getVideoData`, `getPlayerState`, `unMute`; class `ad-showing` during ads | queue, fullscreen |
| Settings of a video | `bottom-sheet-container player-settings-menu`, `variable-speed-controller-view-model`, `.ytSpecBottomSheetLayoutContentWrapper` with a `max-height`, `ytw-scrim button` | speeds above 2x, repeat a part, frame by frame, sleep timer, copy link |
| Menu of a channel | `.bottom-sheet-menu-item` with a link to Help, `externalId` in the page, playlists starting with `UULF` | Play all |
| Search results | `.search-filter-icon`, the codes in `sp`, `after:` and `before:` in the search words, a `navigate` event | search filters |
| Watch page | `ytm-mobile-topbar-renderer`, `.player-container`, `ytm-app`, `ytm-engagement-panel` | video at the very top, comments right under it |
| Watch page | `#player-container-id` | fullscreen, swipes, miniplayer |
| Watch page | `[section-identifier="related-items"]` | hiding suggestions |
| Player controls showing | `button.ytwAutonavToggleButtonHost[aria-pressed]` | autoplay off |
| Player controls showing | `.player-controls-middle-core-buttons`, `.player-middle-controls-prev-next-button` (next is last), their `aria-disabled` and `icon-disable` | previous and next follow the queue, greying out |
| Player controls showing | `#player-control-overlay.fadein`, `.player-controls-background`, `player-middle-controls`, and the `mweb_enable_click_to_play_pause` flag in `ytcfg` | only the play button pauses, double tap beside it |
| Under the video | `.ytCompactifyVideoActionBarViewModelActionButtons`, `yt-overflow-menu-button-view-model`, `.ytCompactifyVideoActionBarViewModelUnmeasured` (only while measuring) | download button, tappable buttons |
| Under the video | `ytm-slim-video-metadata-section-renderer`, `button[aria-label="More actions"]` | queue from the watch page |
| Video card | `button[aria-label="Action menu"]`, a `/watch?` link, `h3` or `h4` | queue from a card |
| Card menu open | `bottom-sheet-container .bottom-sheet-media-menu-item`, `button.menu-item-button`, `c3-icon`, `.ytAttributedStringHost` | queue rows |
| Watch menu open | `bottom-sheet-container yt-list-view-model` | queue rows |
| Any menu open | `.ytSpecBottomSheetLayoutHost`, `.ytSpecBottomSheetLayoutContentWrapper`, `ytw-scrim`, `.ytWebScrimHostBottomSheet` | menu slide and height |
| Comments or description open | `.engagement-panel-section-list-background`, `.engagement-panel-section-list-header .close-button button`, `.ytVideoTitleHeaderViewModelHeaderButton button` | panel slide |
| Playlist video | `ytm-playlist-panel-entry-point button`, `.playlist-entrypoint-background-protection`, `.playlist-engagement-panel-header-close-button button` | playlist bar |
| Playlist page | `.mobile-topbar-back-arrow` | back slide |
| Video cards | an `img` with the video's ID in its address, near the link | thumbnail moving into the player |
| Colors | reds in the site's stylesheets, `path[fill="#FF0033"]` and `lottie-component` | the theme color in place of red |
| You tab | `ytm-browse ytm-tab-renderer` | theme color row |
| Opening animation | `.topbar-button-search-button` | knowing that Home has loaded |
| Player | `getVideoData()` on `#movie_player`, class `ad-showing` | last video on Home |
| History row | `ytInitialData` in `/feed/library`: the `horizontalShelfViewModel` whose header links to `/feed/history`, its `lockupViewModel` items, `startPercent` | last video on Home |
| Opening a channel | event `navigate` with `webPageType` `WEB_PAGE_TYPE_CHANNEL` | channel in the page under the video |
| Page change | events `state-navigatestart`, `state-navigateend` | slides, queue, going back to a list |
| End of video | `.ytp-endscreen-content`, `.ytp-ce-element`, `.ytp-autonav-endscreen` | hiding end suggestions |
| Signed out header | `.mobile-topbar-header-sign-in-button` | hiding "Open App" |
| Fullscreen | `ytm-fullscreen-related-videos-entry-point-view-model` or `.fullscreen-more-videos-endpoint`, `[class*="ytFullscreenVideoRecommendations"]`, `ytm-endscreen-video-renderer` | hiding "More videos" |

The `aria-label` entries are in English, so they also fail for an account in another language.

## Full check (simulator)

| Feature | Do | Expect |
|---|---|---|
| Home | Open the app | Logo and search field, no feed |
| Opening animation | Close the app fully and open it, then again in airplane mode | The logo flattens into a gray bar with a triangle on its left, with no jump, flash or gray boxes. Blue fills it from the left, nearly to the end from the second start on. The bar snaps shut the moment Home is there, which can be tapped right away. Offline it goes away after about 10 seconds |
| Colors | Look at the logo, the seek bar, watched bars on thumbnails, a live badge, then like a video and subscribe | The theme color and no red anywhere but error labels, age ratings and pictures |
| Theme color | At the end of the You tab, choose each color, then look at Home, a video, the queue bar and the miniplayer. Close the app fully and open it | Everything changes at once, without loading again, and so does the icon on the Home Screen, with a message from iOS. The choice is kept. As the app opens, the logo is in the color of `Theme.initial` for a moment, since iOS allows one launch screen only |
| Status bar | Look at home, search and a video page, then fullscreen | No line between it and the page. Fullscreen is black around the video |
| Shorts | Search a popular topic, then open a channel that makes Shorts | No Shorts shelf, tab or result, and no Shorts tab on the channel. Tap each of its tabs: the white line is right under it |
| Suggestions | Open a video, scroll down | Comments, no suggested videos |
| Autoplay | Let a short video end, queue empty | It stays on that video |
| Buttons under video | Open a video, tap the three dots | Menu opens, download button present |
| Buttons on a small phone | On a 375 wide phone, signed in, open a video of a channel you follow | The buttons are evenly spaced, with a gap after Subscribed |
| Progress line | Play a video, tap it, wait, then go fullscreen, leave it again and swipe the video down | A thin white line along the bottom of the video while the controls are hidden, none with them, in fullscreen or under an ad's own |
| Pulling a panel down | Open the description, then long comments. Pull down on the text a little, then further. Scroll down and pull again | It follows the finger, springs back from a short pull and closes from a long or quick one. Scrolled down, it scrolls |
| Search suggestions | Signed in, tap search, remove an earlier search, then type a few letters | White rows with a clock before earlier searches and a magnifying glass before the rest. The cross removes one, the arrow puts one in the field |
| Keyboard | Tap search and type, then drag the suggestions. Tap Add a comment under a video, then scroll the comments | No bar with arrows and a tick above the keyboard. Scrolling puts the keyboard away and leaves the suggestions |
| Queue from a card | Three dots, Play next and Add to queue | Play next goes first, "Next:" bar shows |
| Queue from watch page | Three dots under the video | Both queue rows are there |
| Queue list | Tap the bar, drag a row by its handle, remove one, pick one | Order and list update, current video highlighted, pick plays with sound |
| Queue advance | Let the video end | Next queued video plays with sound, both stay in the list |
| Previous and next | Show the controls, tap each | They move through the queue |
| Queue in fullscreen | In fullscreen, tap next, then leave fullscreen | It stays fullscreen on the new video, and the page is not dimmed afterwards |
| Nothing next | Empty queue, or last video in it | Next is greyed out, bar says "End of queue" |
| Queue survives | Restart the app | Same queue |
| Clear | Tap Clear in the list | List and bar go away |
| Fullscreen | Button, double tap, gear, rotate | Fills the screen, skips 10 s, menu stays in fullscreen |
| Taps | With the controls showing, tap just beside the play button, then the button | The first only hides the controls, the button pauses |
| Double tap | Double tap just left, then just right of the middle, upright and in fullscreen | It skips back, then forward, and never pauses or changes video |
| Quick skips | At 1080p, double tap back, then forward | It carries on at once with no pause. It can land a few seconds off 10, on the nearest complete picture |
| Fullscreen swipes | Swipe the video left or right, then again in fullscreen | It enters, then leaves fullscreen. Holding for 2x speed and drifting does not |
| Progress bar | Go in and out of fullscreen, then drag the bar | It lands where the finger is |
| Swipes | Down on the video, then up | Miniplayer, then picture-in-picture |
| Miniplayer | Browse, tap it, close it | Keeps playing, expands, closes |
| Background | Leave the app while playing | Audio continues |
| Paused, then left | Pause a video and leave the app at once | It stays paused |
| Swiping back without a picture | Open a video from a channel, swipe it down, close it, then swipe back from the left edge | Dark behind the page until the one before appears, never white |
| Swipe on the buttons | Show the controls, swipe down from the play button, then tap it with a finger that slides a little | Miniplayer without the page's own controls, then play |
| Paused miniplayer | Pause a video, swipe it down | The button shows play, then follows the video |
| List kept under a video | Scroll results down, open a video, then swipe it down, or swipe from the left edge | The list is where it was left |
| Quick video start | Tap a video in a list, or next in the queue | It usually plays in about half a second. Around two seconds means the site stopped taking the `navigate` event in `Open.js` and the reload took over |
| Sound on a quick tap | Open a video, go back within two seconds and tap another right away | It plays with sound, with no "tap to unmute" |
| Shorts | Open a Short, for example from history | It opens as an ordinary video, with sound and without a reload |
| Under the miniplayer | Search, open a video, wait, swipe it down | The results are already there, no reload |
| Reopened miniplayer | Swipe down, go to You, tap the miniplayer, swipe down | Back on You, as it was left |
| Dropped tabs | Scroll a list in one tab, open a video from another, wait five seconds, swipe it down and go back to the first tab | The list is there at once, where it was left. For a second or two it is a picture that ignores taps, then it works, with no jump |
| Swiping to the miniplayer | Swipe the video down slowly, let go early, then again further, then flick it | Video and page follow the finger. Let go early it springs back, otherwise it shrinks into the corner |
| Opening a video | Tap a video in search, a channel, a playlist and history, then go back and quickly tap another | Its thumbnail moves up into the player and stays until the video plays. The list fades, with no flash of another page |
| Back to a list | Scroll far down search results, open a channel from there, swipe back | The same video is where it was on screen. Very far down, a spinner shows for a second or two first |
| Last video on Home | Signed in, watch a few minutes of a video, close it and tap its card on Home. Then watch part of one on another device and return to the app. Then watch one to its end | The card shows the first video of the You page's history that is not a Short, within a second or two, and carries on where it stopped. A blue line on its picture is as long as on the You page. After the end the card is gone |
| Channel from a video | Tap the channel's picture, then a commenter's, and reopen the video each time | The channel opens with the video still playing in the corner. No flash of the list before it |
| Moving the miniplayer | Drag it, let go in the middle, throw it, then open it and swipe it down again | It moves at once and goes to the nearest corner, clear of the tab bar and the screen's edges. The swipe down lands in the bottom right corner again |
| Miniplayer size | Double tap it, twice. Try a 16:9 video and a wide film, part of the way in | As wide as the screen, then small again, with no black bars. A blue line along the bottom shows how far the video is |
| Return from picture-in-picture | Swipe up to float the video, then reopen the app | The video is back in the player and still playing |
| Tabs | Tap each tab | Switches at once with a short rise |
| Slides | Open a menu, comments, a playlist, search results, then back | Each slides in and out |
| Channel tabs | On a channel scroll a little, tap each tab, scroll far down, tap two others and return to the first, then swipe back once | The header stays where it is, a spinner shows under the tabs, the row of tabs stays at the top of the screen further down, and each tab is where it was left. The swipe leaves the channel |
| Swiping between channel tabs | On a channel with a For You row, swipe across the list to each tab and back, first with the header showing, then far down. Swipe on For You too, and right on Home. Go back to the channel from a playlist and swipe from the right edge. Swipe back from the left edge | The list follows the finger and a short swipe springs back. A new tab brings a spinner, an opened one a picture that turns into the list without a jump, and the row of tabs never blinks. For You only scrolls itself, Home has nothing to its left, the right edge goes to the next tab, and one swipe back leaves the channel |
| Posts and Search on a channel | On a channel with picture posts, such as Harry Mack, tap Playlists, swipe on to Search and all the way back to Home. On Posts swipe on the pictures, then on the text | The pictures only scroll themselves, the text changes the tab. Search opens and can be left again. Only the chosen tab has a line under it, which moves there once without hopping back |
| Pull to refresh | Pull Subscriptions, You, search results, a playlist and a channel's Videos tab down from the top and let go. Then pull a little only, pull with the search field open, pull with a video in the miniplayer, and swipe back from a refreshed channel | A spinner under the bar, which stays in place, then the fresh list after a few seconds with the same tab chosen. A little pull springs back, the open search field does not refresh, the miniplayer stays, and back goes to the page before |
| Bottom bar while scrolling | Scroll Subscriptions down, tap a video where the bar was, swipe it down to the miniplayer, go to You and back, close the miniplayer, scroll up | The bar goes away along with the one at the top and both come back on scrolling up. With the miniplayer, and on every other page, it stays |
| Hiding the miniplayer | Push or flick the miniplayer off the right side, tap the strip that stays. Push it off again and pull it back. Do the same on the left, and change tabs meanwhile | Only a gray strip with an arrow stays at the side, and the video plays on. A tap or a pull brings it back to its corner. Thrown across from the other side, it stops in the corner |
| Leaving fullscreen with the button | Go fullscreen with the button, by swiping sideways and by turning the phone, and each time tap the button to leave | It leaves every time, and shows arrows pointing inward before. The time, the progress bar and the button are above the row with like and share |
| Swiping down in fullscreen | Go fullscreen and swipe down, then sideways. Swipe down once more on the upright video | The first does nothing, the second leaves fullscreen, the third shrinks the video to the miniplayer |
| Title in fullscreen | Go fullscreen and tap the video. Play a queue on to its next video in fullscreen and tap again | The title and the channel are at the top left along with the controls, and change with the video. Not during ads |
| Rows in menus | Tap the gear on a video, and the three dots at the top of History and of a channel | No Copy Debug Info or Stats For Nerds in the first, no Open App in the others. Every other row is still there |
| Searching History | Open History from You, search for a video watched, then for something never watched, then tap the cross and the arrow | Only what matches is listed, or a line that there is nothing, with the words still in the field. The cross brings back the whole history and the arrow then goes to You |
| Sharing a link | Share a video from another app to MeTube with MeTube closed, then another while that one plays, one with a start time, a channel, and a link that is not YouTube's | Each opens, at its start time. The channel opens with the video in the miniplayer. The last says it is not a YouTube link |
| Links in Safari | With the extension on and allowed for YouTube, open a YouTube link in Safari, tap Open, go back to Safari and tap around on YouTube there | Safari asks, and the video opens in MeTube. Moving around on YouTube in Safari asks nothing |
| Holding a video | Hold a video's picture and its title in History, on a channel and in search results, scroll slowly with a finger on one, hold the playing video, then hold a comment | Its menu opens with a tap of the phone and stays open on letting go, without text being selected. Scrolling opens nothing, the playing video speeds up, and the comment's text can be selected |
| Queue bar under panels | With something in the queue, open the comments and the description of a video, and close them again | The blue bar is away while either is open, and back after |
| Name in the top bar | Open a channel and History, and scroll each down and back up | The bar has no name until the large one has gone under it, and loses it again at the top |
| Comments | Open the comments of a video, tap the three dots of one and Show more replies | The time comes right after the name, the dots are level with them and open their menu, and there are no large gaps |
| Names of the tabs | Tap each tab, waiting three seconds in between | Icons only, except that the tab tapped shows its name for a moment. The icons stay in the middle of the bar |
| Faster speeds | In the settings of a video open Speed and choose 3x. Hold the video for 2x and let go, open Speed again, then choose 1.25x | It plays three times as fast, also after holding, and both menus say 3x. Choosing one of the others takes over |
| Repeat a part | In the settings tap Repeat a part, then Set start and, a little later, Set end. Go fullscreen, shrink it to the miniplayer, and tap the cross | It jumps back to the start each time it gets to the end. The times show along with the controls |
| Frame by frame | In the settings tap Frame by frame, then the arrows on the paused video, in fullscreen too | Each tap moves it by one picture. The arrows are gone while it plays and in the miniplayer |
| Sleep timer | In the settings set it to 10 minutes and look again. Set it to End of video and skip to the last seconds, with a video waiting in the queue | The time left is shown. The video pauses, and the next one does not start |
| Copying a link at the current time | In the settings tap Copy link at this time and paste it elsewhere | The link opens the video at that time |
| Play all of a channel | On a channel tap the three dots, then Play all, and Play all once more. Swipe the video down and go back | A playlist called Videos opens with every video, newest first and without Shorts, and the arrow leads back to the channel |
| Search filters | Search, tap the filter button in the search field, choose a length, a date and a feature, and apply. Open it again, clear, set two dates, and apply | The results fit, the button is blue, and the panel shows what was chosen. With two dates, only videos from between them come up |
| Back arrow | Search, open a channel, swipe to another of its tabs, tap the arrow twice. Open History from You and tap the arrow. Tap the logo on You | The arrow goes back one page each time, with the page sliding off. The logo is only on Home, Subscriptions and You, and goes to the Home tab |
| Unavailable videos in a playlist | Open a playlist with private or deleted videos and scroll to its end | No gray rows, and a line at the end that says they are hidden |
| Pictures of steps back | From a search open a channel, scroll, open one of its playlists, switch tabs, watch a video for 5 seconds, swipe it down, return to the first tab, swipe back twice | Each page slides in from a picture of how it was left, never white, then settles at the same place |
| Playlist | Open a playlist video, tap its "Next" bar | List opens |
| Download | Tap the download button | Video pauses, asks for the YouTube app |

## Needs a person, on the phone

- Lock the phone while a video plays: audio continues.
- Signed in: subscriptions, library, watch later, menus and comments.
- Picture-in-picture actually floats over other apps.
- Animations feel right.
