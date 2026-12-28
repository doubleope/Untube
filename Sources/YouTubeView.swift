import SwiftUI
import WebKit

struct YouTubeView: UIViewRepresentable {
    private static let home = URL(string: "https://m.youtube.com")!

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.allowsPictureInPictureMediaPlayback = true
        configuration.preferences.isElementFullscreenEnabled = true
        // Google refuses sign-in to user agents that look like an embedded web view.
        configuration.applicationNameForUserAgent = "Version/\(UIDevice.current.systemVersion) Mobile/15E148 Safari/604.1"

        configuration.userContentController.addUserScript(
            WKUserScript(source: Coordinator.fullscreenScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.userContentController.add(context.coordinator, name: Coordinator.fullscreenMessage)

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.load(URLRequest(url: Self.home))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        static let fullscreenMessage = "fullscreen"
        // The player can go fullscreen as a page element or as the native video player,
        // and each reports it through different events.
        static let fullscreenScript = """
            const report = on => window.webkit.messageHandlers.fullscreen.postMessage(on);
            for (const name of ['fullscreenchange', 'webkitfullscreenchange'])
                document.addEventListener(name, () =>
                    report(!!(document.fullscreenElement || document.webkitFullscreenElement)), true);
            document.addEventListener('webkitbeginfullscreen', () => report(true), true);
            document.addEventListener('webkitendfullscreen', () => report(false), true);
            """

        private static let allowedDomains = ["youtube.com", "youtu.be", "google.com"]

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
            AppDelegate.setOrientations(isFullscreen ? .landscape : .portrait)
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            webView.load(action.request)
            return nil
        }
    }
}
