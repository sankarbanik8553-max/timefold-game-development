import { WorldMap } from '../components/world-map/WorldMap';
import { InfoPanel } from '../components/panels/InfoPanel';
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
  return (
    <main className="map-page">
      <WorldMap selectedRegion={region} selectedLevel={level} onSelectRegion={selectRegion} onSelectLevel={selectLevel} onZoom={() => play('zoom')} />
      <InfoPanel region={region} level={level} onSelectLevel={selectLevel} onSelectRegion={selectRegion} onBack={back} />
    </main>
  );
}
