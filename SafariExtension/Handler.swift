import Foundation

/// The extension is all script, but iOS still wants something to send its messages to.
@objc(Handler)
final class Handler: NSObject, NSExtensionRequestHandling {
    func beginRequest(with context: NSExtensionContext) {
        context.completeRequest(returningItems: nil)
    }
}
