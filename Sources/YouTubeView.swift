import SwiftUI
import WebKit

struct YouTubeView: UIViewRepresentable {
    @Binding var isFullscreen: Bool
    /// From another app, and still to be opened.
    @Binding var link: YouTubeLink?
    /// YouTube's own background in its dark theme, #0f0f0f.
    static let pageColor = UIColor(white: 15 / 255, alpha: 1)
    private static let home = URL(string: "https://m.youtube.com")!

    func makeCoordinator() -> Coordinator { Coordinator(isFullscreen: $isFullscreen) }

    func makeUIView(context: Context) -> PlayerContainer {
        let coordinator = context.coordinator
        let container = PlayerContainer(home: Self.home) { Self.makeWebView(loading: $0, coordinator: coordinator) }
        coordinator.container = container
        coordinator.keepPlayingInBackground()
        coordinator.followRotation()
        return container
    }

    func updateUIView(_ container: PlayerContainer, context: Context) {
        guard let link else { return }
        container.open(link)
        // SwiftUI allows no changes during an update.
        DispatchQueue.main.async { self.link = nil }
    }

    private static func makeWebView(loading url: URL?, coordinator: Coordinator) -> PageView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.allowsPictureInPictureMediaPlayback = true
        // The queue's next video arrives in a fresh page, which nothing has been tapped on.
        configuration.mediaTypesRequiringUserActionForPlayback = []
        // Google refuses sign-in to user agents that look like an embedded web view.
        configuration.applicationNameForUserAgent = "Version/\(UIDevice.current.systemVersion) Mobile/15E148 Safari/604.1"

        addScripts(to: configuration.userContentController)
        configuration.userContentController.add(coordinator, name: Coordinator.fullscreenMessage)

        let webView = PageView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = coordinator
        webView.uiDelegate = coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.hideKeyboardBar()
        webView.backgroundColor = pageColor
        if let url { webView.load(URLRequest(url: url)) }
        return webView
    }

    fileprivate static func addScripts(to controller: WKUserContentController) {
        // Before the one that adds its card to Home, and the queue, which keeps the end of a video to itself.
        controller.addUserScript(
            WKUserScript(source: Coordinator.lastScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(
            WKUserScript(source: Coordinator.fullscreenScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(
            WKUserScript(source: Coordinator.declutterScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        controller.addUserScript(
            WKUserScript(source: Coordinator.backgroundScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for script in [Coordinator.holdScript, Coordinator.downloadScript, Coordinator.bufferScript, Coordinator.animationsScript,
                       Coordinator.queueScript, Coordinator.tabsScript,
                       Coordinator.openScript, Coordinator.tapsScript, Coordinator.placeScript, Theme.script + Coordinator.themeScript,
                       Coordinator.channelScript, Coordinator.lineScript, Coordinator.keyboardScript,
                       Coordinator.suggestionsScript, Coordinator.historyScript,
                       Coordinator.titleScript, Coordinator.commentsScript, Coordinator.speedScript,
                       Coordinator.extrasScript, Coordinator.playAllScript,
                       Coordinator.filtersScript] {
            controller.addUserScript(
                WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        static let fullscreenMessage = "fullscreen"
        private static let allowedDomains = ["youtube.com", "youtu.be", "google.com"]
        private let isFullscreen: Binding<Bool>

        init(isFullscreen: Binding<Bool>) { self.isFullscreen = isFullscreen }

        static let fullscreenScript = script("Fullscreen")
        static let declutterScript = script("Declutter")
        static let backgroundScript = script("Background")
        static let downloadScript = script("Download")
        static let bufferScript = script("Buffer")
        static let animationsScript = script("Animations")
        static let queueScript = script("Queue")
        static let openScript = script("Open")
        static let tapsScript = script("Taps")
        static let placeScript = script("Place")
        static let channelScript = script("Channel")
        static let lineScript = script("Line")
        static let keyboardScript = script("Keyboard")
        static let suggestionsScript = script("Suggestions")
        static let historyScript = script("History")
        static let holdScript = script("Hold")
        static let titleScript = script("Title")
        static let commentsScript = script("Comments")
        static let speedScript = script("Speed")
        static let extrasScript = script("Extras")
        static let playAllScript = script("PlayAll")
        static let filtersScript = script("Filters")
        static let lastScript = script("Last")
        static let themeScript = script("Theme")
        // Only iOS 26 has a glass bar worth swapping YouTube's for.
        static let tabsScript: String = {
            guard #available(iOS 26, *) else { return script("Tabs") }
            return "window.tubeNativeBar = true;\n" + script("Tabs")
        }()
        private var observers: [NSObjectProtocol] = []
        weak var container: PlayerContainer?

        func keepPlayingInBackground() {
            let calls = [
                (UIApplication.willResignActiveNotification, "window.tubeRemember?.()"),
                // The delay lets WebKit's own pause happen first.
                (UIApplication.didEnterBackgroundNotification, "setTimeout(() => window.tubeResume?.(), 500)"),
                (UIApplication.didBecomeActiveNotification, "window.tubeReturn?.()"),
            ]
            observers = calls.map { name, script in
                NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                    MainActor.assumeIsolated { self?.container?.webViews.forEach { $0.evaluateJavaScript(script) } }
                }
            }
            observers.append(NotificationCenter.default.addObserver(
                forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
            ) { _ in MainActor.assumeIsolated { Theme.matchIcon() } })
            // Something may have been watched on another device in the meantime.
            observers.append(NotificationCenter.default.addObserver(
                forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main
            ) { [weak self] _ in MainActor.assumeIsolated { self?.container?.readLast() } })
        }

        // The interface is locked to one orientation at a time, so turning the phone has to be
        // read from the device. Only the change matters: a fullscreen entered with the button
        // while upright stays until the phone has been sideways and comes back.
        func followRotation() {
            UIDevice.current.beginGeneratingDeviceOrientationNotifications()
            var wasLandscape = false
            observers.append(NotificationCenter.default.addObserver(
                forName: UIDevice.orientationDidChangeNotification, object: nil, queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    let orientation = UIDevice.current.orientation
                    // Flat or upside down says nothing about which way the video should be.
                    guard orientation.isLandscape || orientation == .portrait,
                          orientation.isLandscape != wasLandscape else { return }
                    wasLandscape = orientation.isLandscape
                    self?.container?.main.evaluateJavaScript("window.tubeRotate?.(\(wasLandscape))")
                }
            })
        }

        private static func script(_ name: String) -> String {
            let url = Bundle.main.url(forResource: name, withExtension: "js")!
            return try! String(contentsOf: url, encoding: .utf8)
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            // Only tapped links leave the app: sign-in redirects can pass through other hosts.
            guard action.navigationType == .linkActivated,
                  let url = action.request.url,
                  let host = url.host(),
                  !Self.allowedDomains.contains(where: { host == $0 || host.hasSuffix("." + $0) })
            else { return .allow }
            await UIApplication.shared.open(url)
            return .cancel
        }

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            // Script run from here counts as a user gesture, which picture-in-picture needs.
            if message.body as? String == "pip" {
                message.webView?.evaluateJavaScript("window.tubePictureInPicture?.()")
                return
            }
            // iOS offers no public way to do what the Home gesture does. This private one rules
            // the app out of the App Store.
            if message.body as? String == "home" {
                UIApplication.shared.perform(NSSelectorFromString("suspend"))
                return
            }
            if message.body as? String == "held" {
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                return
            }
            if message.body as? String == "back" {
                if message.webView === container?.main { container?.goBack() }
                return
            }
            if message.body as? String == "download" {
                openInYouTubeApp(message.webView?.url)
                return
            }
            if message.body as? String == "leave" {
                if message.webView === container?.main { container?.main.leave() }
                return
            }
            if let playback = message.body as? [String: Any], let paused = playback["paused"] as? Bool {
                if let webView = message.webView {
                    container?.showPlayback(of: webView, paused: paused, ratio: playback["ratio"] as? Double ?? 0,
                                            played: playback["played"] as? Double ?? 0)
                }
                return
            }
            if let tab = (message.body as? [String: String])?["tab"] {
                if message.webView === container?.main { container?.select(tab: tab) }
                return
            }
            let body = message.body as? [String: Any] ?? [:]
            let side = { (name: String) in body[name] as? Double ?? 0 }
            let rect = CGRect(x: side("x"), y: side("y"), width: side("width"), height: side("height"))
            if let href = body["watch"] as? String {
                // Without a picture there is nothing to move, and `rect` is empty.
                let image = (body["image"] as? String).flatMap(URL.init)
                if message.webView === container?.main { container?.open(href, thumbnail: rect, image: image) }
                return
            }
            if let link = body["copy"] as? String {
                UIPasteboard.general.string = link
                return
            }
            if let theme = (body["theme"] as? String).flatMap(Theme.init) {
                choose(theme)
                return
            }
            if let isReading = body["reading"] as? Bool {
                if message.webView === container?.main { container?.setReading(isReading) }
                return
            }
            if let tabs = (message.body as? [String: [String]])?["bar"] {
                if message.webView === container?.main { container?.showTabs(tabs) }
                return
            }
            // A channel tapped on a video's page, carrying where the video is too.
            if let href = body["channel"] as? String {
                guard message.webView === container?.main, let detail = body["detail"] as? String else { return }
                container?.visit(href, detail: detail, video: rect)
                return
            }
            // A swipe down on the video, carrying where the video is on the page.
            if message.body is [String: Double], message.webView === container?.main {
                container?.minimize(video: rect)
                return
            }
            guard let isFullscreen = message.body as? Bool, message.webView === container?.main else { return }
            self.isFullscreen.wrappedValue = isFullscreen
            message.webView?.scrollView.isScrollEnabled = !isFullscreen
            AppDelegate.setOrientations(isFullscreen ? .landscape : .portrait)
        }

        private func choose(_ theme: Theme) {
            Theme.current = theme
            for webView in container?.webViews ?? [] {
                webView.evaluateJavaScript("window.tubeSetTheme?.('\(theme.rawValue)')")
                // What it loads next starts with the scripts it was given.
                let controller = webView.configuration.userContentController
                controller.removeAllUserScripts()
                YouTubeView.addScripts(to: controller)
            }
            container?.matchTheme()
            Theme.matchIcon()
        }

        func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
            // Signing in, out or over to another account all pass through here.
            guard webView === container?.main, let url = webView.url,
                  url.host() == "accounts.google.com" || url.path == "/logout" else { return }
            container?.forgetTabs()
        }

        // iOS can end the process of a page that is out of sight, leaving it blank.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
        }

        // The app's own scheme, since an https link to YouTube would stay in this web view.
        private func openInYouTubeApp(_ page: URL?) {
            guard let page, let id = URLComponents(url: page, resolvingAgainstBaseURL: false)?
                    .queryItems?.first(where: { $0.name == "v" })?.value,
                  let url = URL(string: "youtube://www.youtube.com/watch?v=\(id)")
            else { return }
            UIApplication.shared.open(url)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            webView.load(action.request)
            return nil
        }
    }
}
