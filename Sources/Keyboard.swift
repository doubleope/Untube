import WebKit

extension WKWebView {
    /// Takes away the bar with arrows and a tick that web pages get above the keyboard. Scrolling
    /// puts the keyboard away in place of the tick.
    func hideKeyboardBar() {
        scrollView.keyboardDismissMode = .onDrag
        // The bar belongs to a private view inside, which offers no way to turn it off.
        guard let content = scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }),
              let original = object_getClass(content) else { return }
        let name = "Barless" + NSStringFromClass(original)
        if let known = NSClassFromString(name) {
            object_setClass(content, known)
            return
        }
        let selector = #selector(getter: UIResponder.inputAccessoryView)
        guard let barless = objc_allocateClassPair(original, name, 0),
              let method = class_getInstanceMethod(UIResponder.self, selector) else { return }
        let nothing: @convention(block) (AnyObject) -> UIView? = { _ in nil }
        class_addMethod(barless, selector, imp_implementationWithBlock(nothing), method_getTypeEncoding(method))
        objc_registerClassPair(barless)
        object_setClass(content, barless)
    }
}
