import SwiftUI

@main
struct TubeApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    var body: some Scene {
        WindowGroup {
            YouTubeView()
                .ignoresSafeArea(edges: .bottom)
                .background(Color.black)
                .preferredColorScheme(.dark)
        }
    }
}
