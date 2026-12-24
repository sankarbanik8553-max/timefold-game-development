import { useState } from 'react';
import { levelByNumber } from '../data/levels';
import { clock, MISSIONS, rank, starCount } from '../data/missions';
import { ArtIcon, LockIcon, PlayIcon } from '../components/navigation/icons';
import { BUILT_GAME_LEVELS, canPlayLevel } from '../services/game/gameSave';
import { useGameSave } from '../services/game/useGameSave';
import { launchGame, LAUNCH_ERROR } from '../services/game/launcher';
import { play } from '../services/audio/sfx';

/** Three stars per level, the best times and the player's rank, all read from the game's save. */
export function MissionsPage() {
  const { view } = useGameSave();
  const [msg, setMsg] = useState<string | null>(null);
  const stars = starCount(view.records);
  const total = BUILT_GAME_LEVELS.length * MISSIONS.length;
  const { name, next } = rank(stars);
  const start = async (n: number) => {
    play('region');
    const r = await launchGame({ level: n, mode: 'play' }, view);
    if (!r.ok) setMsg(LAUNCH_ERROR[r.reason]);
  };
  return (
    <main className="page missions-page" data-testid="missions">
      <div className="ms-side">
      <section className="set-group frame ms-rank" aria-label="Your rank">
        <ArtIcon name={next ? 'rank' : 'rank-top'} size={56} />
        <div>
          <strong data-testid="ms-rank">{name}</strong>
          <span data-testid="ms-stars">{stars} of {total} stars{next ? ` · ${next.stars - stars} more for ${next.name}` : ''}</span>
          <div className="bar"><i style={{ width: `${(stars / total) * 100}%` }} /></div>
        </div>
      </section>
      <ul className="ms-how">
        {MISSIONS.map((m) => <li key={m.id}><ArtIcon name={`star-${m.id}`} size={40} /><span><strong>{m.name}</strong><small>{m.text}</small></span></li>)}
      </ul>
      <p className="muted small ms-note">Finish a level and the game remembers your best run. When you play it again from the start, that run appears beside you as your Past Self. Stars are for pride only: they buy nothing and lock nothing.</p>
      </div>
      {msg && <p className="note" role="alert">{msg}</p>}
      <ol className="ms-list">
        {BUILT_GAME_LEVELS.map(({ number: n, id }) => {
          const rec = view.records[id];
          const open = canPlayLevel(n, view);
          const title = levelByNumber(n)?.name ?? `Level ${n}`;
          return (
            <li key={id} className={`frame${open ? '' : ' locked'}`} data-mission-level={n}>
              <span className="ms-n">{n}</span>
              <span className="ms-name"><strong>{title}</strong>
                <small>{!open ? `Complete Level ${n - 1} first` : rec?.best ? <><span className="long">Past Self </span>{clock(rec.best)}</> : <span className="long">No Past Self yet</span>}</small></span>
              <span className="ms-stars" role="img" aria-label={`Stars: ${MISSIONS.filter((m) => rec?.stars.includes(m.id)).map((m) => m.name).join(', ') || 'none yet'}`}>
                {MISSIONS.map((m) => <ArtIcon key={m.id} name="star" size={30} className={rec?.stars.includes(m.id) ? 'got' : ''} />)}
              </span>
              {open
                ? <button type="button" className="ms-go" aria-label={`Play Level ${n}, ${title}, from the start`} data-mission-play={n} onClick={() => start(n)}><PlayIcon /></button>
                : <span className="ms-go" aria-hidden="true"><LockIcon /></span>}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
