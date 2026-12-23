import { retryMusic, setMusicAllowed } from './lobbyMusic';

/** Website sound effects (ElevenLabs). On unless the player has switched sound off; the same switch is the lobby music's. */
export type SfxName = 'tap' | 'region' | 'level' | 'locked' | 'panel' | 'zoom';
const FILES: Record<SfxName, string> = {
  tap: 'audio/tap.mp3', region: 'audio/region.mp3', level: 'audio/level.mp3',
  locked: 'audio/locked.mp3', panel: 'audio/panel.mp3', zoom: 'audio/zoom.mp3',
};
const VOLUME: Record<SfxName, number> = { tap: 0.45, region: 0.5, level: 0.5, locked: 0.45, panel: 0.35, zoom: 0.3 };
const KEY = 'timefold-site:sound';

let enabled = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
const cache = new Map<SfxName, HTMLAudioElement>();
const listeners = new Set<(on: boolean) => void>();

export const soundOn = () => enabled;

export function setSound(on: boolean): void {
  enabled = on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: this visit only */ }
  setMusicAllowed(on);
  listeners.forEach((l) => l(on));
}

export function onSoundChange(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function play(name: SfxName): void {
  if (!enabled) return;
  let a = cache.get(name);
  if (!a) { a = new Audio(FILES[name]); a.volume = VOLUME[name]; cache.set(name, a); }
  const node = a.cloneNode() as HTMLAudioElement;
  node.volume = VOLUME[name];
  void node.play().catch(() => { /* blocked until a user gesture; ignore */ });
}

setMusicAllowed(enabled);

/** Browsers allow sound only after the first touch: try the music again then. */
export const resumeAfterGesture = retryMusic;
