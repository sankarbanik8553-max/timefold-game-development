import type { CharacterRecord } from '../../characters/CharacterData';
import { matchesFilter, type PlayerCharacterState, type RosterFilter } from '../../characters/CharacterUnlockSystem';
import { CharacterCard } from './CharacterCard';

const FILTERS: { id: RosterFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'owned', label: 'Owned' }, { id: 'locked', label: 'Locked' },
  { id: 'ultra', label: 'Ultra Powerful' }, { id: 'powerful', label: 'Powerful' }, { id: 'moderate', label: 'Moderate' },
  { id: 'basic', label: 'Basic' }, { id: 'story', label: 'Story' },
];

interface Props {
  characters: readonly CharacterRecord[];
  state: PlayerCharacterState;
  filter: RosterFilter;
  onFilter: (f: RosterFilter) => void;
  selected: string;
  onSelect: (id: string) => void;
}

/** Left side: which heroes to list, and their portraits. */
export function CharacterRoster({ characters, state, filter, onFilter, selected, onSelect }: Props) {
  const shown = characters.filter((c) => matchesFilter(c, filter, state));
  return (
    <section className="roster" aria-label="Character roster">
      <select className="roster-filter" value={filter} aria-label="Show characters" data-testid="roster-filter" onChange={(e) => onFilter(e.target.value as RosterFilter)}>
        {FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
      </select>
      <div className="char-grid" data-testid="char-grid">
        {shown.map((c) => <CharacterCard key={c.id} c={c} state={state} selected={c.id === selected} onSelect={() => onSelect(c.id)} />)}
      </div>
    </section>
  );
}
