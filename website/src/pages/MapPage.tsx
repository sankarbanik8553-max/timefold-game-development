import { WorldMap } from '../components/world-map/WorldMap';
import { InfoPanel } from '../components/panels/InfoPanel';
import { WorldOverview } from '../components/progress/WorldOverview';
import { levelByNumber } from '../data/levels';
import { regionOfLevel } from '../data/regions';
import { navigate } from '../utils/router';
import { play } from '../services/audio/sfx';
import { markerState } from '../services/progression/levelState';
import { useProgress } from '../services/game/useGameSave';

export function MapPage({ region, level }: { region?: string; level?: number }) {
  const progress = useProgress();
  const selectRegion = (id: string) => { play('region'); navigate({ page: 'map', region: id }); };
  const selectLevel = (n: number) => {
    const l = levelByNumber(n);
    play(l && ['available', 'current', 'completed'].includes(markerState(l, progress)) ? 'level' : 'locked');
    navigate({ page: 'map', level: n });
  };
  const back = () => {
    play('tap');
    if (level !== undefined) navigate({ page: 'map', region: regionOfLevel(level)?.id });
    else navigate({ page: 'map' });
  };
  const activeRegion = level !== undefined ? regionOfLevel(level)?.id : region;
  return (
    <main className="map-page">
      <WorldOverview selected={activeRegion} onSelectRegion={selectRegion} />
      <div className="map-col">
        <WorldMap selectedRegion={region} selectedLevel={level} onSelectRegion={selectRegion} onSelectLevel={selectLevel} onZoom={() => play('zoom')} />
        <InfoPanel region={region} level={level} onSelectLevel={selectLevel} onSelectRegion={selectRegion} onBack={back} />
      </div>
    </main>
  );
}
