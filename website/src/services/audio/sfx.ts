/** Website sound effects (ElevenLabs). Off until the visitor turns sound on. Only the title's own sound plays before that. */
export type SfxName = 'tap' | 'region' | 'level' | 'locked' | 'panel' | 'zoom';
const FILES: Record<SfxName, string> = {
  tap: 'audio/tap.mp3', region: 'audio/region.mp3', level: 'audio/level.mp3',
  locked: 'audio/locked.mp3', panel: 'audio/panel.mp3', zoom: 'audio/zoom.mp3',
};
const VOLUME: Record<SfxName, number> = { tap: 0.45, region: 0.5, level: 0.5, locked: 0.45, panel: 0.35, zoom: 0.3 };
const KEY = 'timefold-site:sound';

let enabled = (() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } })();
const cache = new Map<SfxName, HTMLAudioElement>();
let ambience: HTMLAudioElement | null = null;
const listeners = new Set<(on: boolean) => void>();

export const soundOn = () => enabled;

export function setSound(on: boolean): void {
  enabled = on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked: this visit only */ }
  if (on) startAmbience(); else ambience?.pause();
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

function startAmbience(): void {
  if (!ambience) { ambience = new Audio('audio/ambience.mp3'); ambience.loop = true; ambience.volume = 0.22; }
  void ambience.play().catch(() => {});
}

/** The title entrance has sound unless the player has switched sound off. */
export const titleSoundAllowed = (): boolean => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };

/** Called after the first user gesture so ambience can start if sound was left on. */
export function resumeAfterGesture(): void { if (enabled) startAmbience(); }
