import UIKit

/// Stands in for YouTube's tab bar with the system's glass one. It mirrors the page's bar: the
/// same tabs, shown only when the page's would be in view.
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
            Self.looks[path].map { UITabBarItem(title: $0.title, image: UIImage(systemName: $0.icon, withConfiguration: small), tag: index) }
        }
        highlight()
    }

    private func highlight() {
        selectedItem = items?.first { paths[$0.tag] == selected }
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        onTap(paths[item.tag])
    }
}
