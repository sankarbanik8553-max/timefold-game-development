import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** True inside the installed Android app, false in every browser. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** Route the phone's Back button to the game; when the game has nothing to close, leave the app in the background. */
export function bindAndroidBack(handle: () => boolean): void {
  if (!isNativeApp()) return;
  void App.addListener('backButton', () => {
    if (!handle()) void App.minimizeApp();
  });
}
