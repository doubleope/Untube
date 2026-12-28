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
        configuration.userContentController.add(context.coordinator, name: Coordinator.fullscreenMessage)

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.backgroundColor = .black
        context.coordinator.keepPlayingInBackground(webView)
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
            guard let isFullscreen = message.body as? Bool else { return }
            self.isFullscreen.wrappedValue = isFullscreen
            message.webView?.scrollView.isScrollEnabled = !isFullscreen
            AppDelegate.setOrientations(isFullscreen ? .landscape : .portrait)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            webView.load(action.request)
            return nil
        }
    }
}
