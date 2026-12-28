import SwiftUI

@main
struct MineTubeApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var isFullscreen = false

    var body: some Scene {
        WindowGroup {
            YouTubeView(isFullscreen: $isFullscreen)
                .ignoresSafeArea(edges: isFullscreen ? .all : .bottom)
                .background(Color.black)
                .statusBarHidden(isFullscreen)
                .persistentSystemOverlays(isFullscreen ? .hidden : .automatic)
                .preferredColorScheme(.dark)
        }
    }
}
