import type { ReactNode } from 'react';
import { LEVELS, levelByNumber, levelsOfRegion, NOT_DESIGNED } from '../../data/levels';
import { regionById, regionOfLevel, STATUS_LABEL, REGIONS, TOTAL_LEVELS } from '../../data/regions';
import { markerState, STATE_LABEL } from '../../services/progression/levelState';
import type { Maybe } from '../../data/types';
import { useState } from 'react';
import { useGameSave } from '../../services/game/useGameSave';
import { BUILT_GAME_LEVELS, canPlayLevel } from '../../services/game/gameSave';

const levelIdOf = (n: number) => BUILT_GAME_LEVELS.find((d) => d.number === n)?.id;
import { launchGame, LAUNCH_ERROR } from '../../services/game/launcher';
import { PlayIcon } from '../navigation/icons';
import { play } from '../../services/audio/sfx';
import { BackIcon, CheckIcon, LockIcon } from '../navigation/icons';
import { RegionEmblem } from '../regions/RegionEmblem';
import { iconSrc, ENGINE_EMBLEM, type IconName } from '../../data/ui';

interface Props {
  region?: string;
  level?: number;
  onSelectLevel: (n: number) => void;
  onSelectRegion: (id: string) => void;
  onBack: () => void;
}

const show = (v: Maybe<string>) => v ?? NOT_DESIGNED;
const list = (v: Maybe<string[]>) => (v && v.length ? v.join(' · ') : NOT_DESIGNED);

function Fact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="fact">
      <dt><img className="fact-icon" src={iconSrc(icon)} alt="" width={40} height={40} />{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** The bottom panel: world intro, a region's details, or a level's details. */
export function InfoPanel({ region, level, onSelectLevel, onSelectRegion, onBack }: Props) {
  const { view } = useGameSave();
  const progress = { completed: view.completedLevels };
  const [more, setMore] = useState(false);
  const [launchMsg, setLaunchMsg] = useState<string | null>(null);
  if (level !== undefined) {
    const l = levelByNumber(level);
    const r = regionOfLevel(level);
    if (!l || !r) return <Unknown onBack={onBack} what={`Level ${level}`} />;
    const st = markerState(l, progress);
    return (
      <section className="info frame" aria-label={`Level ${l.number} details`} data-panel="level" key={`l${l.number}`}>
        <div className="info-art" style={{ backgroundImage: `url(${r.image})` }} role="img" aria-label={`${r.name} illustration`}>
          <span className="art-emblem"><RegionEmblem region={r} size={58} /></span>
        </div>
        <div className="info-main">
          <div className="info-head">
            <button type="button" className="back" onClick={onBack} aria-label={`Back to ${r.name}`}><BackIcon /> {r.name}</button>
            <span className={`chip state-${st}`}>{STATE_LABEL[st]}</span>
          </div>
          <h2>Level {l.number}{l.name ? ` · ${l.name}` : ''}</h2>
          <div className="rule" aria-hidden="true" />
          <div className="tabs" role="group" aria-label="Level information">
            <button type="button" className={more ? '' : 'active'} aria-pressed={!more} onClick={() => { play('tap'); setMore(false); }}>Mission</button>
            <button type="button" className={more ? 'active' : ''} aria-pressed={more} data-testid="level-more" onClick={() => { play('tap'); setMore(true); }}>Details</button>
          </div>
          <div hidden={more}>
          <p className="desc">{show(l.description)}</p>
          <dl className="facts">
            <Fact icon="objective" label="Main objective">{show(l.objective)}</Fact>
            <Fact icon="completion" label="Completion">{!l.developed ? 'Not built yet' : view.completedLevels.includes(l.number) ? 'Completed in your saved game' : view.exists ? 'Not completed yet' : 'No saved game in this browser yet'}</Fact>
          </dl>
          </div>
          <dl className="facts" hidden={!more}>
            <Fact icon="puzzle" label="Puzzle category">{show(l.puzzleCategory)}</Fact>
            <Fact icon="abilities" label="Abilities">{list(l.abilities)}</Fact>
            <Fact icon="collectibles" label="Collectibles">{list(l.collectibles)}</Fact>
            <Fact icon="rewards" label="Rewards">{list(l.rewards)}</Fact>
          </dl>
          {!l.developed && <p className="note">This level is planned but not built yet, so it can't be played.</p>}
          {l.developed && (canPlayLevel(l.number, view)
            ? <button type="button" className="cta play-level" data-testid="play-level" onClick={async () => {
                play('region');
                const cp = view.checkpoint && view.checkpoint.level === levelIdOf(l.number);
                const r = await launchGame({ level: l.number, mode: cp ? 'resume' : 'play' }, view);
                if (!r.ok) setLaunchMsg(LAUNCH_ERROR[r.reason]);
              }}><PlayIcon /> Play Level {l.number}</button>
            : <p className="note">Locked — finish Level {l.number - 1} to play this level.</p>)}
          {launchMsg && <p className="note" role="alert">{launchMsg}</p>}
        </div>
      </section>
    );
  }

  if (region) {
    const r = regionById(region);
    if (!r) return <Unknown onBack={onBack} what="This region" />;
    const lv = levelsOfRegion(r.id);
    const built = lv.filter((l) => l.developed).length;
    return (
      <section className="info frame" aria-label={`${r.name} details`} data-panel="region" key={r.id} style={{ ['--accent' as string]: r.accent }}>
        <div className="info-art" style={{ backgroundImage: `url(${r.image})` }} role="img" aria-label={`${r.name} illustration`}>
          <span className="art-emblem"><RegionEmblem region={r} size={58} /></span>
        </div>
        <div className="info-main">
          <div className="info-head">
            <button type="button" className="back" onClick={onBack} aria-label="Back to the whole map"><BackIcon /> World</button>
            <span className={`chip status-${r.status}`}>{built > 0 && built < lv.length ? 'Partly built' : STATUS_LABEL[r.status]}</span>
          </div>
          <h2>Chapter {r.number} · {r.name} <span className="range">Lv. {r.firstLevel} – {r.lastLevel}</span></h2>
          <div className="rule" aria-hidden="true" />
          <p className="desc">{r.summary}</p>
          <ul className="identity">{r.identity.map((i) => <li key={i}>{i}</li>)}</ul>
          <p className="built-line">{built} of {lv.length} levels built · completed: {lv.filter((l) => view.completedLevels.includes(l.number)).length}</p>
          <div className="level-chips" role="list">
            {lv.map((l) => {
              const st = markerState(l, progress);
              return (
                <button key={l.number} type="button" role="listitem" className={`lchip state-${st}`} onClick={() => onSelectLevel(l.number)}
                  aria-label={`Level ${l.number}${l.name ? `, ${l.name}` : ''} — ${STATE_LABEL[st]}`}>
                  {l.number}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  const built = LEVELS.filter((l) => l.developed).length;
  const done = view.completedLevels.length;
  return (
    <section className="info frame intro" aria-label="World overview" data-panel="world">
      <div className="info-main">
        <h2><img className="h-emblem" src={ENGINE_EMBLEM} alt="" width={44} height={44} /> The world of TIMEFOLD</h2>
        <div className="stat"><span>Levels completed</span><strong>{done} of {built}</strong></div>
        <div className="bar" aria-hidden="true"><i style={{ width: `${(done / built) * 100}%` }} /></div>
        <div className="stat"><span>Levels built so far</span><strong data-testid="built-count">{built} of {TOTAL_LEVELS}</strong></div>
        <ul className="region-list" aria-label="Regions">
          {REGIONS.map((r) => {
            const lv = levelsOfRegion(r.id);
            const b = lv.filter((l) => l.developed).length;
            return (
              <li key={r.id}>
                <button type="button" onClick={() => onSelectRegion(r.id)} style={{ ['--accent' as string]: r.accent }}>
                  <RegionEmblem region={r} size={32} />
                  <span className="rl-name">{r.name}</span>
                  <span className="rl-range">Lv. {r.firstLevel}–{r.lastLevel}</span>
                  <span className="rl-built" title={`${b} of ${lv.length} levels built`}>{b === lv.length ? <CheckIcon /> : <LockIcon />}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="legend" aria-label="Legend">
          <li><span className="lm-demo state-completed">✓</span> Completed</li>
          <li><span className="lm-demo state-current">1</span> Next</li>
          <li><span className="lm-demo state-locked"><LockIcon /></span> Locked</li>
          <li><span className="lm-demo state-planned">20</span> Planned</li>
        </ul>
      </div>
    </section>
  );
}

function Unknown({ what, onBack }: { what: string; onBack: () => void }) {
  return (
    <section className="info frame" data-panel="missing">
      <div className="info-main">
        <button type="button" className="back" onClick={onBack}><BackIcon /> World</button>
        <h2>{what} isn't on the map</h2>
        <p className="desc">The link may be out of date.</p>
      </div>
    </section>
  );
}
