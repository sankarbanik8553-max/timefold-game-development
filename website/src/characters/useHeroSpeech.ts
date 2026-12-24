import { useCallback, useEffect, useRef, useState } from 'react';
import { soundOn } from '../services/audio/sfx';
import { dialogueFor, moveFor } from './CharacterDialogue';
import { playLine, readingMs, stopLine } from './VoicePlayer';

/** The part of a 3D stage that acts a line out. */
export interface Performer { perform(move: 'power' | 'talk'): void; rest(): void }
export interface Spoken { text: string; muted: boolean }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Tap to speak, shared by the lobby and the Characters page. Each call to `speak` says the hero's next
 * line (the introduction first) while they act it out; the words show as a subtitle until it is over.
 * With the site's sound off the line is shown and acted, not heard.
 */
export function useHeroSpeech(id: string, stage: () => Performer | null): { said: Spoken | null; speak: () => void } {
  const [said, setSaid] = useState<Spoken | null>(null);
  const token = useRef(0);
  const next = useRef(0);
  const stageRef = useRef(stage);
  stageRef.current = stage;

  useEffect(() => {
    next.current = 0;
    return () => { token.current++; stopLine(); setSaid(null); };
  }, [id]);

  const speak = useCallback(() => {
    const lines = dialogueFor(id);
    if (!lines.length) return;
    const line = lines[next.current++ % lines.length];
    const mine = ++token.current;
    const audible = soundOn();
    setSaid({ text: line.text, muted: !audible });
    stageRef.current()?.perform(moveFor(line.key));
    void (async () => {
      const heard = audible && await playLine(id, line.key);
      if (!heard && mine === token.current) await sleep(readingMs(line.text));
      if (mine !== token.current) return;
      stageRef.current()?.rest();
      await sleep(700);
      if (mine === token.current) setSaid(null);
    })();
  }, [id]);

  return { said, speak };
}
