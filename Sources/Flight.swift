import UIKit

/// The thumbnail of a tapped video on its way to where the player will be. It stands in for the
/// player until the video is playing, and hides the list while the video's page loads.
final class Flight {
    let backdrop = UIView()
    let picture = UIImageView()
    /// Called once, when the backdrop hides everything under it, for the page to come forward.
    var onCovered: (() -> Void)?
    private var covered = false
    private var ready = false
    private var ended = false

    /// `thumbnail` is where it is in `page`, which can be partly under the page's header.
    init?(from thumbnail: CGRect, image: URL?, of page: UIView, into container: UIView, under bar: UIView) {
        let header: CGFloat = 48
        let bounds = container.bounds
        let visible = thumbnail.intersection(CGRect(x: 0, y: header, width: bounds.width, height: bounds.height - header))
        guard !visible.isNull, visible.height > 20, bounds.height > bounds.width else { return nil }

        backdrop.frame = bounds
        backdrop.backgroundColor = YouTubeView.pageColor
        backdrop.alpha = 0
        container.insertSubview(backdrop, belowSubview: bar)

        picture.frame = visible
        picture.contentMode = .scaleAspectFill
        picture.clipsToBounds = true
        picture.layer.cornerRadius = thumbnail.width < bounds.width ? 8 : 0
        // What is on screen already moves at once, and the picture itself, which is sharper and
        // has no length written on it, takes over as soon as it is here.
        if let still = page.resizableSnapshotView(from: visible, afterScreenUpdates: false, withCapInsets: .zero) {
            still.frame = picture.bounds
            still.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            picture.addSubview(still)
        }
        container.addSubview(picture)
        if let image { load(image) }

        let animator = UIViewPropertyAnimator(duration: 0.35, dampingRatio: 1) { [picture] in
            picture.frame = CGRect(x: 0, y: header, width: bounds.width, height: bounds.width * 9 / 16)
            picture.layer.cornerRadius = 0
        }
        animator.startAnimation()
        UIView.animate(withDuration: 0.2, delay: 0, options: .curveEaseOut) {
            self.backdrop.alpha = 1
            bar.alpha = 0
        } completion: { _ in
            self.covered = true
            if self.ready { self.reveal() }
        }
    }

    private func load(_ url: URL) {
        URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
            guard let image = data.flatMap(UIImage.init) else { return }
            DispatchQueue.main.async {
                guard let self, !self.ended else { return }
                self.picture.image = image
                UIView.animate(withDuration: 0.1) { self.picture.subviews.first?.alpha = 0 }
            }
        }.resume()
    }

    /// The page behind is ready to be seen.
    func reveal() {
        ready = true
        guard covered, !ended else { return }
        comeForward()
        backdrop.isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.2) { self.backdrop.alpha = 0 }
    }

    private func comeForward() {
        onCovered?()
        onCovered = nil
    }

    func end(slowly: Bool = false) {
        guard !ended else { return }
        ended = true
        comeForward()
        UIView.animate(withDuration: slowly ? 0.2 : 0) {
            self.backdrop.alpha = 0
            self.picture.alpha = 0
        } completion: { _ in
            self.backdrop.removeFromSuperview()
            self.picture.removeFromSuperview()
        }
    }
}
