import UIKit

/// What is seen while the site loads, after the YouTube app's own, measured from a recording of it: the
/// logo flattens into a progress bar with its triangle beside it, which snaps shut once Home is there.
/// It starts out exactly as the launch screen, which iOS shows before any of this can run.
final class Opening: UIView {
    private static let blue = UIColor(red: 43 / 255, green: 78 / 255, blue: 158 / 255, alpha: 1)
    private static let tip = UIColor(red: 74 / 255, green: 118 / 255, blue: 214 / 255, alpha: 1)
    private static let pale = UIColor(white: 0.77, alpha: 1)
    private static let size = CGSize(width: 80, height: 56)
    /// Of the logo on the launch screen, against the drawing below.
    private static let logoScale: CGFloat = 1.375
    private static let bar = CGSize(width: 218, height: 4)
    private static let arrowScale: CGFloat = 0.81
    private static let waitKey = "openingWait"

    private let button = shape(outline, color: blue)
    /// Over the button, which loses its color as it flattens.
    private let cast = shape(outline, color: pale)
    private let triangle = shape(arrow, color: .white)
    private let track = UIView()
    /// Inside the track, so that they begin at the same point however that moves.
    private let fill = Gradient()
    private var filling: UIViewPropertyAnimator?
    private var fillStart: CFTimeInterval?
    private var isEnding = false
    private var middle = CGPoint.zero

    init() {
        super.init(frame: .zero)
        backgroundColor = YouTubeView.pageColor
        track.backgroundColor = Self.pale
        fill.colors = [Self.blue, Self.tip]
        cast.alpha = 0
        track.isHidden = true
        track.addSubview(fill)
        [button, cast, track, triangle].forEach(addSubview)
    }

    required init?(coder: NSCoder) { fatalError() }

    /// The launch screen centers its logo in the whole window, status bar included.
    override func layoutSubviews() {
        super.layoutSubviews()
        guard let window, middle == .zero, bounds.height > 0 else { return }
        middle = convert(CGPoint(x: window.bounds.midX, y: window.bounds.midY), from: window)
        for view in [button, cast, triangle] {
            view.center = middle
            view.transform = CGAffineTransform(scaleX: Self.logoScale, y: Self.logoScale)
        }
        if !UIAccessibility.isReduceMotionEnabled { flatten() }
    }

    /// `x` counts from the middle of the screen.
    private func barFrame(x: CGFloat, width: CGFloat) -> CGRect {
        CGRect(x: middle.x + x, y: middle.y - Self.bar.height / 2, width: width, height: Self.bar.height)
    }

    private func setFill(_ width: CGFloat) {
        fill.frame = CGRect(x: 0, y: 0, width: width, height: Self.bar.height)
    }

    /// The triangle sits a little right of the middle of its own view.
    private func placeTriangle(x: CGFloat) {
        triangle.center.x = middle.x + x - 2.5 * Self.arrowScale
    }

    private func flatten() {
        let short = barFrame(x: -69, width: 163)
        // iOS fades the launch screen out over this, and its logo would show twice if this one had moved.
        UIView.animate(withDuration: 0.16, delay: 0.25, options: .curveEaseIn) {
            for view in [self.button, self.cast] {
                view.transform = CGAffineTransform(scaleX: short.width / Self.size.width,
                                                   y: short.height / Self.size.height)
                view.center = CGPoint(x: short.midX, y: short.midY)
            }
            self.cast.alpha = 1
            self.triangle.transform = CGAffineTransform(scaleX: Self.arrowScale, y: Self.arrowScale)
            self.placeTriangle(x: -83.5)
        } completion: { _ in
            guard !self.isEnding else { return }
            self.button.isHidden = true
            self.cast.isHidden = true
            self.track.isHidden = false
            self.track.frame = short
            self.stretch()
        }
    }

    private func stretch() {
        let full = barFrame(x: -94, width: Self.bar.width)
        setFill(0)
        UIView.animate(withDuration: 0.3, delay: 0, options: .curveEaseOut) {
            self.track.frame = full
            self.placeTriangle(x: -114.5)
        }
        // Paced by the last start, so that it is nearly full when Home comes.
        let last = UserDefaults.standard.double(forKey: Self.waitKey)
        let wait = last > 0 ? min(max(last, 0.45), 4) : 1.5
        let animator = UIViewPropertyAnimator(duration: wait, curve: .easeInOut) {
            self.setFill(Self.bar.width * 0.94)
        }
        animator.addCompletion { _ in
            let crawl = UIViewPropertyAnimator(duration: 8, curve: .easeOut) {
                self.setFill(Self.bar.width)
            }
            crawl.startAnimation()
            self.filling = crawl
        }
        animator.startAnimation()
        filling = animator
        fillStart = CACurrentMediaTime()
    }

    /// Home can be seen and used from here on: the bar closes on top of it and holds nothing up.
    func end(homeIsReady: Bool) {
        guard !isEnding else { return }
        isEnding = true
        isUserInteractionEnabled = false
        filling?.stopAnimation(true)
        backgroundColor = .clear
        guard let fillStart else { return removeFromSuperview() }
        if homeIsReady {
            UserDefaults.standard.set(CACurrentMediaTime() - fillStart, forKey: Self.waitKey)
        }
        UIView.animateKeyframes(withDuration: 0.26, delay: 0, options: .beginFromCurrentState) {
            UIView.addKeyframe(withRelativeStartTime: 0, relativeDuration: 0.35) {
                self.track.frame = self.barFrame(x: -87, width: 200)
                self.setFill(200)
                self.placeTriangle(x: -95.5)
            }
            UIView.addKeyframe(withRelativeStartTime: 0.35, relativeDuration: 0.65) {
                self.track.frame = self.barFrame(x: 0, width: 0)
                self.setFill(0)
                self.placeTriangle(x: 0)
                self.triangle.transform = CGAffineTransform(scaleX: 0.01, y: 0.01)
            }
        } completion: { _ in
            self.removeFromSuperview()
        }
    }

    private final class Gradient: UIView {
        override class var layerClass: AnyClass { CAGradientLayer.self }

        var colors: [UIColor] = [] {
            didSet {
                guard let layer = layer as? CAGradientLayer else { return }
                layer.colors = colors.map(\.cgColor)
                layer.locations = [0.75, 1]
                layer.startPoint = CGPoint(x: 0, y: 0.5)
                layer.endPoint = CGPoint(x: 1, y: 0.5)
            }
        }
    }

    private static func shape(_ path: UIBezierPath, color: UIColor) -> UIView {
        let view = UIView(frame: CGRect(origin: .zero, size: size))
        let layer = CAShapeLayer()
        layer.path = path.cgPath
        layer.fillColor = color.cgColor
        view.layer.addSublayer(layer)
        return view
    }

    /// The same drawing as the launch screen's and Home's.
    private static let outline: UIBezierPath = {
        let path = UIBezierPath()
        let at = { (x: CGFloat, y: CGFloat) in CGPoint(x: x, y: y) }
        path.move(to: at(78.3, 8.8))
        path.addQuadCurve(to: at(71.3, 1.8), controlPoint: at(76.7, 3.4))
        path.addCurve(to: at(40, 0), controlPoint1: at(65, 0), controlPoint2: at(40, 0))
        path.addCurve(to: at(8.7, 1.8), controlPoint1: at(40, 0), controlPoint2: at(15, 0))
        path.addQuadCurve(to: at(1.7, 8.8), controlPoint: at(3.3, 3.4))
        path.addCurve(to: at(0, 28), controlPoint1: at(0, 15), controlPoint2: at(0, 28))
        path.addCurve(to: at(1.7, 47.2), controlPoint1: at(0, 28), controlPoint2: at(0, 41))
        path.addQuadCurve(to: at(8.7, 54.2), controlPoint: at(3.3, 52.6))
        path.addCurve(to: at(40, 56), controlPoint1: at(15, 56), controlPoint2: at(40, 56))
        path.addCurve(to: at(71.3, 54.2), controlPoint1: at(40, 56), controlPoint2: at(65, 56))
        path.addQuadCurve(to: at(78.3, 47.2), controlPoint: at(76.7, 52.6))
        path.addCurve(to: at(80, 28), controlPoint1: at(80, 41), controlPoint2: at(80, 28))
        path.addCurve(to: at(78.3, 8.8), controlPoint1: at(80, 28), controlPoint2: at(80, 15))
        path.close()
        return path
    }()

    private static let arrow: UIBezierPath = {
        let path = UIBezierPath()
        path.move(to: CGPoint(x: 32, y: 40))
        path.addLine(to: CGPoint(x: 53, y: 28))
        path.addLine(to: CGPoint(x: 32, y: 16))
        path.close()
        return path
    }()
}
