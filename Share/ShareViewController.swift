import UIKit
import UniformTypeIdentifiers

/// Passes a shared YouTube link on to Untube, without showing anything of its own.
@objc(ShareViewController)
final class ShareViewController: UIViewController {
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        Task {
            if let link = await sharedLink() {
                open(link)
            } else {
                await explain()
            }
            extensionContext?.completeRequest(returningItems: nil)
        }
    }

    private func sharedLink() async -> URL? {
        let items = extensionContext?.inputItems.compactMap { $0 as? NSExtensionItem } ?? []
        let attachments = items.flatMap { $0.attachments ?? [] }
        for type in [UTType.url, .plainText] {
            for attachment in attachments where attachment.hasItemConformingToTypeIdentifier(type.identifier) {
                let item = try? await attachment.loadItem(forTypeIdentifier: type.identifier)
                if let url = item as? URL, let link = untube(url) { return link }
                let text = item as? String ?? (item as? Data).flatMap { String(data: $0, encoding: .utf8) }
                if let text, let link = firstLink(in: text) { return link }
            }
        }
        // Some apps put the link in the message that goes with a picture.
        return items.lazy.compactMap { $0.attributedContentText?.string }.compactMap(firstLink).first
    }

    private func firstLink(in text: String) -> URL? {
        let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
        let matches = detector?.matches(in: text, range: NSRange(text.startIndex..., in: text)) ?? []
        return matches.lazy.compactMap(\.url).compactMap(untube).first
    }

    private func untube(_ url: URL) -> URL? {
        guard var parts = URLComponents(url: url, resolvingAgainstBaseURL: true), let host = parts.host?.lowercased(),
              ["http", "https"].contains(parts.scheme?.lowercased()),
              host == "youtu.be" || host == "youtube.com" || host.hasSuffix(".youtube.com") else { return nil }
        parts.scheme = "untube"
        return parts.url
    }

    /// Extensions are given no way to open their app, but the application is still up the chain.
    private func open(_ link: URL) {
        var responder: UIResponder? = self
        while let current = responder {
            if let application = current as? UIApplication {
                application.open(link)
                return
            }
            responder = current.next
        }
    }

    private func explain() async {
        await withCheckedContinuation { done in
            let alert = UIAlertController(title: "Not a YouTube link", message: "Untube only opens links to YouTube.",
                                          preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in done.resume() })
            present(alert, animated: true)
        }
    }
}
