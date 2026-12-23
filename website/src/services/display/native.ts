import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** True inside the installed Android app, false in every browser. */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/**
 * The phone's Back button in the app: an open panel closes (they all listen for Escape), any other
 * page returns to the lobby, and the lobby itself leaves the app in the background.
 */
export function bindAndroidBack(): void {
  if (!isNativeApp()) return;
  void NativeApp.addListener('backButton', () => {
    const panel = document.querySelector('.lobby-panel');
    if (panel) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    else if (!/^#?\/?$/.test(location.hash)) location.hash = '#/';
    else void NativeApp.minimizeApp();
  });
}
