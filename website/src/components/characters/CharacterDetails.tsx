import { useState } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import { BLOCK_TEXT, canRecruit, isOwned, type PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { TierBadge, Ruby } from './TierBadge';
import { CharacterSkills } from './CharacterSkills';
import { LockIcon, NextIcon } from '../navigation/icons';
import { play } from '../../services/audio/sfx';

/** Right side: name, skills, story, and what the player can do with this hero. */
export function CharacterDetails({ c, state, inLobby, onChoose }: { c: CharacterRecord; state: PlayerCharacterState; inLobby: boolean; onChoose: () => void }) {
  const [full, setFull] = useState(false);
  return (
    <section className="details" style={{ ['--accent' as string]: c.accent }} aria-label={`${c.name} details`} data-testid="details">
      <header className="det-head">
        <h2>{c.name}</h2>
        <p><span>{c.title}</span><TierBadge tier={c.tier} small /></p>
      </header>
      <div className="det-body">
        {!full && <><h3 className="bar-h">Skills</h3><CharacterSkills c={c} /></>}
        <div className="det-row"><h3 className="bar-h">Story</h3>
          <button type="button" className="det-more" aria-expanded={full} data-testid="story-more" onClick={() => { play('tap'); setFull(!full); }}>
            {full ? 'Show skills' : 'Full story'} <NextIcon />
          </button>
        </div>
        <div className="story" data-testid="story">
          {full
            ? <>{c.biography.map((p) => <p key={p}>{p}</p>)}<p>{c.recruitmentStory}</p></>
            : <p>{c.overview}</p>}
        </div>
      </div>
      <Status c={c} state={state} inLobby={inLobby} onChoose={onChoose} />
    </section>
  );
}

function Status({ c, state, inLobby, onChoose }: { c: CharacterRecord; state: PlayerCharacterState; inLobby: boolean; onChoose: () => void }) {
  const r = c.recruitment;
  if (isOwned(c, state)) {
    return (
      <footer className="det-foot" data-testid="recruit">
        <button type="button" className="det-use" disabled={inLobby} onClick={onChoose} data-testid="use-hero">{inLobby ? 'In your lobby' : 'Show in lobby'}</button>
      </footer>
    );
  }
  if (r.kind === 'ruby') {
    const check = canRecruit(c.id, state);
    return (
      <footer className="det-foot" data-testid="recruit">
        {!check.ok && <p data-testid="unlock-reason">{BLOCK_TEXT[check.reason]}</p>}
        <button type="button" className="det-use" disabled data-testid="unlock-btn">Unlock · <Ruby n={r.cost} size={20} /></button>
      </footer>
    );
  }
  return (
    <footer className="det-foot" data-testid="recruit">
      <p><LockIcon /> Free. Joins in Level {r.kind === 'story' ? r.level : 1}{r.kind === 'story' && r.provisional ? ' (planned)' : ''}.</p>
    </footer>
  );
}
