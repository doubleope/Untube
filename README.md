<img src="Sources/Assets.xcassets/AppIcon-blue.appiconset/icon.png" width="96" alt="MeTube's icon">

# MeTube

A calmer YouTube for iPhone. It works much like the YouTube app, without the parts that pull you in:

- The home feed. Home is a search field and the video you were last watching
- Shorts. One you open anyway plays as an ordinary video
- Suggestions under, over and after videos, and autoplay

Underneath, it is YouTube's own mobile site in a web view, so signing in works as it does there. MeTube does not block ads, and it has no server and no tracking of its own.

## Building it

You need a Mac with Xcode, [XcodeGen](https://github.com/yonaskolb/XcodeGen) and an iPhone or simulator with iOS 17 or later.

1. In `project.yml`, change `DEVELOPMENT_TEAM` and `PRODUCT_BUNDLE_IDENTIFIER` to your own. The simulator needs neither.
2. Create the Xcode project:

   ```bash
   xcodegen generate
   ```
3. Open `MeTube.xcodeproj` and run it.

## How it works

The Swift code holds the web views, the miniplayer and the tab bar. Everything that changes the site is in the JavaScript files in `Sources`, about one per feature.

It depends on how YouTube's site is built, so a change there can break a feature. [CHECKS.md](CHECKS.md) lists what each one relies on and how to test it. Menu features expect YouTube in English.

Swiping up to picture-in-picture uses a private iOS command to go to the Home Screen, which the App Store does not allow.

## License

[GPL-3.0](LICENSE). Copyright (C) 2026 Opeyemi Openiyi.

MeTube is not affiliated with or endorsed by YouTube or Google.
