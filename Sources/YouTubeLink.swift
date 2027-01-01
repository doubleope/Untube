import Foundation

/// A link to YouTube, in any of the forms it is shared in, as an address on the mobile site.
/// Other apps pass one on with `untube` in place of `https`.
struct YouTubeLink {
    let path: String
    /// The video's ID, if it leads to one.
    let video: String?

    init?(_ url: URL?) {
        guard let url, let parts = URLComponents(url: url, resolvingAgainstBaseURL: true),
              let host = parts.host?.lowercased() else { return nil }
        let steps = parts.path.split(separator: "/").map(String.init)
        let value = { (name: String) in parts.queryItems?.first { $0.name == name }?.value }

        var id: String?
        if host == "youtu.be" {
            id = steps.first
        } else if host == "youtube.com" || host.hasSuffix(".youtube.com") {
            switch steps.first {
            case "watch": id = value("v")
            // A Short opens as an ordinary video.
            case "shorts", "live", "embed", "v": id = steps.dropFirst().first
            // Nothing else, as any website can open such a link, and one to signing out is among them.
            case "playlist", "results", "channel", "c", "user": break
            case let name? where name.hasPrefix("@"): break
            default: return nil
            }
        } else {
            return nil
        }

        var address = URLComponents()
        if let id {
            guard id.wholeMatch(of: /[\w-]{11}/) != nil else { return nil }
            address.path = "/watch"
            address.queryItems = [URLQueryItem(name: "v", value: id)]
            for name in ["list", "index"] {
                if let value = value(name) { address.queryItems?.append(URLQueryItem(name: name, value: value)) }
            }
            if let start = (value("t") ?? value("start")).flatMap(Self.seconds) {
                address.queryItems?.append(URLQueryItem(name: "t", value: String(start)))
            }
        } else {
            guard steps.first != "watch", host != "youtu.be" else { return nil }
            address.path = "/" + steps.joined(separator: "/")
            // Everything but what tells YouTube who shared it.
            address.queryItems = parts.queryItems?.filter { ["list", "search_query", "query"].contains($0.name) }
            if address.queryItems?.isEmpty == true { address.queryItems = nil }
        }
        guard let path = address.string else { return nil }
        self.path = path
        video = id
    }

    /// From "90", "90s" or "1h2m3s".
    private static func seconds(_ time: String) -> Int? {
        if let plain = Int(time) { return plain }
        guard let match = time.wholeMatch(of: /(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/) else { return nil }
        let part = { (text: Substring?) in text.flatMap { Int($0) } ?? 0 }
        let total = part(match.1) * 3600 + part(match.2) * 60 + part(match.3)
        return total > 0 ? total : nil
    }
}
