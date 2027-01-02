import UIKit

/// The color in place of YouTube's red, chosen on the You tab.
enum Theme: String, CaseIterable {
    case blue, orange, green, purple, red

    /// Until another is chosen. The app's own icon and its launch picture are in this color, as no
    /// choice reaches those.
    static let initial = Theme.orange
    private static let key = "theme"

    /// Saved once seen, so that the color never changes by itself for someone who never chose one.
    static func keepInitial() {
        if UserDefaults.standard.string(forKey: key) == nil { current = initial }
    }

    static var current: Theme {
        get { UserDefaults.standard.string(forKey: key).flatMap(Theme.init) ?? initial }
        set { UserDefaults.standard.set(newValue.rawValue, forKey: key) }
    }

    var main: UIColor { Self.color(shades.main) }
    /// For thin lines and small icons, where the main one is too dark to stand out.
    var light: UIColor { Self.color(shades.light) }

    private typealias RGB = (Int, Int, Int)

    /// `dark` is a background for white text. `burst` is the filter that takes YouTube's red to this color.
    private var shades: (main: RGB, light: RGB, dark: RGB, burst: String) {
        switch self {
        case .blue: ((43, 78, 158), (74, 118, 214), (15, 27, 51), "hue-rotate(248deg) saturate(0.7)")
        case .orange: ((204, 88, 12), (245, 134, 52), (56, 26, 8), "hue-rotate(60deg) brightness(1.5)")
        case .green: ((28, 116, 72), (62, 172, 112), (10, 40, 25), "hue-rotate(160deg) saturate(0.7)")
        case .purple: ((108, 62, 168), (154, 108, 220), (35, 21, 54), "hue-rotate(290deg) saturate(0.7)")
        case .red: ((214, 20, 48), (255, 72, 96), (58, 10, 18), "none")
        }
    }

    private static func color(_ rgb: RGB) -> UIColor {
        UIColor(red: CGFloat(rgb.0) / 255, green: CGFloat(rgb.1) / 255, blue: CGFloat(rgb.2) / 255, alpha: 1)
    }

    /// Ahead of the script that puts them to use.
    static var script: String {
        let entries = allCases.map { theme in
            let shades = theme.shades
            let list = { (rgb: RGB) in "'\(rgb.0), \(rgb.1), \(rgb.2)'" }
            return "\(theme.rawValue): { main: \(list(shades.main)), light: \(list(shades.light)), "
                + "dark: \(list(shades.dark)), burst: '\(shades.burst)' }"
        }
        return "window.tubeThemes = { \(entries.joined(separator: ", ")) };\nwindow.tubeTheme = '\(current.rawValue)';\n"
    }

    @MainActor private static var isChangingIcon = false

    /// iOS tells the user of every change, so it is only asked for one when there is any. It can refuse
    /// one soon after another, which is made up for when the app is next returned to.
    @MainActor static func matchIcon() {
        let name = current == initial ? nil : "AppIcon-\(current.rawValue)"
        let app = UIApplication.shared
        guard !isChangingIcon, app.supportsAlternateIcons, app.alternateIconName != name else { return }
        isChangingIcon = true
        app.setAlternateIconName(name) { error in
            Task { @MainActor in
                isChangingIcon = false
                if error == nil { matchIcon() }
            }
        }
    }
}
