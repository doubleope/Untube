import WebKit

/// A web view that keeps a picture of every page left behind in its history, for swiping back to it.
/// WebKit has such pictures too, but throws them away when memory runs low, and a history brought
/// back never had them. It then shows plain white.
final class PageView: WKWebView {
    /// By their place in the history. A copy shares the pictures.
    var trail: [Int: Step] = [:]
    /// The step a swipe under way shows a picture of from here.
    private var arriving: (index: Int, image: UIImage)?
    /// A swipe that has begun but is not on screen yet.
    private weak var swipe: UIView?
    private lazy var refresh = Refresh(page: self)

    /// A picture on disk, deleted along with the last trail it is part of.
    final class Step {
        let address: String
        private let file = Step.folder.appending(path: UUID().uuidString + ".jpg")
        private var unsaved: UIImage?

        private static let folder: URL = {
            let folder = URL.cachesDirectory.appending(path: "Trail")
            // Whatever was open the last time the app ran is gone.
            try? FileManager.default.removeItem(at: folder)
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            return folder
        }()
        private static let disk = DispatchQueue(label: "trail", qos: .utility)

        init(address: String, image: UIImage) {
            self.address = address
            unsaved = image
            Self.disk.async { [file, weak self] in
                guard self != nil, (try? image.jpegData(compressionQuality: 0.8)?.write(to: file)) != nil else { return }
                DispatchQueue.main.async { self?.unsaved = nil }
            }
        }

        var image: UIImage? { unsaved ?? UIImage(contentsOfFile: file.path) }

        deinit {
            Self.disk.async { [file] in try? FileManager.default.removeItem(at: file) }
        }
    }

    // Menus are steps in the history as well, under the same address but for the hash.
    private func address(of item: WKBackForwardListItem?) -> String? {
        item.map { $0.url.path + "?" + ($0.url.query ?? "") }
    }

    /// Called by the page right before it goes on to another, while it is still on screen.
    func leave() {
        let index = backForwardList.backList.count
        // A new step replaces everything that lay ahead.
        trail = trail.filter { $0.key < index }
        guard bounds.height > bounds.width, let address = address(of: backForwardList.currentItem) else { return }
        let format = UIGraphicsImageRendererFormat()
        format.opaque = true
        // What is on screen already, as drawing the page anew would take longer and could catch the next one.
        let image = UIGraphicsImageRenderer(size: bounds.size, format: format).image { context in
            YouTubeView.pageColor.setFill()
            context.fill(bounds)
            drawHierarchy(in: bounds, afterScreenUpdates: false)
        }
        trail[index] = Step(address: address, image: image)
    }

    override func didAddSubview(_ subview: UIView) {
        super.didAddSubview(subview)
        guard subview.layer.name == "SwipeTransitionContainer" else { return }
        arriving = nil
        swipe = subview
        setNeedsLayout()
    }

    // WebKit fills the backdrop right after adding it, and this comes between that and the first
    // time it is drawn. Any later and white shows for a moment.
    override func layoutSubviews() {
        super.layoutSubviews()
        guard let container = swipe else { return }
        swipe = nil
        var views = [container]
        while let view = views.popLast() {
            if view.layer.name == "SwipeSnapshot" {
                if view.layer.contents == nil { fill(view, in: container) }
                return
            }
            views += view.subviews
        }
    }

    // On a channel a swipe from the right is for the next tab, not for the page gone back from. WebKit
    // can only allow both edges or none. Done well before a touch, as the one it happens in gets lost.
    private lazy var watchingAddress = observe(\.url) { view, _ in
        MainActor.assumeIsolated {
            let path = view.url?.path ?? ""
            let isChannel = ["/@", "/channel/", "/c/", "/user/"].contains(where: path.hasPrefix)
            for case let pan as UIScreenEdgePanGestureRecognizer in view.gestureRecognizers ?? []
            where pan.edges == .right && pan.isEnabled == isChannel {
                pan.isEnabled = !isChannel
            }
        }
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        _ = watchingAddress
        _ = refresh
    }

    private func fill(_ view: UIView, in container: UIView) {
        view.backgroundColor = YouTubeView.pageColor
        // The page before comes from the left, the one after from the right.
        let isBack = view.convert(CGPoint.zero, to: container).x <= 0
        let index = backForwardList.backList.count + (isBack ? -1 : 1)
        let item = isBack ? backForwardList.backItem : backForwardList.forwardItem
        guard let step = trail[index], step.address == address(of: item), let image = step.image else { return }
        view.layer.contents = image.cgImage
        arriving = (index, image)
    }

    override func willRemoveSubview(_ subview: UIView) {
        super.willRemoveSubview(subview)
        guard subview.layer.name == "SwipeTransitionContainer", let arriving else { return }
        self.arriving = nil
        // Let go of too early, the swipe leads nowhere.
        guard backForwardList.backList.count == arriving.index else { return }
        // The page is there by now, but only as gray placeholders.
        let picture = cover(with: arriving.image)
        callAsyncJavaScript("await window.tubeLanded?.()", in: nil, in: .page) { _ in picture.lift() }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { picture.lift() }
    }

    /// Lays a picture over the page until it is lifted.
    func cover(with image: UIImage?) -> Picture {
        let picture = Picture(image: image)
        picture.frame = bounds
        // Taps would land on a page that is not the one in the picture yet.
        picture.isUserInteractionEnabled = true
        addSubview(picture)
        return picture
    }

    final class Picture: UIImageView {
        private(set) var isLifted = false

        func lift() {
            guard !isLifted else { return }
            isLifted = true
            UIView.animate(withDuration: 0.15) { self.alpha = 0 } completion: { _ in self.removeFromSuperview() }
        }
    }
}
