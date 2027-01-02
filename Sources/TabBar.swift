import UIKit

/// Stands in for YouTube's tab bar with the system's glass one. It mirrors the page's bar: the
/// same tabs, shown only when the page's would be in view. They are icons only, and tapping one
/// shows its name for a moment.
final class TabBar: UITabBar, UITabBarDelegate {
    private static let looks: [String: (title: String, icon: String)] = [
        "/": ("Home", "house"),
        "/feed/subscriptions": ("Subscriptions", "play.square.stack"),
        "/feed/library": ("You", "person.crop.circle"),
    ]
    private var paths: [String] = []
    var onTap: (String) -> Void = { _ in }
    var selected = "/" {
        didSet { highlight() }
    }

    /// Slid off the bottom of the screen, while a list is read.
    var isAway = false {
        didSet {
            guard isAway != oldValue else { return }
            UIView.animate(withDuration: 0.25, delay: 0, options: [.curveEaseOut, .beginFromCurrentState]) {
                self.transform = self.isAway ? CGAffineTransform(translationX: 0, y: self.bounds.height) : .identity
            }
        }
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        delegate = self
        tintColor = .white
        isHidden = true
    }

    required init?(coder: NSCoder) { fatalError() }

    /// An empty list means the page has no bar in view.
    func show(_ tabs: [String]) {
        isHidden = tabs.isEmpty
        guard !tabs.isEmpty, tabs != paths else { return }
        paths = tabs
        let small = UIImage.SymbolConfiguration(pointSize: 15, weight: .medium)
        items = tabs.enumerated().compactMap { index, path in
            Self.looks[path].map {
                let item = UITabBarItem(title: nil, image: UIImage(systemName: $0.icon, withConfiguration: small), tag: index)
                item.accessibilityLabel = $0.title
                return item
            }
        }
        highlight()
    }

    private func highlight() {
        selectedItem = items?.first { paths[$0.tag] == selected }
    }

    private var naming: Timer?

    private func name(_ tapped: UITabBarItem) {
        naming?.invalidate()
        setNamed(tapped)
        naming = Timer.scheduledTimer(withTimeInterval: 2.5, repeats: false) { [weak self] _ in
            MainActor.assumeIsolated { self?.setNamed(nil) }
        }
    }

    private func setNamed(_ named: UITabBarItem?) {
        UIView.transition(with: self, duration: 0.2, options: [.transitionCrossDissolve, .allowUserInteraction]) {
            let items = self.items
            for item in items ?? [] {
                item.title = item === named ? Self.looks[self.paths[item.tag]]?.title : nil
            }
            // Put in anew, as the bar otherwise keeps room for a long name that is gone.
            self.items = nil
            self.items = items
            self.highlight()
            self.layoutIfNeeded()
        }
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        name(item)
        onTap(paths[item.tag])
    }
}
