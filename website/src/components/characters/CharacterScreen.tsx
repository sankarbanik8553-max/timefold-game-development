import { useState } from 'react';
import { CHARACTERS, characterById } from '../../characters/CharacterRegistry';
import { stateFromSave, type RosterFilter } from '../../characters/CharacterUnlockSystem';
import { useGameSave } from '../../services/game/useGameSave';
import { lobbyHero, setLobbyHero } from '../../services/lobbyHero';
import { navigate } from '../../utils/router';
import { play } from '../../services/audio/sfx';
import { CharacterRoster } from './CharacterRoster';
import { CharacterViewer } from './CharacterViewer';
import { CharacterDetails } from './CharacterDetails';

/** The Characters section (#/characters/<id>): portraits · the hero in the open scene · skills and story. */
export function CharacterScreen({ id }: { id?: string }) {
  const [hero, setHero] = useState(lobbyHero);
  const c = (id && characterById(id)) || CHARACTERS[0];
  const [filter, setFilter] = useState<RosterFilter>('all');
  const { view } = useGameSave();
  const state = stateFromSave(view);
  const go = (to: string) => {
    play('panel');
    navigate({ page: 'characters', id: to });
    // upright phones stack the page: bring the hero back into view
    if (matchMedia('(orientation: portrait)').matches) requestAnimationFrame(() => document.querySelector('[data-testid="showcase"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  return (
    <main className="char-screen">
      <div className="char-backdrop" aria-hidden="true" />
      <CharacterRoster characters={CHARACTERS} state={state} filter={filter} onFilter={(f) => { play('tap'); setFilter(f); }} selected={c.id} onSelect={go} />
      <CharacterViewer c={c} />
      <CharacterDetails key={c.id} c={c} state={state} inLobby={c.id === hero} onChoose={() => { play('tap'); setLobbyHero(c.id); setHero(c.id); }} />
    </main>
  );
}
