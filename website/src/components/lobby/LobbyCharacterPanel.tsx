import { useEffect } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import { isOwned, type PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { CharacterDetails } from '../characters/CharacterDetails';
import { CloseIcon, CubeIcon, PlayIcon } from '../navigation/icons';
import { navigate } from '../../utils/router';
import { play } from '../../services/audio/sfx';

const CLIP_LABEL: Record<string, string> = { idle: 'Idle', talk: 'Talk', walk: 'Walk', run: 'Run', jump: 'Jump' };

/** Character information over the lobby: the same details as the Characters section, plus their animations in the scene. */
export function LobbyCharacterPanel({ c, state, isHero, clips, onPlayClip, onMakeHero, onClose }: {
  c: CharacterRecord; state: PlayerCharacterState; isHero: boolean; clips: string[];
  onPlayClip: (name: string) => void; onMakeHero: () => void; onClose: () => void;
}) {
  const owned = isOwned(c, state);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const animations = (
    <div className="anim-list" data-testid="anim-list">
      {clips.length === 0
        ? <p className="muted">{owned ? 'The model is still loading.' : 'Animations play once this character is loaded in the sanctum (Low graphics shows only your party).'}</p>
        : clips.map((n) => (
          <button key={n} type="button" className="anim-btn" data-clip={n} onClick={() => { play('tap'); onPlayClip(n); }}>
            <PlayIcon /> {CLIP_LABEL[n] ?? n}
          </button>
        ))}
      <p className="muted small">Ability animations are not made yet; these are the model's own clips.</p>
    </div>
  );
  return (
    <aside className="lobby-panel" role="dialog" aria-label={`${c.name} information`} data-testid="lobby-panel" data-char={c.id}>
      <div className="lp-bar">
        <span className={`lp-status${owned ? ' owned' : ''}`}>{isHero ? 'In the sanctum' : owned ? 'In your party' : 'Not in your party yet'}</span>
        {owned && !isHero && <button type="button" className="lp-btn" onClick={onMakeHero} data-testid="make-hero">Stand in the centre</button>}
        <button type="button" className="lp-btn" onClick={() => { play('panel'); navigate({ page: 'characters', id: c.id }); }}><CubeIcon /> Full profile</button>
        <button type="button" className="lp-close" onClick={onClose} aria-label="Close character information" data-testid="panel-close"><CloseIcon /></button>
      </div>
      <CharacterDetails key={c.id} c={c} state={state} extra={{ label: 'Animations', content: animations }} />
    </aside>
  );
}
