import UIKit

/// Pulling a list down from its top loads it anew, as in the YouTube app. The usual refresh control
/// would be hidden, as it sits behind the bar at the top of the page.
final class Refresh {
    private static let distance: CGFloat = 70
    private static let barHeight: CGFloat = 48
    private weak var page: PageView?
    private let spinner = UIActivityIndicatorView(style: .medium)
    private var observer: NSKeyValueObservation?
    private var isArmed = false
    private var isRefreshing = false

    init(page: PageView) {
        self.page = page
        spinner.color = .lightGray
        spinner.hidesWhenStopped = false
        spinner.alpha = 0
        page.addSubview(spinner)
        observer = page.scrollView.observe(\.contentOffset) { [weak self] _, _ in
            MainActor.assumeIsolated { self?.follow() }
        }
    }

    private var isAllowed: Bool {
        // Open menus and the search field add a hash.
        guard let url = page?.url, url.host()?.hasSuffix("youtube.com") == true,
              url.fragment()?.isEmpty ?? true else { return false }
        // Home has no list, and a video should not start over.
        return !["/", "/watch"].contains(url.path) && !url.path.hasPrefix("/shorts")
    }

    private func follow() {
        guard let page, !isRefreshing else { return }
        let scrollView = page.scrollView
        let pulled = -scrollView.contentOffset.y
        guard pulled > 0, isAllowed else {
            spinner.alpha = 0
            isArmed = false
            return
        }
        spinner.center = CGPoint(x: page.bounds.midX, y: Self.barHeight + pulled / 2)
        spinner.alpha = min(1, max(0, (pulled - 20) / (Self.distance - 20)))
        if scrollView.isTracking {
            if pulled > Self.distance, !isArmed {
                isArmed = true
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            } else if pulled < Self.distance * 0.8 {
                isArmed = false
            }
        } else if isArmed {
            start()
        }
    }

    private func start() {
        isArmed = false
        guard let page else { return }
        isRefreshing = true
        let pulled = -page.scrollView.contentOffset.y
        // The page itself springs back under a picture, as holding it down would take its bar along.
        let (picture, list) = cover(page, pulled: pulled)
        page.bringSubviewToFront(spinner)
        spinner.alpha = 1
        spinner.startAnimating()
        let gap: CGFloat = 56
        UIView.animate(withDuration: 0.25, delay: 0, options: .curveEaseOut) {
            list.transform = CGAffineTransform(translationX: 0, y: gap - pulled)
            self.spinner.center.y = Self.barHeight + gap / 2
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
            // What the pull had pushed off the bottom of the screen is there again.
            list.image = UIGraphicsImageRenderer(size: page.bounds.size).image { context in
                // Only the page's content, as the picture lies over it.
                page.scrollView.drawHierarchy(in: page.bounds, afterScreenUpdates: false)
                YouTubeView.pageColor.setFill()
                context.fill(CGRect(x: 0, y: 0, width: page.bounds.width, height: Self.barHeight))
            }
            list.transform = CGAffineTransform(translationX: 0, y: gap)
            page.callAsyncJavaScript("window.tubeOld = true; return window.tubePlace?.() ?? {}",
                                     in: nil, in: .page) { result in
                var kept = (try? result.get()) as? [String: Any] ?? [:]
                kept["place"] = nil
                self.reload(page, keeping: kept, under: picture) { list.transform = .identity }
            }
        }
    }

    /// A picture of the page as it is, of which everything below the bar can be moved.
    private func cover(_ page: PageView, pulled: CGFloat) -> (picture: PageView.Picture, list: UIImageView) {
        let bounds = page.bounds
        let bar = CGRect(x: 0, y: 0, width: bounds.width, height: Self.barHeight)
        let image = UIGraphicsImageRenderer(size: bounds.size).image { context in
            page.drawHierarchy(in: bounds, afterScreenUpdates: false)
            // The spinner is in it too.
            YouTubeView.pageColor.setFill()
            context.fill(CGRect(x: 0, y: bar.maxY, width: bounds.width, height: pulled))
        }
        let picture = page.cover(with: nil)
        picture.backgroundColor = YouTubeView.pageColor
        picture.clipsToBounds = true
        let list = UIImageView(image: image)
        list.frame = bounds
        let top = UIImageView(image: image)
        top.frame = bar
        top.contentMode = .top
        top.clipsToBounds = true
        picture.addSubview(list)
        picture.addSubview(top)
        return (picture, list)
    }

    /// Loads the page again under its picture, until there is something to see.
    private func reload(_ page: PageView, keeping kept: [String: Any], under picture: PageView.Picture,
                        closing: @escaping () -> Void) {
        page.reload()
        let finish = {
            guard !picture.isLifted else { return }
            UIView.animate(withDuration: 0.2) {
                closing()
                self.spinner.alpha = 0
            } completion: { _ in
                picture.lift()
                self.spinner.stopAnimating()
                self.isRefreshing = false
            }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 8, execute: finish)
        // Asked over and over instead of once, as a question that meets the page just as it
        // arrives is never answered.
        var hasAsked = false
        Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { [weak page] timer in
            MainActor.assumeIsolated {
                guard let page, !picture.isLifted, !hasAsked else { return timer.invalidate() }
                page.evaluateJavaScript("!window.tubeOld && !!document.querySelector('ytm-app > .page-container')") { isThere, _ in
                    guard isThere as? Bool == true, !hasAsked else { return }
                    hasAsked = true
                    // One slow image should not hold up the rest.
                    page.callAsyncJavaScript("""
                        await Promise.race([window.tubeReturn(kept), new Promise(done => setTimeout(done, 2000))]);
                        """, arguments: ["kept": kept], in: nil, in: .page) { _ in finish() }
                }
            }
        }
    }
}
