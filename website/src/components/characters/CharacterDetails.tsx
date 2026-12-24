import { useState } from 'react';
import type { CharacterRecord } from '../../characters/CharacterData';
import { BLOCK_TEXT, canRecruit, isOwned, type PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { recruitInSave } from '../../services/game/gameSave';
import { setGameSave } from '../../services/game/useGameSave';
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
  if (r.kind === 'ruby') return <RubyRecruit c={c} cost={r.cost} state={state} />;
  return (
    <footer className="det-foot" data-testid="recruit">
      <p><LockIcon /> Free. Joins in Level {r.kind === 'story' ? r.level : 1}{r.kind === 'story' && r.provisional ? ' (planned)' : ''}.</p>
    </footer>
  );
}

/** Unlock with Rubies: a price, then a clear question, then one payment. */
function RubyRecruit({ c, cost, state }: { c: CharacterRecord; cost: number; state: PlayerCharacterState }) {
  const [step, setStep] = useState<'price' | 'ask' | 'paying'>('price');
  const [error, setError] = useState('');
  const check = canRecruit(c.id, state);
  const pay = async () => {
    if (step !== 'ask') return;
    setStep('paying');
    try {
      const r = await recruitInSave(c.id);
      if (r.ok) { play('level'); setGameSave(r.view); return; } // the card now shows them as owned
      setError(BLOCK_TEXT[r.reason]);
    } catch { setError('Could not save. No Rubies were spent.'); }
    setStep('price');
  };
  if (check.ok && step !== 'price') {
    return (
      <footer className="det-foot det-ask" data-testid="recruit" role="group" aria-label={`Unlock ${c.name}`}>
        <p data-testid="unlock-ask"><strong>Unlock {c.name} for <Ruby n={cost} size={16} />?</strong> You keep {state.rubies - cost}. {c.name} joins your lobby; levels to play them in come later.</p>
        <button type="button" className="det-no" disabled={step === 'paying'} data-testid="unlock-no" onClick={() => { play('tap'); setStep('price'); }}>Not now</button>
        <button type="button" className="det-use" disabled={step === 'paying'} data-testid="unlock-yes" onClick={() => void pay()} autoFocus>Unlock</button>
      </footer>
    );
  }
  return (
    <footer className="det-foot" data-testid="recruit">
      <p data-testid="unlock-reason" role="status">{error || (check.ok ? <>You have <Ruby n={state.rubies} size={16} /></> : <>{BLOCK_TEXT[check.reason]}{check.reason === 'insufficient' && ` You have ${state.rubies}.`}</>)}</p>
      <button type="button" className="det-use" disabled={!check.ok} data-testid="unlock-btn" onClick={() => { play('tap'); setError(''); setStep('ask'); }}>Unlock · <Ruby n={cost} size={20} /></button>
    </footer>
  );
}
