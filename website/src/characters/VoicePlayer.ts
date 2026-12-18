/**
 * Plays character dialogue (ElevenLabs recordings in public/audio/characters). One line at a time: a new
 * line stops the previous one. Components ask for a line through `requestLine`; the showcase listens so
 * the 3D character can gesture while the line plays and show its subtitle.
 */
import { audioSrc, dialogueFor, type DialogueLine } from './CharacterDialogue';

export interface LineRequest { characterId: string; line: DialogueLine; /** true when the visitor pressed a play button */ explicit: boolean }

const listeners = new Set<(r: LineRequest) => void>();
let current: HTMLAudioElement | null = null;

export function onLineRequest(fn: (r: LineRequest) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function requestLine(characterId: string, key: string, explicit: boolean): void {
  const line = dialogueFor(characterId).find((l) => l.key === key);
  if (line) listeners.forEach((l) => l({ characterId, line, explicit }));
}

/** Rough speaking time when a line is shown without audio (subtitle only). */
export const readingMs = (text: string) => Math.max(2200, text.length * 62);

/**
 * Plays one line. Resolves when it ends, is stopped, or cannot play (browser autoplay rules): the
 * result says whether audio actually played.
 */
export function playLine(characterId: string, key: string): { done: Promise<boolean>; stop: () => void } {
  stopLine();
  const a = new Audio(audioSrc(characterId, key));
  a.volume = 0.95;
  current = a;
  let settle: (played: boolean) => void = () => {};
  let started = false;
  const done = new Promise<boolean>((res) => { settle = res; });
  a.addEventListener('playing', () => { started = true; });
  a.addEventListener('ended', () => settle(true));
  a.addEventListener('error', () => settle(false));
  a.addEventListener('pause', () => { if (!a.ended) settle(started); });
  a.play().catch(() => settle(false));
  return { done, stop: () => { a.pause(); } };
}

export function stopLine(): void {
  if (current) { current.pause(); current = null; }
}
