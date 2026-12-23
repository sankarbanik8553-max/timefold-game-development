// Browser full screen for the website (the game page has its own button).
// Handles the older webkit-prefixed API (Safari on iPad). iPhone Safari has no element full screen,
// and a page embedded without permission to go full screen reports it as unavailable.

import { isNativeApp } from './native';

type WebkitDoc = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type WebkitEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

const doc = () => document as WebkitDoc;

export function fullscreenSupported(): boolean {
  if (isNativeApp()) return false; // the app is always full screen
  if (typeof document === 'undefined') return false;
  return !!(document.fullscreenEnabled || doc().webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  return !!(document.fullscreenElement || doc().webkitFullscreenElement);
}

/** Enter or leave full screen. Must be called from a click or key press. Resolves to the new state. */
export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (isFullscreen()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else await doc().webkitExitFullscreen?.();
    } else {
      const el = document.documentElement as WebkitEl;
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else await el.webkitRequestFullscreen?.();
    }
  } catch {
    /* refused by the browser: the state simply does not change */
  }
  return isFullscreen();
}

export function onFullscreenChange(cb: (on: boolean) => void): () => void {
  const h = () => cb(isFullscreen());
  document.addEventListener('fullscreenchange', h);
  document.addEventListener('webkitfullscreenchange', h);
  return () => {
    document.removeEventListener('fullscreenchange', h);
    document.removeEventListener('webkitfullscreenchange', h);
  };
}
