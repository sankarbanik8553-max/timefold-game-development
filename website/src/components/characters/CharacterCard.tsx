import type { CharacterRecord } from '../../characters/CharacterData';
import { cardStatus, isOwned, type PlayerCharacterState } from '../../characters/CharacterUnlockSystem';
import { CheckIcon, LockIcon } from '../navigation/icons';
import { Ruby } from './TierBadge';
import { TIER_LABEL } from '../../characters/CharacterData';

export function CharacterCard({ c, state, selected, onSelect }: { c: CharacterRecord; state: PlayerCharacterState; selected: boolean; onSelect: () => void }) {
  const owned = isOwned(c, state);
  const status = cardStatus(c, state);
  return (
    <button
      type="button"
      className={`char-card tier-${c.tier}${selected ? ' selected' : ''}${owned ? ' owned' : ' locked'}`}
      style={{ ['--accent' as string]: c.accent }}
      onClick={onSelect}
      aria-pressed={selected}
      data-character={c.id}
      aria-label={`${c.name}, ${c.title}. ${TIER_LABEL[c.tier]}. ${owned ? 'Owned' : c.recruitment.kind === 'ruby' ? `${c.recruitment.cost} Rubies` : status}`}
    >
      <img className="chc-portrait" src={c.portrait} alt="" loading="lazy" />
      <span className="chc-shade" />
      <span className="chc-name">{c.name}</span>
      <span className={`chc-status${owned ? ' is-owned' : ''}`}>
        {owned ? <><CheckIcon /> Owned</> : c.recruitment.kind === 'ruby' ? <Ruby n={status} size={16} /> : <><LockIcon /> {status}</>}
      </span>
    </button>
  );
}
