import SwiftUI

@main
struct TubeApp: App {
    var body: some Scene {
        WindowGroup {
            YouTubeView()
                .ignoresSafeArea(edges: .bottom)
                .background(Color.black)
                .preferredColorScheme(.dark)
        }
    }
}
