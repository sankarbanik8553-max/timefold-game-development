import { useState } from 'react';
import { CHARACTERS, characterById, neighbour } from '../../characters/CharacterRegistry';
import { stateFromSave, type RosterFilter } from '../../characters/CharacterUnlockSystem';
import { useGameSave } from '../../services/game/useGameSave';
import { navigate } from '../../utils/router';
import { play } from '../../services/audio/sfx';
import { CharacterRoster } from './CharacterRoster';
import { CharacterViewer } from './CharacterViewer';
import { CharacterDetails } from './CharacterDetails';

/** The dedicated Characters section (#/characters/<id>): roster · showcase · details. */
export function CharacterScreen({ id }: { id?: string }) {
  const c = (id && characterById(id)) || CHARACTERS[0];
  const [filter, setFilter] = useState<RosterFilter>('all');
  const { view } = useGameSave();
  const state = stateFromSave(view);
  const go = (to: string, reveal = false) => {
    play('panel');
    navigate({ page: 'characters', id: to });
    // On phones the showcase sits below the roster: bring it into view after picking a card.
    if (reveal && window.matchMedia('(max-width: 760px)').matches) {
      requestAnimationFrame(() => document.querySelector('[data-testid="showcase"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };
  return (
    <main className="char-screen">
      <div className="char-col-left">
        <CharacterRoster characters={CHARACTERS} state={state} filter={filter} onFilter={(f) => { play('tap'); setFilter(f); }} selected={c.id} onSelect={(to) => go(to, true)} />
        <aside className="panel frame ruby-info" aria-label="Ruby recruitment">
          <img src="ui/skills/ruby.png" alt="" width={64} height={64} />
          <div>
            <h4>Ruby Recruitment</h4>
            <p>Rubies are rare Chronari crystals found from Level 12 (Echo Caverns) in optional puzzles, hidden rooms and mystery encounters. They recruit special characters. No real money is involved.</p>
          </div>
        </aside>
        <p className="muted small state-note">{view.exists ? 'Party from your saved game in this browser.' : "No saved game in this browser yet: showing a new player's party."} Rubies arrive in Level 12.</p>
      </div>
      <CharacterViewer c={c} onPrev={() => go(neighbour(c.id, -1).id)} onNext={() => go(neighbour(c.id, 1).id)} />
      <CharacterDetails key={c.id} c={c} state={state} />
    </main>
  );
}
