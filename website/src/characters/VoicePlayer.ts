/** Plays the heroes' recorded lines, one at a time: a new line stops the previous one. */
import { audioSrc } from './CharacterDialogue';

let current: HTMLAudioElement | null = null;

/** How long a line stays on screen when it is shown without sound. */
export const readingMs = (text: string) => Math.max(1800, text.length * 62);

/** Plays one line. Resolves when it ends, is stopped, or cannot play (browser autoplay rules): the result says whether it was heard. */
export function playLine(characterId: string, key: string): Promise<boolean> {
  stopLine();
  const a = new Audio(audioSrc(characterId, key));
  a.volume = 0.95;
  current = a;
  let started = false;
  return new Promise((settle) => {
    a.addEventListener('playing', () => { started = true; });
    a.addEventListener('ended', () => settle(true));
    a.addEventListener('error', () => settle(false));
    a.addEventListener('pause', () => { if (!a.ended) settle(started); });
    a.play().catch(() => settle(false));
  });
}

export function stopLine(): void {
  if (current) { current.pause(); current = null; }
}
