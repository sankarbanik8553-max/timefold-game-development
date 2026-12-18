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

export function CharacterRoster({ characters, state, filter, onFilter, selected, onSelect }: Props) {
  const shown = characters.filter((c) => matchesFilter(c, filter, state));
  return (
    <section className="panel frame roster" aria-label="Character roster">
      <h3><img className="h-icon" src="ui/icons/regions.png" alt="" width={34} height={34} />Characters ({characters.length})</h3>
      <div className="filters" role="group" aria-label="Filter characters">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" className={`filter${filter === f.id ? ' active' : ''}`} aria-pressed={filter === f.id}
            data-filter={f.id} onClick={() => onFilter(f.id)}>{f.label}</button>
        ))}
      </div>
      {shown.length ? (
        <div className="char-grid" data-testid="char-grid">
          {shown.map((c) => <CharacterCard key={c.id} c={c} state={state} selected={c.id === selected} onSelect={() => onSelect(c.id)} />)}
        </div>
      ) : <p className="muted empty">No characters match this filter yet.</p>}
    </section>
  );
}
