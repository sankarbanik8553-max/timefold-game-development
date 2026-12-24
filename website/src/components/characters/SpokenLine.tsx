import type { Spoken } from '../../characters/useHeroSpeech';

/** The words a hero is saying, on one slim line. */
export function SpokenLine({ said, name }: { said: Spoken | null; name: string }) {
  if (!said) return null;
  return (
    <p className="spoken" data-testid="subtitle" aria-live="polite">
      <span className="sr-only">{name}: </span><q>{said.text}</q>{said.muted && <small>Sound is off</small>}
    </p>
  );
}
