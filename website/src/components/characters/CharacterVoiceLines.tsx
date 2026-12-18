import type { CharacterRecord } from '../../characters/CharacterData';
import { VOICE_CATEGORIES } from '../../characters/CharacterData';
import { dialogueFor } from '../../characters/CharacterDialogue';
import { requestLine } from '../../characters/VoicePlayer';
import { PlayIcon } from '../navigation/icons';

/** Voice tab: every recorded line with a play button (the 3D character speaks it in the showcase). */
export function CharacterVoiceLines({ c }: { c: CharacterRecord }) {
  const lines = dialogueFor(c.id);
  if (c.voice.status !== 'generated' || lines.length === 0) {
    return (
      <div className="voice" data-testid="voice">
        <p><strong>Voice direction:</strong> {c.voice.direction}</p>
        <p className="note">No voice lines are written or recorded for {c.name} yet.</p>
        <ul className="voice-cats">
          {VOICE_CATEGORIES.map((v) => <li key={v}><span>{v}</span><em>Not recorded yet</em></li>)}
        </ul>
      </div>
    );
  }
  return (
    <div className="voice" data-testid="voice">
      <p><strong>Voice direction:</strong> {c.voice.direction}</p>
      <p className="note">{lines.length} lines, written for {c.name} from their abilities and story and voiced with ElevenLabs (AI voice). Press a line to hear it — {c.name} speaks it on the stage.</p>
      <ul className="voice-lines">
        {lines.map((l) => (
          <li key={l.key}>
            <button type="button" className="line-play" onClick={() => requestLine(c.id, l.key, true)} aria-label={`Play: ${l.text}`} data-line={l.key}>
              <PlayIcon />
            </button>
            <div>
              <span className="line-cat">{l.category}</span>
              <q>{l.text}</q>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
