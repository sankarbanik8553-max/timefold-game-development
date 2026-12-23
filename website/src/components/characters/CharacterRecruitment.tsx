import type { CharacterRecord } from '../../characters/CharacterData';
import { RUBY_INTRO_LEVEL } from '../../characters/CharacterData';
import { BLOCK_TEXT, canRecruit, isOwned, walletActive, type PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { CheckIcon, LockIcon } from '../navigation/icons';
import { Ruby } from './TierBadge';

export function CharacterRecruitment({ c, state }: { c: CharacterRecord; state: PlayerCharacterState }) {
  const owned = isOwned(c, state);
  const r = c.recruitment;
  let body: React.ReactNode;
  if (owned) {
    body = <p className="rec-owned"><CheckIcon /> {r.kind === 'start' ? 'Owned — your starting character.' : 'Owned — in your party.'}</p>;
  } else if (r.kind === 'story') {
    body = (
      <>
        <p className="rec-line"><LockIcon /><span>Free — joins through the story in <strong>Level {r.level}</strong>{r.provisional ? ' (proposed, not final)' : ''}.</span></p>
        <p className="muted small">Story companions can't be bought with Rubies.</p>
      </>
    );
  } else if (r.kind === 'ruby') {
    const check = canRecruit(c.id, state);
    body = (
      <>
        <div className="rec-row">
          <div className="rec-wallet">
            <span className="muted small">Your Rubies</span>
            <strong>{walletActive(state) ? <Ruby n={state.rubies} size={22} /> : 'Wallet opens at Level ' + RUBY_INTRO_LEVEL}</strong>
          </div>
          <div className="rec-cost"><span className="muted small">Cost</span><strong><Ruby n={r.cost} size={22} /></strong></div>
          <button type="button" className="rec-btn" disabled={!check.ok} data-testid="unlock-btn">
            Unlock Character
          </button>
        </div>
        {!check.ok && <p className="rec-why" data-testid="unlock-reason">{BLOCK_TEXT[check.reason]}</p>}
        <details className="rec-how">
          <summary>How to obtain Rubies</summary>
          <p>Rubies are found from Level {RUBY_INTRO_LEVEL}. No real money is involved.</p>
          <ul>
            <li>Solve optional extra puzzles</li>
            <li>Find hidden rooms and secret treasures</li>
            <li>Complete mystery encounters</li>
            <li>Finish optional exploration challenges</li>
          </ul>
        </details>
      </>
    );
  }
  return (
    <section className="recruit" aria-label="Recruitment" data-testid="recruit">
      <h4><img src="ui/skills/ruby.png" alt="" width={26} height={26} /> Recruitment</h4>
      {body}
    </section>
  );
}
