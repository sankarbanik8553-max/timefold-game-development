import { LEVELS, levelsOfRegion } from '../../data/levels';
import { REGIONS, TOTAL_LEVELS } from '../../data/regions';
import { CheckIcon, LockIcon } from '../navigation/icons';
import { RegionEmblem } from '../regions/RegionEmblem';
import { iconSrc } from '../../data/ui';

/** Creator-side counts (what is built vs planned). Player progress arrives in Milestone 2. */
export function WorldOverview({ selected, onSelectRegion }: { selected?: string; onSelectRegion: (id: string) => void }) {
  const built = LEVELS.filter((l) => l.developed).length;
  const pct = Math.round((built / TOTAL_LEVELS) * 100);
  return (
    <aside className="side">
      <section className="panel frame" aria-label="Journey overview">
        <h3><img className="h-icon" src={iconSrc('journey')} alt="" width={34} height={34} />Journey Overview</h3>
        <div className="stat"><span>Levels built</span><strong data-testid="built-count">{built} / {TOTAL_LEVELS}</strong></div>
        <div className="bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        <div className="stat"><span>Levels planned</span><strong>{TOTAL_LEVELS - built}</strong></div>
        <div className="stat"><span>Regions</span><strong>{REGIONS.length}</strong></div>
        <div className="stat muted"><span>Your progress</span><strong>Coming in Milestone 2</strong></div>
      </section>

      <section className="panel frame" aria-label="Regions">
        <h3><img className="h-icon" src={iconSrc('regions')} alt="" width={34} height={34} />Regions ({REGIONS.length})</h3>
        <ul className="region-list">
          {REGIONS.map((r) => {
            const lv = levelsOfRegion(r.id);
            const b = lv.filter((l) => l.developed).length;
            return (
              <li key={r.id}>
                <button type="button" className={selected === r.id ? 'selected' : ''} onClick={() => onSelectRegion(r.id)} style={{ ['--accent' as string]: r.accent }}>
                  <RegionEmblem region={r} size={32} />
                  <span className="rl-name">{r.name}</span>
                  <span className="rl-range">Lv. {r.firstLevel}–{r.lastLevel}</span>
                  <span className="rl-built" title={`${b} of ${lv.length} levels built`}>
                    {b === lv.length ? <CheckIcon /> : <LockIcon />} {b}/{lv.length}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel frame legend" aria-label="Legend">
        <h3><img className="h-icon" src={iconSrc('objective')} alt="" width={34} height={34} />Legend</h3>
        <ul>
          <li><span className="lm-demo state-available">1</span> Built — playable in the game</li>
          <li><span className="lm-demo state-comingSoon">7</span> Coming soon</li>
          <li><span className="lm-demo state-planned">20</span> Planned</li>
          <li><span className="lm-demo state-completed">✓</span> Completed <em>(Milestone 2)</em></li>
          <li><span className="lm-demo state-current">3</span> Current <em>(Milestone 2)</em></li>
          <li><span className="lm-demo state-locked"><LockIcon /></span> Locked <em>(Milestone 2)</em></li>
        </ul>
      </section>
    </aside>
  );
}
