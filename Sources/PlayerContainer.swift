import UIKit.UIGestureRecognizerSubclass
import WebKit

/// Holds the page on screen, the other tabs' pages loaded behind it and, while browsing with a
/// video playing, the miniplayer over it.
/// Leaving a video's page ends its player, so the miniplayer is that page's own web view,
/// cropped to the video, with a second web view taking its place underneath.
final class PlayerContainer: UIView {
    private(set) var main: PageView {
        didSet {
            // The bar follows whichever page is now in front.
            main.evaluateJavaScript("window.tubeReport?.()")
            readLast()
            follow()
        }
    }
    private var mainObservation: NSKeyValueObservation?
    /// The tab a video was reopened over, which swiping it down again goes back to.
    private var returnTab: String?
    private var mini: MiniPlayer? {
        didSet { moveTabs() }
    }
    /// Follows every finger, for the page to hand a swipe down on its video over to.
    private lazy var swipe = PromptPan(target: self, action: #selector(followSwipe))
    /// How far the finger had gone when the page handed it over, while such a swipe lasts.
    private var handedOver: CGFloat?
    /// Dims the page behind, and holds a picture of the video's page that goes down with the video.
    private var curtain: UIView?
    /// The tab `main` belongs to, and the pages of the others.
    private var tab = "/" {
        didSet { tabBar.selected = tab }
    }
    private let tabBar = TabBar()
    private var isReading = false {
        didSet { moveTabs() }
    }
    private let cover = Opening()
    /// Loaded pages out of sight. While `main` shows a video, the current tab's entry is the page
    /// that led to it, ready for the video to be swiped down.
    private var parked: [String: (webView: PageView, since: Date)] = [:]
    /// What is left of a tab's page that was dropped to free the 150 MB or more each one takes.
    private struct Shelved {
        let state: Any?
        let trail: [Int: PageView.Step]
        let place: [String: Any]
        let picture: Data
    }
    private var shelf: [String: Shelved] = [:]
    private var tidying: DispatchWorkItem?
    /// A page loaded ahead, for a video tapped in a list to open in.
    private var spare: PageView?
    private var opening: NSKeyValueObservation?
    /// A link from another app that is still to be opened.
    private var link: YouTubeLink?
    private var flight: Flight?
    /// The pages videos opened in that way, over the list they were tapped in.
    private let overLists = NSHashTable<PageView>.weakObjects()
    private let home: URL
    private var pageObservation: NSKeyValueObservation?
    private var goingBack = false
    private let makeWebView: (URL?) -> PageView

    var webViews: [PageView] {
        [main] + parked.values.map(\.webView) + (mini.map { [$0.webView] } ?? []) + (spare.map { [$0] } ?? [])
    }

    init(home: URL, makeWebView: @escaping (URL?) -> PageView) {
        self.home = home
        self.makeWebView = makeWebView
        main = makeWebView(home)
        super.init(frame: .zero)
        backgroundColor = YouTubeView.pageColor
        addSubview(main)
        addSubview(tabBar)
        addSubview(cover)
        awaitHome()
        follow()
        tabBar.onTap = { [weak self] path in
            self?.main.callAsyncJavaScript("window.tubeTap?.(path)", arguments: ["path": path], in: nil, in: .page)
        }
        preload()
        stock()
        let edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(dragBack))
        edge.edges = .left
        addGestureRecognizer(edge)
        swipe.maximumNumberOfTouches = 1
        swipe.cancelsTouchesInView = false
        swipe.delaysTouchesEnded = false
        swipe.delegate = self
        addGestureRecognizer(swipe)
    }

    required init?(coder: NSCoder) { fatalError() }

    override func layoutSubviews() {
        super.layoutSubviews()
        // Turned sideways, the video is somewhere else.
        if bounds.width > bounds.height { flight?.end() }
        main.frame = bounds
        cover.frame = bounds
        parked.values.forEach { $0.webView.frame = bounds }
        spare?.frame = bounds
        let height = tabBar.sizeThatFits(bounds.size).height
        // Not its frame, as it may be moved off the screen.
        tabBar.bounds.size = CGSize(width: bounds.width, height: height)
        tabBar.center = CGPoint(x: bounds.midX, y: bounds.height - height / 2)
    }

    func matchTheme() { mini?.matchTheme() }

    /// Lifts the opening animation once Home has loaded, or after a while without it, as offline.
    private func awaitHome(tries: Int = 300) {
        main.evaluateJavaScript("window.tubeHomeReady?.()") { [weak self] result, _ in
            guard let self else { return }
            let isReady = result as? Bool == true
            if isReady || tries == 0 || !([nil, "", "/"].contains(main.url?.path)) {
                cover.end(homeIsReady: isReady)
                readLast()
            } else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.033) { [weak self] in self?.awaitHome(tries: tries - 1) }
            }
        }
    }

    /// Has Home, if that is what is showing, look up the video last watched.
    func readLast() {
        main.evaluateJavaScript("window.tubeReadLast?.(); 0")
    }

    func showTabs(_ paths: [String]) {
        tabBar.show(paths)
    }

    /// Whether the page has put the bar at its top away, and with it the one at the bottom.
    func setReading(_ isReading: Bool) {
        self.isReading = isReading
    }

    /// The miniplayer rests on the bar, which would leave a gap.
    private func moveTabs() {
        tabBar.isAway = isReading && mini == nil
    }

    func select(tab path: String) {
        guard path != tab else {
            main.evaluateJavaScript("window.tubeReselect?.()")
            return
        }
        returnTab = nil
        flight?.end()
        main.setAllMediaPlaybackSuspended(true)
        park(main, in: tab)
        // Set before `main`, whose observer acts on the current tab's entry.
        tab = path
        var picture: UIView?
        if let kept = parked.removeValue(forKey: path) {
            main = kept.webView
            main.setAllMediaPlaybackSuspended(false)
            // A page left for long would show old videos.
            if Date().timeIntervalSince(kept.since) > 15 * 60 { main.reload() }
        } else if let back = unshelve(path) {
            main = back.page
            picture = back.picture
        } else {
            main = page(for: path)
            insertSubview(main, at: 0)
            main.frame = bounds
        }
        if mini != nil { watchForNewVideo() }
        // The page takes the animation's first step before coming forward, so it never shows in place.
        let page = main
        page.callAsyncJavaScript("await window.tubeRise?.()", in: nil, in: .page) { [weak self] _ in
            if let self, page === main {
                bringSubviewToFront(page)
                bringSubviewToFront(tabBar)
                if let mini { bringSubviewToFront(mini) }
                // The page has nothing to raise yet, so its picture does it instead.
                if let picture {
                    picture.transform = CGAffineTransform(translationX: 0, y: 48)
                    picture.alpha = 0
                    UIView.animate(withDuration: 0.25, delay: 0, options: .curveEaseOut) {
                        picture.transform = .identity
                        picture.alpha = 1
                    }
                }
            }
            // Played even after another switch, or the page would be left invisible.
            page.evaluateJavaScript("window.tubePlay?.(); window.tubeReport?.()")
        }
    }

    /// The site swaps a page for the one before at once, so a picture of it slides off instead,
    /// as screens do in the YouTube app.
    func goBack() {
        // Its own history leads to the spare's empty start, not to the list it covers.
        if coversList {
            uncoverList()
            return
        }
        guard !goingBack else { return }
        goingBack = true
        let page = main
        page.takeSnapshot(with: nil) { [weak self] image, _ in
            guard let self else { return }
            let picture = UIImageView(image: image)
            picture.frame = page.frame
            picture.layer.shadowOpacity = 0.5
            picture.layer.shadowRadius = 10
            insertSubview(picture, aboveSubview: page)
            page.callAsyncJavaScript("await window.tubeBack?.()", in: nil, in: .page) { [weak self] _ in
                UIView.animate(withDuration: 0.3, delay: 0, options: .curveEaseOut) {
                    picture.transform = CGAffineTransform(translationX: picture.bounds.width, y: 0)
                } completion: { _ in
                    picture.removeFromSuperview()
                    self?.goingBack = false
                }
            }
        }
    }

    /// Drops the other tabs' pages, which belong to whoever was signed in when they loaded.
    func forgetTabs() {
        parked.values.forEach { discard($0.webView) }
        parked = [:]
        shelf = [:]
        main.trail = [:]
        spare.map(discard)
        spare = nil
        stock()
    }

    /// Opens a link from another app, once the app has started far enough for it.
    func open(_ link: YouTubeLink) {
        let isWaiting = self.link != nil
        self.link = link
        if !isWaiting { openLink() }
    }

    private func openLink(tries: Int = 80) {
        guard let link else { return }
        let isWatching = main.url?.path == "/watch"
        let isSettled = opening == nil && curtain == nil && cover.superview == nil
        let isReady = link.video == nil ? bounds.height > bounds.width : isWatching || spare?.isLoading == false
        guard tries == 0 || (isSettled && isReady) else {
            // Anything but a video needs the phone upright.
            if link.video == nil { main.evaluateJavaScript("window.tubeRotate?.(false)") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.openLink(tries: tries - 1) }
            return
        }
        self.link = nil
        if let video = link.video {
            if isWatching {
                // The video that was playing stays one step back.
                if YouTubeLink(main.url)?.video != video { openInPlace(link.path) }
            } else {
                open(link.path, thumbnail: .zero, image: nil, isLink: true)
            }
            return
        }
        guard let url = URL(string: link.path, relativeTo: home) else { return }
        guard isWatching else {
            main.load(URLRequest(url: url))
            return
        }
        main.evaluateJavaScript("""
            (() => {
                const { x, y, width, height } = document.getElementById('player-container-id').getBoundingClientRect();
                return [x, y, width, height];
            })()
            """) { [weak self] result, _ in
            guard let self else { return }
            guard let side = result as? [Double], side.count == 4, side[3] > 0 else {
                main.load(URLRequest(url: url))
                return
            }
            visit(link.path, detail: "", video: CGRect(x: side[0], y: side[1], width: side[2], height: side[3]))
        }
    }

    /// Opens a tapped video over the page it was tapped in, which is left untouched.
    /// `thumbnail` is where its picture is in that page.
    func open(_ href: String, thumbnail: CGRect, image: URL?, isLink: Bool = false) {
        guard opening == nil else { return }
        let id = { (address: URL?) in
            address.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: true) }?
                .queryItems?.first { $0.name == "v" }?.value
        }
        // Already in the corner, it only needs to grow back.
        if let mini, let playing = id(mini.webView.url), playing == id(URL(string: href, relativeTo: home)) {
            if mini.isUserInteractionEnabled { expand() }
            return
        }
        flight?.end()
        flight = Flight(from: thumbnail, image: image, of: main, into: self, under: tabBar)
        flight?.onCovered = { [weak self] in self?.bringBackTabs() }
        let link = isLink ? href : nil
        guard let page = spare, !page.isLoading else {
            openInPlace(link)
            return
        }
        spare = nil
        page.setAllMediaPlaybackSuspended(false)
        let give = { [weak self] in
            guard let self, opening != nil else { return }
            opening = nil
            discard(page)
            openInPlace(link)
            stock()
        }
        opening = page.observe(\.url) { [weak self] _, _ in
            MainActor.assumeIsolated {
                if page.url?.path == "/watch" { self?.cover(with: page) }
            }
        }
        page.callAsyncJavaScript("return window.tubeOpen?.(href) ?? false", arguments: ["href": href],
                                 in: nil, in: .page) { result in
            if (try? result.get()) as? Bool != true { give() }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { if page.url?.path != "/watch" { give() } }
    }

    private func cover(with page: PageView) {
        guard opening != nil else { return }
        opening = nil
        close()
        main.setAllMediaPlaybackSuspended(true)
        park(main, in: tab)
        overLists.add(page)
        page.frame = bounds
        if let flight {
            // Behind the list at first, as it still shows its own start page.
            insertSubview(page, belowSubview: main)
            flight.onCovered = { [weak self, weak flight] in
                guard let self else { return }
                if let flight, main === page { insertSubview(page, belowSubview: flight.backdrop) }
                bringBackTabs()
            }
            main = page
            land(flight, on: page)
        } else {
            page.transform = CGAffineTransform(translationX: 0, y: bounds.height)
            insertSubview(page, belowSubview: tabBar)
            // Both stay in view while one slides over the other.
            main = page
            UIView.animate(withDuration: 0.3, delay: 0, options: .curveEaseOut) { page.transform = .identity }
        }
    }

    /// Opens the tapped video, or the one a link leads to, in the page that is showing.
    private func openInPlace(_ link: String? = nil) {
        main.callAsyncJavaScript("window.tubeOpenHere?.(link)", arguments: ["link": link ?? ""], in: nil, in: .page)
        if let flight { land(flight, on: main) }
    }

    /// The flight fades the bar out. Whether there is one after it is up to the page.
    private func bringBackTabs() {
        showTabs([])
        tabBar.alpha = 1
        main.evaluateJavaScript("window.tubeReport?.()")
    }

    private func land(_ flight: Flight, on page: PageView) {
        page.callAsyncJavaScript("await window.tubeShown?.()", in: nil, in: .page) { _ in
            flight.reveal()
            page.callAsyncJavaScript("await window.tubePlaying?.()", in: nil, in: .page) { _ in
                flight.end(slowly: true)
            }
        }
    }

    private func stock() {
        guard spare == nil else { return }
        let page = makeWebView(home)
        page.setAllMediaPlaybackSuspended(true)
        page.frame = bounds
        insertSubview(page, at: 0)
        spare = page
    }

    private func tidySoon(after delay: TimeInterval) {
        tidying?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.tidy() }
        tidying = work
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: work)
    }

    /// Keeps only the pages likely to be needed next while a video is open. Each is a full copy of
    /// the site, and with all of them iOS soon ends the app once it is left.
    private func tidy() {
        guard opening == nil, curtain == nil, bounds.height > bounds.width else { return tidySoon(after: 1) }
        let watching = main.url?.path == "/watch"
        if watching {
            // Only a list opens videos in it.
            spare.map(discard)
            spare = nil
        } else {
            stock()
        }
        guard watching || mini != nil else { return }
        // The list under the video, or beside the miniplayer the tab that was just left.
        let kept = watching ? [tab, returnTab] : [parked.max { $0.value.since < $1.value.since }?.key]
        for (path, entry) in parked where !kept.contains(path) { shelve(entry.webView, from: path) }
    }

    private func shelve(_ page: PageView, from path: String) {
        // Without a finished page there is no picture to show for it.
        guard !page.isLoading else { return tidySoon(after: 3) }
        guard page.url?.path != "/watch" else { return }
        page.callAsyncJavaScript("return window.tubePlace?.() ?? {}", in: nil, in: .page) { [weak self] result in
            page.takeSnapshot(with: nil) { image, _ in
                guard let self, self.parked[path]?.webView === page,
                      let place = (try? result.get()) as? [String: Any],
                      let picture = image?.jpegData(compressionQuality: 0.8) else { return }
                self.parked[path] = nil
                self.shelf[path] = Shelved(state: page.interactionState, trail: page.trail, place: place, picture: picture)
                self.discard(page)
            }
        }
    }

    /// Loads a dropped page again, under its picture until it looks the same.
    private func unshelve(_ path: String) -> (page: PageView, picture: UIView)? {
        guard let kept = shelf.removeValue(forKey: path) else { return nil }
        let page = makeWebView(nil)
        page.frame = bounds
        insertSubview(page, at: 0)
        page.interactionState = kept.state
        page.trail = kept.trail
        let picture = page.cover(with: UIImage(data: kept.picture))
        let lift = { [weak self, weak page] in
            guard !picture.isLifted else { return }
            picture.lift()
            if let self, page === main { readLast() }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 6, execute: lift)
        // Asked over and over instead of once, as a question that meets the page just as it
        // arrives is never answered.
        var hasAsked = false
        Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { [weak page] timer in
            MainActor.assumeIsolated {
                guard let page, !picture.isLifted, !hasAsked else { return timer.invalidate() }
                // The site loses anything begun before it has set itself up.
                page.evaluateJavaScript("!!document.querySelector('ytm-app > .page-container')") { isThere, _ in
                    guard isThere as? Bool == true, !hasAsked else { return }
                    hasAsked = true
                    page.callAsyncJavaScript("await window.tubeRestore(place)", arguments: ["place": kept.place],
                                             in: nil, in: .page) { _ in lift() }
                }
            }
        }
        return (page, picture)
    }

    private var coversList: Bool {
        overLists.contains(main) && main.url?.path == "/watch" && main.backForwardList.backList.count <= 1
            && parked[tab] != nil
    }

    override func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
        // Sideways, the video is fullscreen.
        !(gesture is UIScreenEdgePanGestureRecognizer) || (coversList && bounds.height > bounds.width)
    }

    @objc private func dragBack(_ gesture: UIScreenEdgePanGestureRecognizer) {
        let moved = max(0, gesture.translation(in: self).x)
        switch gesture.state {
        case .began:
            flight?.end()
            if let under = parked[tab]?.webView { insertSubview(under, belowSubview: main) }
        case .changed:
            main.transform = CGAffineTransform(translationX: moved, y: 0)
        case .ended where moved > bounds.width / 3 || gesture.velocity(in: self).x > 500:
            uncoverList()
        default:
            UIView.animate(withDuration: 0.2) { self.main.transform = .identity }
        }
    }

    private func uncoverList() {
        guard let under = parked[tab]?.webView else { return }
        flight?.end()
        let video = main
        insertSubview(under, belowSubview: video)
        UIView.animate(withDuration: 0.25, delay: 0, options: .curveEaseOut) {
            video.transform = CGAffineTransform(translationX: self.bounds.width, y: 0)
        } completion: { _ in
            guard video === self.main else { return }
            self.parked[self.tab] = nil
            under.setAllMediaPlaybackSuspended(false)
            self.returnTab = nil
            self.main = under
            self.discard(video)
        }
    }

    private func park(_ webView: PageView, in path: String) {
        if let old = parked[path], old.webView !== webView { discard(old.webView) }
        parked[path] = (webView, Date())
    }

    private func follow() {
        let page = main
        mainObservation = page.observe(\.url, options: .initial) { [weak self] _, _ in
            MainActor.assumeIsolated {
                guard let self, page === self.main, let path = page.url?.path else { return }
                // The web view's own swipe would go to the spare's empty start.
                page.allowsBackForwardNavigationGestures = !self.coversList
                guard path == "/watch" else {
                    // This page is now the one to come back to.
                    if let old = self.parked.removeValue(forKey: self.tab) { self.discard(old.webView) }
                    self.shelf[self.tab] = nil
                    self.returnTab = nil
                    self.tidySoon(after: 0.3)
                    return
                }
                // The video gets the phone to itself while it starts.
                self.tidySoon(after: 3)
                // Once `main` is settled, which it is not yet when this runs from its `didSet`.
                DispatchQueue.main.async { self.prepare(behind: page) }
            }
        }
    }

    /// Loads the page before the video ahead of time, so swiping down shows it at once.
    private func prepare(behind page: PageView) {
        guard page === main, page.url?.path == "/watch", parked[tab] == nil else { return }
        let under = unshelve(tab)?.page ?? browser(behind: page)
        under.setAllMediaPlaybackSuspended(true)
        under.frame = bounds
        insertSubview(under, belowSubview: page)
        park(under, in: tab)
        page.allowsBackForwardNavigationGestures = !coversList
    }

    private func preload() {
        for path in ["/feed/subscriptions", "/feed/library"] where path != tab && parked[path] == nil {
            let webView = page(for: path)
            webView.setAllMediaPlaybackSuspended(true)
            webView.frame = bounds
            insertSubview(webView, at: 0)
            parked[path] = (webView, Date())
        }
    }

    private func page(for path: String) -> PageView {
        makeWebView(URL(string: path, relativeTo: home))
    }

    /// Called as a swipe down on the video starts, which the video then follows.
    /// `video` is where the player sits within the web view.
    func minimize(video: CGRect) {
        guard mini == nil, video.width > 0, video.height > 0 else { return }
        flight?.end()
        let page = main
        let curtain = UIView(frame: bounds)
        if let picture = page.snapshotView(afterScreenUpdates: false) {
            // The video itself moves separately.
            let hole = UIView(frame: video)
            hole.backgroundColor = .black
            picture.addSubview(hole)
            curtain.addSubview(picture)
        }
        let player = MiniPlayer(webView: page, video: video, pageSize: bounds.size)
        player.tab = tab
        if let returnTab, parked[returnTab] != nil { tab = returnTab }
        returnTab = nil
        let kept = parked.removeValue(forKey: tab)?.webView ?? unshelve(tab)?.page
        let under = kept ?? browser(behind: page)
        under.setAllMediaPlaybackSuspended(false)
        under.frame = bounds
        // `page` has moved into the player by now, so the tab bar is what to stay under.
        insertSubview(under, belowSubview: tabBar)
        main = under

        player.onExpand = { [weak self] in self?.expand() }
        player.onClose = { [weak self] in self?.close() }
        mini = player
        self.curtain = curtain
        addSubview(curtain)
        addSubview(player)
        page.evaluateJavaScript("document.documentElement.toggleAttribute('data-tube-mini', true); window.tubePlayback?.()")
        // Clear of the tab bar.
        player.area = bounds.inset(by: UIEdgeInsets(top: safeAreaInsets.top + 8, left: 8,
                                                    bottom: safeAreaInsets.bottom + 56, right: 8))
        // Untouchable until it has arrived, as catching it halfway would leave it half shrunk.
        player.isUserInteractionEnabled = false
        watchForNewVideo()

        if swipe.state == .began || swipe.state == .changed {
            handedOver = swipe.moved.y
        } else {
            // A flick can be over before the page has reported it.
            settle(speed: 0)
        }
    }

    /// Opens a channel tapped on a video's page in the page under it, as the video shrinks into
    /// the corner. `detail` is the site's own description of where the tap leads.
    func visit(_ href: String, detail: String, video: CGRect) {
        minimize(video: video)
        // The list must not flash up before the channel's loading screen is over it.
        let cover = UIView(frame: bounds)
        cover.backgroundColor = YouTubeView.pageColor
        insertSubview(cover, aboveSubview: main)
        let uncover = {
            UIView.animate(withDuration: 0.15) { cover.alpha = 0 } completion: { _ in cover.removeFromSuperview() }
        }
        // Before it has loaded, the page has no site to hand this to.
        if main.isLoading, let url = URL(string: href, relativeTo: home) {
            main.load(URLRequest(url: url))
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3, execute: uncover)
            return
        }
        main.callAsyncJavaScript("""
            window.tubeVisit?.(href, detail);
            await new Promise(resolve => {
                requestAnimationFrame(() => requestAnimationFrame(resolve));
                setTimeout(resolve, 300);
            });
            """, arguments: ["href": href, "detail": detail], in: nil, in: .page) { _ in uncover() }
    }

    @objc private func followSwipe(_ gesture: PromptPan) {
        guard let handedOver, let mini else { return }
        // The distance covered before the page handed it over is caught up with gradually.
        let since = gesture.moved.y - handedOver
        let down = gesture.moved.y - handedOver * min(1, max(0, 1 - since / 80))
        let progress = min(1, max(0, down / mini.drop))
        switch gesture.state {
        case .began, .changed:
            shrink(to: progress)
        case .ended, .cancelled, .failed:
            self.handedOver = nil
            let speed = gesture.velocity(in: self).y
            if speed > 300 || (speed > -300 && progress > 0.3) {
                settle(speed: progress < 0.99 ? speed / (mini.drop * (1 - progress)) : 0)
            } else {
                expand()
            }
        default:
            break
        }
    }

    private func shrink(to progress: CGFloat) {
        guard let mini else { return }
        mini.shrink(to: progress)
        // The list it uncovers brightens, and only late does the page itself fade, since two
        // see-through pages of text over each other are a mess.
        curtain?.backgroundColor = .black.withAlphaComponent(0.6 * (1 - progress))
        curtain?.subviews.first?.transform = CGAffineTransform(translationX: 0, y: mini.drop * progress)
        curtain?.subviews.first?.alpha = 1 - min(1, max(0, progress * 2 - 0.8))
    }

    /// Takes the video the rest of the way down. `speed` is in shares of that distance a second.
    private func settle(speed: CGFloat) {
        guard let player = mini else { return }
        let spring = UISpringTimingParameters(dampingRatio: 1, initialVelocity: CGVector(dx: speed, dy: speed))
        let animator = UIViewPropertyAnimator(duration: 0.4, timingParameters: spring)
        animator.addAnimations { self.shrink(to: 1) }
        animator.addCompletion { _ in
            player.isUserInteractionEnabled = true
            player.settle()
            self.dropCurtain()
        }
        animator.startAnimation()
    }

    private func dropCurtain() {
        curtain?.removeFromSuperview()
        curtain = nil
    }

    private func watchForNewVideo() {
        // Picking another video while browsing replaces the one in the corner. The restored
        // history can pass through the video's own page first, which is not a pick.
        var browsing = false
        pageObservation = main.observe(\.url, options: .initial) { [weak self] webView, _ in
            MainActor.assumeIsolated {
                guard let path = webView.url?.path else { return }
                if path != "/watch" {
                    browsing = true
                } else if browsing {
                    self?.close()
                }
            }
        }
    }

    /// The web view to browse in: the page before the video, with the history leading to it,
    /// so that swiping back still works.
    private func browser(behind page: PageView) -> PageView {
        let home = URL(string: "https://m.youtube.com")!
        guard page.backForwardList.backList.contains(where: { $0.url.path != "/watch" }) else {
            return makeWebView(home)
        }
        let browser = makeWebView(nil)
        browser.interactionState = page.interactionState
        browser.trail = page.trail
        if let previous = browser.backForwardList.backList.last(where: { $0.url.path != "/watch" }) {
            browser.go(to: previous)
        } else {
            browser.load(URLRequest(url: home))
        }
        return browser
    }

    private func expand() {
        guard let player = mini else { return }
        pageObservation = nil
        player.webView.evaluateJavaScript("document.documentElement.toggleAttribute('data-tube-mini', false)")
        UIView.animate(withDuration: 0.3, delay: 0, options: .curveEaseInOut) {
            player.stop()
            self.shrink(to: 0)
        } completion: { _ in
            let browser = self.main
            // What was showing stays loaded under the video. The video goes back to the tab it
            // came from, which may not be the one showing.
            browser.setAllMediaPlaybackSuspended(true)
            self.park(browser, in: self.tab)
            if player.tab != self.tab {
                self.returnTab = self.tab
                self.tab = player.tab
            }
            self.main = player.webView
            self.main.transform = .identity
            self.main.isUserInteractionEnabled = true
            self.main.frame = self.bounds
            self.insertSubview(self.main, belowSubview: self.tabBar)
            self.mini = nil
            player.removeFromSuperview()
            self.dropCurtain()
        }
    }

    func showPlayback(of webView: WKWebView, paused: Bool, ratio: CGFloat, played: CGFloat) {
        guard let mini, mini.webView === webView else { return }
        mini.showPlayback(paused: paused, ratio: ratio, played: played)
    }

    private func close() {
        guard let player = mini else { return }
        pageObservation = nil
        mini = nil
        handedOver = nil
        dropCurtain()
        player.removeFromSuperview()
        discard(player.webView)
    }

    private func discard(_ webView: PageView) {
        webView.pauseAllMediaPlayback()
        webView.configuration.userContentController.removeAllScriptMessageHandlers()
        webView.removeFromSuperview()
        guard webView.url?.path == "/watch" else { return }
        // Kept a little longer, as a paused video tells YouTube where it stopped, which Home then asks for.
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            withExtendedLifetime(webView) { self?.readLast() }
        }
    }
}

extension PlayerContainer: UIGestureRecognizerDelegate {
    func gestureRecognizer(_ gesture: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { gesture === swipe }
}

private final class MiniPlayer: UIView {
    let webView: PageView
    var tab = "/"
    var onExpand: () -> Void = {}
    var onClose: () -> Void = {}
    private let video: CGRect
    /// The part of the screen it can be dragged around in.
    var area = CGRect.zero
    /// Its center when the drag under way began.
    private var dragStart = CGPoint.zero
    private var glide: UIViewPropertyAnimator?
    /// The part of the page that shows the video, at full size and then scaled down.
    private let screen = UIView()
    private let close = UIButton(type: .system)
    private let playPause = UIButton(type: .system)
    private let line = UIView()
    private var played: CGFloat = 0
    /// Width over height of the picture itself, which can leave black bars in the player.
    private var ratio: CGFloat
    /// The corner it rests in, and whether a double tap has made it as wide as its area.
    private var isRight = true
    private var isBottom = true
    private var isLarge = false
    /// Pushed off the side, with only a strip left to bring it back with.
    private var isTucked = false
    private static let strip: CGFloat = 32
    private let pageWidth: CGFloat
    private let handle = UIButton(type: .system)
    private let arrow = UIImageView()

    init(webView: PageView, video: CGRect, pageSize: CGSize) {
        self.webView = webView
        self.video = video
        pageWidth = pageSize.width
        ratio = video.width / video.height
        super.init(frame: video)
        clipsToBounds = true
        backgroundColor = .black

        screen.clipsToBounds = true
        screen.frame = CGRect(origin: .zero, size: video.size)
        // The page keeps its size, so it never lays itself out again while shrunk.
        webView.frame = CGRect(x: -video.minX, y: -video.minY, width: pageSize.width, height: pageSize.height)
        webView.isUserInteractionEnabled = false
        screen.addSubview(webView)
        addSubview(screen)

        set(close, icon: "xmark", label: "Close miniplayer") { [weak self] in self?.onClose() }
        set(playPause, icon: "pause.fill", label: "Play or pause") { [weak self] in self?.togglePlayback() }
        let drag = PromptPan(target: self, action: #selector(drag))
        drag.maximumNumberOfTouches = 1
        addGestureRecognizer(drag)
        let resize = UITapGestureRecognizer(target: self, action: #selector(resize))
        resize.numberOfTapsRequired = 2
        addGestureRecognizer(resize)
        let tap = UITapGestureRecognizer(target: self, action: #selector(expand))
        tap.require(toFail: resize)
        addGestureRecognizer(tap)
        matchTheme()
        line.alpha = 0
        addSubview(line)
        handle.backgroundColor = UIColor(white: 0.25, alpha: 1)
        arrow.tintColor = .white
        arrow.bounds.size = CGSize(width: 14, height: 36)
        arrow.contentMode = .center
        handle.addSubview(arrow)
        handle.accessibilityLabel = "Show miniplayer"
        handle.alpha = 0
        handle.addAction(UIAction { [weak self] _ in
            self?.isTucked = false
            self?.settle()
        }, for: .touchUpInside)
        addSubview(handle)
    }

    required init?(coder: NSCoder) { fatalError() }

    func matchTheme() { line.backgroundColor = Theme.current.light }

    /// The part of the player the picture fills.
    private var picture: CGSize {
        ratio > video.width / video.height ? CGSize(width: video.width, height: video.width / ratio)
            : CGSize(width: video.height * ratio, height: video.height)
    }
    /// Where it rests, which starts out as the bottom right corner of `area`.
    private var corner: CGRect {
        // No taller than wide, or an upright video would cover most of the page.
        let width = (isLarge ? area.width : 192) * min(1, picture.width / picture.height)
        let height = width * picture.height / picture.width
        let x = isTucked ? (isRight ? pageWidth - Self.strip : Self.strip - width)
            : (isRight ? area.maxX - width : area.minX)
        return CGRect(x: x, y: isBottom ? area.maxY - height : area.minY,
                      width: width, height: height)
    }
    /// How far down that is.
    var drop: CGFloat { corner.minY - video.minY }

    /// From 0, over the video on its page, to 1, in the corner. Its top moves evenly in between.
    func shrink(to progress: CGFloat) {
        let between = { (from: CGFloat, to: CGFloat) in from + (to - from) * progress }
        frame = CGRect(x: between(video.minX, corner.minX), y: between(video.minY, corner.minY),
                       width: between(video.width, corner.width), height: between(video.height, corner.height))
        // The bars around the picture are cut off along the way.
        let scale = bounds.width / between(video.width, picture.width)
        screen.transform = CGAffineTransform(scaleX: scale, y: scale)
        screen.center = CGPoint(x: bounds.midX, y: bounds.midY)
        layer.cornerRadius = 10 * progress
        close.frame = CGRect(x: bounds.width - 36, y: 4, width: 32, height: 32)
        playPause.frame = CGRect(x: 4, y: 4, width: 32, height: 32)
        // Only once it is nearly there.
        close.alpha = max(0, progress * 4 - 3)
        playPause.alpha = close.alpha
        line.alpha = close.alpha
        placeLine()
        cover()
    }

    /// Turns into a plain strip the further it is off the side.
    private func cover() {
        let hidden = max(frame.maxX - pageWidth, -frame.minX)
        let share = hidden / max(1, bounds.width - Self.strip)
        handle.alpha = min(1, max(0, share * 2 - 1))
        handle.frame = bounds
        let isOffRight = center.x > pageWidth / 2
        arrow.image = UIImage(systemName: isOffRight ? "chevron.compact.left" : "chevron.compact.right",
                              withConfiguration: UIImage.SymbolConfiguration(pointSize: 24))
        // In the middle of the strip that stays on screen.
        let aside = (bounds.width - Self.strip) / 2
        arrow.center = CGPoint(x: bounds.midX + (isOffRight ? -aside : aside), y: bounds.midY)
    }

    private func placeLine() {
        line.frame = CGRect(x: 0, y: bounds.height - 2, width: bounds.width * played, height: 2)
    }

    /// Moves to where it rests, `speed` being how fast a finger let it go.
    func settle(speed: CGPoint = .zero) {
        let end = corner
        guard frame != end else { return }
        glide?.stopAnimation(true)
        // The spring takes speed as a share of the distance left.
        let share = { (speed: CGFloat, distance: CGFloat) in abs(distance) < 1 ? 0 : speed / distance }
        let spring = UISpringTimingParameters(dampingRatio: 1, initialVelocity: CGVector(
            dx: share(speed.x, end.midX - center.x), dy: share(speed.y, end.midY - center.y)))
        let glide = UIViewPropertyAnimator(duration: 0.4, timingParameters: spring)
        glide.addAnimations { self.shrink(to: 1) }
        glide.startAnimation()
        self.glide = glide
    }

    private func inside(_ center: CGPoint) -> CGPoint {
        let reach = area.insetBy(dx: bounds.width / 2, dy: bounds.height / 2)
        return CGPoint(x: min(max(center.x, reach.minX), reach.maxX), y: min(max(center.y, reach.minY), reach.maxY))
    }

    /// Past the top or bottom of its area it follows the finger less and less, instead of hitting a
    /// wall. It can leave by the sides.
    private func resisting(_ center: CGPoint) -> CGPoint {
        let edge = inside(center)
        let give = { (over: CGFloat) in over * 60 / (60 + abs(over)) }
        return CGPoint(x: center.x, y: edge.y + give(center.y - edge.y))
    }

    @objc private func drag(_ gesture: PromptPan) {
        switch gesture.state {
        case .began, .changed:
            if gesture.state == .began {
                // Caught in the middle of a glide, it stays where it was caught.
                glide?.stopAnimation(true)
                dragStart = center
            }
            let moved = gesture.moved
            center = resisting(CGPoint(x: dragStart.x + moved.x, y: dragStart.y + moved.y))
            cover()
        case .ended, .cancelled:
            let speed = gesture.velocity(in: superview)
            // How far a throw carries, in seconds at the speed it was let go.
            let reach: CGFloat = 0.18
            let end = center.x + speed.x * reach
            // Thrown across from the other side it stops in the corner.
            let isPastRight = center.x > area.maxX - bounds.width / 2 && end > pageWidth
            let isPastLeft = center.x < area.minX + bounds.width / 2 && end < 0
            isTucked = isPastRight || isPastLeft
            if !isLarge || isTucked { isRight = end > area.midX }
            isBottom = center.y + speed.y * reach > area.midY
            settle(speed: speed)
        default:
            break
        }
    }

    func stop() { glide?.stopAnimation(true) }

    private func set(_ button: UIButton, icon: String, label: String, action: @escaping () -> Void) {
        button.setImage(UIImage(systemName: icon), for: .normal)
        button.accessibilityLabel = label
        button.tintColor = .white
        button.backgroundColor = UIColor.black.withAlphaComponent(0.5)
        button.layer.cornerRadius = 16
        button.alpha = 0
        button.addAction(UIAction { _ in action() }, for: .touchUpInside)
        addSubview(button)
    }

    private func togglePlayback() {
        let script = "(() => { const v = document.querySelector('video'); v.paused ? v.play() : v.pause(); })()"
        webView.evaluateJavaScript(script)
    }

    func showPlayback(paused: Bool, ratio: CGFloat, played: CGFloat) {
        playPause.setImage(UIImage(systemName: paused ? "play.fill" : "pause.fill"), for: .normal)
        self.played = min(1, max(0, played))
        placeLine()
        // An ad can have another shape than the video after it.
        guard ratio > 0, abs(ratio - self.ratio) > 0.01 else { return }
        self.ratio = ratio
        if isUserInteractionEnabled { settle() }
    }

    /// Two quick taps on a button are meant for the button.
    override func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool {
        !(gesture is UITapGestureRecognizer)
            || ![close, playPause].contains { $0.frame.contains(gesture.location(in: self)) }
    }

    @objc private func resize() {
        isLarge.toggle()
        settle()
    }

    @objc private func expand() { onExpand() }
}

/// A pan that starts almost at once. The usual one waits for the finger to travel a while and leaves
/// that distance out, which feels like the view is stuck.
private final class PromptPan: UIPanGestureRecognizer {
    private var start = CGPoint.zero
    private var lastMove: TimeInterval = 0
    /// From where the finger came down.
    var moved: CGPoint {
        let point = location(in: nil)
        return CGPoint(x: point.x - start.x, y: point.y - start.y)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        super.touchesBegan(touches, with: event)
        if numberOfTouches == 1 { start = location(in: nil) }
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
        super.touchesMoved(touches, with: event)
        lastMove = event.timestamp
        // Enough to tell it from a tap by an unsteady finger.
        if state == .possible, hypot(moved.x, moved.y) > 4 { state = .began }
    }

    /// A finger resting still sends nothing, so the usual speed is the one from before it stopped.
    override func velocity(in view: UIView?) -> CGPoint {
        ProcessInfo.processInfo.systemUptime - lastMove > 0.08 ? .zero : super.velocity(in: view)
    }
}
