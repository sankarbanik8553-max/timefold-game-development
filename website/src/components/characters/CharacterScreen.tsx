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
    if (reveal && window.matchMedia('(max-width: 760px) and (orientation: portrait)').matches) {
      requestAnimationFrame(() => document.querySelector('[data-testid="showcase"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };
  return (
    <main className="char-screen">
      <div className="char-col-left">
        <CharacterRoster characters={CHARACTERS} state={state} filter={filter} onFilter={(f) => { play('tap'); setFilter(f); }} selected={c.id} onSelect={(to) => go(to, true)} />
      </div>
      <CharacterViewer c={c} onPrev={() => go(neighbour(c.id, -1).id)} onNext={() => go(neighbour(c.id, 1).id)} />
      <CharacterDetails key={c.id} c={c} state={state} />
    </main>
  );
}
