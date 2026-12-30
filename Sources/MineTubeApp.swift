import SwiftUI

@main
struct MineTubeApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var isFullscreen = false

    var body: some Scene {
        WindowGroup {
            YouTubeView(isFullscreen: $isFullscreen)
                .ignoresSafeArea(edges: isFullscreen ? .all : .bottom)
                // The status bar shows this, so it matches the page below it.
                .background(isFullscreen ? Color.black : Color(YouTubeView.pageColor))
                .statusBarHidden(isFullscreen)
                .persistentSystemOverlays(isFullscreen ? .hidden : .automatic)
                .preferredColorScheme(.dark)
        }
    }
}
