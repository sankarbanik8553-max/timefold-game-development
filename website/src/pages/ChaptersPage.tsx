import { REGIONS, STATUS_LABEL } from '../data/regions';
import { levelsOfRegion } from '../data/levels';
import { RegionEmblem } from '../components/regions/RegionEmblem';
import { navigate } from '../utils/router';
import { play } from '../services/audio/sfx';
import { markerState, STATE_LABEL } from '../services/progression/levelState';
import { useState } from 'react';
import { useGameSave } from '../services/game/useGameSave';
import { canPlayLevel } from '../services/game/gameSave';
import { launchGame, LAUNCH_ERROR } from '../services/game/launcher';

export function ChaptersPage() {
  const { view } = useGameSave();
  const progress = { completed: view.completedLevels };
  const [msg, setMsg] = useState<string | null>(null);
  const start = async (n: number) => {
    play('region');
    const r = await launchGame({ level: n, mode: 'play' }, view);
    if (!r.ok) setMsg(LAUNCH_ERROR[r.reason]);
  };
  return (
    <main className="page chapters-page">
      <p className="page-lead tall-only">Eight chapters, one per region. Tap a bright level number to play it, or open a chapter on the world map.
        {view.exists ? ` Your saved game: ${view.completedLevels.length} level${view.completedLevels.length === 1 ? '' : 's'} completed.` : ' No saved game in this browser yet — Level 1 is open.'}</p>
      {msg && <p className="note" role="alert" data-testid="chapters-msg">{msg}</p>}
      <div className="chapter-grid">
        {REGIONS.map((r) => {
          const lv = levelsOfRegion(r.id);
          const built = lv.filter((l) => l.developed).length;
          return (
            <article key={r.id} className="chapter-card frame" style={{ ['--accent' as string]: r.accent }} data-chapter={r.number}>
              <div className="cc-art" style={{ backgroundImage: `url(${r.image})` }} role="img" aria-label={`${r.name} illustration`}>
                <span className="cc-num"><RegionEmblem region={r} size={56} /></span>
                <span className={`chip status-${r.status}`}>{built > 0 && built < lv.length ? 'Partly built' : STATUS_LABEL[r.status]}</span>
              </div>
              <div className="cc-body">
                <h2>{r.name}</h2>
                <p className="range">Levels {r.firstLevel} – {r.lastLevel} · {built} of {lv.length} built</p>
                <p className="cc-sum">{r.summary}</p>
                <div className="level-chips small">
                  {lv.map((l) => {
                    const st = markerState(l, progress);
                    return canPlayLevel(l.number, view)
                      ? <button key={l.number} type="button" className={`lchip state-${st} playable`} data-play-level={l.number}
                          title={`Play Level ${l.number}${l.name ? ` · ${l.name}` : ''} (${STATE_LABEL[st]})`} aria-label={`Play Level ${l.number}${l.name ? `, ${l.name}` : ''} — ${STATE_LABEL[st]}`}
                          onClick={() => start(l.number)}>{l.number}</button>
                      : <span key={l.number} className={`lchip state-${st}`} title={STATE_LABEL[st]}>{l.number}</span>;
                  })}
                </div>
                <button type="button" className="cta cc-map" aria-label={`View ${r.name} on the map`} onClick={() => { play('region'); navigate({ page: 'map', region: r.id }); }}>
                  View on map »
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
