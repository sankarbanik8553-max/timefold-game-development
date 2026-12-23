import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** True inside the installed Android app, false in every browser. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** Set by the lobby (website/src/services/game/launcher.ts) when it opens the game, so the game can offer the way back. */
const FROM_LOBBY_KEY = 'timefold:from-lobby';

/** True when the game was opened from the lobby, which is then one folder up. */
export function openedFromLobby(): boolean {
  try { return sessionStorage.getItem(FROM_LOBBY_KEY) === '1'; } catch { return false; }
}

/** `replace` keeps the browser's own Back button from bouncing between the two pages. */
export function goToLobby(): void {
  location.replace('../index.html');
}

/** Route the phone's Back button to the game; when the game has nothing to close, go to the lobby, or leave the app in the background. */
export function bindAndroidBack(handle: () => boolean): void {
  if (!isNativeApp()) return;
  void App.addListener('backButton', () => {
    if (handle()) return;
    if (openedFromLobby()) goToLobby();
    else void App.minimizeApp();
  });
}
