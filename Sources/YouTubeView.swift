import SwiftUI
import WebKit

struct YouTubeView: UIViewRepresentable {
    @Binding var isFullscreen: Bool
    private static let home = URL(string: "https://m.youtube.com")!

    func makeCoordinator() -> Coordinator { Coordinator(isFullscreen: $isFullscreen) }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.allowsPictureInPictureMediaPlayback = true
        // Google refuses sign-in to user agents that look like an embedded web view.
        configuration.applicationNameForUserAgent = "Version/\(UIDevice.current.systemVersion) Mobile/15E148 Safari/604.1"

        configuration.userContentController.addUserScript(
            WKUserScript(source: Coordinator.fullscreenScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.userContentController.addUserScript(
            WKUserScript(source: Coordinator.declutterScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.userContentController.addUserScript(
            WKUserScript(source: Coordinator.backgroundScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for script in [Coordinator.downloadScript, Coordinator.bufferScript] {
            configuration.userContentController.addUserScript(
                WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        configuration.userContentController.add(context.coordinator, name: Coordinator.fullscreenMessage)

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.backgroundColor = .black
        context.coordinator.keepPlayingInBackground(webView)
        context.coordinator.followRotation(webView)
        webView.load(URLRequest(url: Self.home))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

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
        private var observers: [NSObjectProtocol] = []

        func keepPlayingInBackground(_ webView: WKWebView) {
            let calls = [
                (UIApplication.willResignActiveNotification, "window.tubeRemember?.()"),
                // The delay lets WebKit's own pause happen first.
                (UIApplication.didEnterBackgroundNotification, "setTimeout(() => window.tubeResume?.(), 500)"),
            ]
            observers = calls.map { name, script in
                NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak webView] _ in
                    MainActor.assumeIsolated { webView?.evaluateJavaScript(script) }
                }
            }
        }

        // The interface is locked to one orientation at a time, so turning the phone has to be
        // read from the device. Only the change matters: a fullscreen entered with the button
        // while upright stays until the phone has been sideways and comes back.
        func followRotation(_ webView: WKWebView) {
            UIDevice.current.beginGeneratingDeviceOrientationNotifications()
            var wasLandscape = false
            observers.append(NotificationCenter.default.addObserver(
                forName: UIDevice.orientationDidChangeNotification, object: nil, queue: .main
            ) { [weak webView] _ in
                MainActor.assumeIsolated {
                    let orientation = UIDevice.current.orientation
                    // Flat or upside down says nothing about which way the video should be.
                    guard orientation.isLandscape || orientation == .portrait,
                          orientation.isLandscape != wasLandscape else { return }
                    wasLandscape = orientation.isLandscape
                    webView?.evaluateJavaScript("window.tubeRotate?.(\(wasLandscape))")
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
            if message.body as? String == "download" {
                openInYouTubeApp(message.webView?.url)
                return
            }
            guard let isFullscreen = message.body as? Bool else { return }
            self.isFullscreen.wrappedValue = isFullscreen
            message.webView?.scrollView.isScrollEnabled = !isFullscreen
            AppDelegate.setOrientations(isFullscreen ? .landscape : .portrait)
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
