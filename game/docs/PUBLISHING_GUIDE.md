# Publishing Guide

> Status: **not ready to publish.** Placeholder art/audio, one prototype level, no device testing.

## itch.io (HTML5)
1. `npm ci`
2. `npm run package:itch` → `release/TIMEFOLD_ITCHIO.zip` (index.html at the zip root — verified by the script).
3. itch.io → Create new project → Kind: HTML → upload the zip → tick "This file will be played in the browser".
4. Viewport 1280×720, enable "Mobile friendly" (landscape) and "Fullscreen button".
5. Keep it as a draft/restricted page until it is actually release-ready.

## Android (Capacitor)
The Android project is in `android/` (Capacitor 8, app id `com.timefold.game`, Android 7.0 or newer, landscape,
full screen). It packages the same web build, so the browser game and the app are one codebase.

Needs Node 22+, JDK 21 and the Android SDK (platform 36, build-tools 36); set `ANDROID_HOME`.
```bash
npm ci
npm run android:apk    # → android/app/build/outputs/apk/debug/app-debug.apk
```
- Run `npm run android:sync` after any game change if you build from Android Studio instead.
- `npm run logo` regenerates every logo and icon size (app, game and website) from `branding/logo-hero.jpg` and `branding/logo-wordmark.png` (needs Python, Pillow and numpy).
- **Installing a test build**: copy the APK to the phone, open it, and allow installs from that app when asked.
- **Test builds are signed with a debug key made on the build machine.** An APK built on a different machine has a
  different key, so Android refuses it as an update: the old app must be uninstalled first, which deletes its saves.
- **Google Play** needs an AAB (`cd android && ./gradlew bundleRelease`) signed with a release key you create and
  keep private. Never commit it (`*.jks`, `*.keystore` and `keystore.properties` are git-ignored). Raise
  `versionCode` in `android/app/build.gradle` for every upload. A Play developer account must be held by an adult
  (18+); if you're younger, a parent or guardian must own the account.

## Quick phone preview without an APK
`npm run dev` prints a LAN URL (`--host`); open it on a phone on the same network. From the cloud
container that isn't reachable — use the itch.io draft page or a private hosted preview instead.

## Pre-release checklist
Final art & audio with recorded licences (ASSET_MANIFEST) · all 50 levels · device testing matrix
(TESTING_CHECKLIST) · privacy policy (save data is local only; no tracking) · store assets · age rating questionnaire.
