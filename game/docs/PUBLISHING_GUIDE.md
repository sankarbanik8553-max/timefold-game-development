# Publishing Guide

> Status: **not ready to publish.** Placeholder art/audio, one prototype level, no device testing.

## itch.io (HTML5)
1. `npm ci`
2. `npm run package:itch` → `release/TIMEFOLD_ITCHIO.zip` (index.html at the zip root — verified by the script).
3. itch.io → Create new project → Kind: HTML → upload the zip → tick "This file will be played in the browser".
4. Viewport 1280×720, enable "Mobile friendly" (landscape) and "Fullscreen button".
5. Keep it as a draft/restricted page until it is actually release-ready.

## Android (Capacitor) — steps to run on a machine with Android Studio/SDK
This cloud container has Java 21 + Gradle but **no Android SDK**, so no APK/AAB was produced.
```bash
npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android
npx cap init TIMEFOLD com.timefold.game --web-dir=dist
npm run build && npx cap add android && npx cap sync android
npx cap open android          # Android Studio → Run (debug APK on a USB/emulator device)
# or: cd android && ./gradlew assembleDebug   → app/build/outputs/apk/debug/app-debug.apk
```
- Lock orientation to landscape in `AndroidManifest.xml` (`android:screenOrientation="sensorLandscape"`).
- Release AAB: `./gradlew bundleRelease` with a signing keystore you create and keep private
  (Play App Signing recommended). Publishing on Google Play requires a developer account held by an adult
  (18+) — if you're younger, a parent/guardian must own the account.

## Quick phone preview without an APK
`npm run dev` prints a LAN URL (`--host`); open it on a phone on the same network. From the cloud
container that isn't reachable — use the itch.io draft page or a private hosted preview instead.

## Pre-release checklist
Final art & audio with recorded licences (ASSET_MANIFEST) · all 20 levels · device testing matrix
(TESTING_CHECKLIST) · privacy policy (save data is local only; no tracking) · store assets · age rating questionnaire.
