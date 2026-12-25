import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MAP_HEIGHT, MAP_WIDTH, REGIONS, regionById, regionOfLevel } from '../../data/regions';
import { LEVELS } from '../../data/levels';
import { markerState, STATE_LABEL } from '../../services/progression/levelState';
import { useGameSave, useProgress } from '../../services/game/useGameSave';
import { currentScale } from '../../services/display/scale';
import { stageQuality } from '../../services/display/quality';
import { usePanZoom } from '../../utils/usePanZoom';
import type { MapStage } from './MapStage';
import { LockIcon, CheckIcon } from '../navigation/icons';

interface Props {
  selectedRegion?: string;
  selectedLevel?: number;
  onSelectRegion: (id: string) => void;
  onSelectLevel: (n: number) => void;
  onZoom: () => void;
}

/** Path segments between consecutive markers; built levels get the bright animated path. */
function pathSegments() {
  const segs: { d: string; built: boolean }[] = [];
  for (let i = 1; i < LEVELS.length; i++) {
    const a = LEVELS[i - 1], b = LEVELS[i];
    const mx = (a.pos.x + b.pos.x) / 2, my = (a.pos.y + b.pos.y) / 2;
    const far = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y) > 150;
    // Long hops between regions arc gently upwards
    const c = far ? `Q ${mx} ${my - 40} ${b.pos.x} ${b.pos.y}` : `L ${b.pos.x} ${b.pos.y}`;
    segs.push({ d: `M ${a.pos.x} ${a.pos.y} ${c}`, built: a.developed && b.developed });
  }
  return segs;
}
const SEGMENTS = pathSegments();

export function WorldMap({ selectedRegion, selectedLevel, onSelectRegion, onSelectLevel, onZoom }: Props) {
  const progress = useProgress();
  const { viewportRef, view, focus, reset, zoomBy } = usePanZoom(MAP_WIDTH, MAP_HEIGHT);

  const { view: save, ready } = useGameSave();
  const { graphics, reduceMotion } = save.settings;
  const hostRef = useRef<HTMLDivElement>(null), stageRef = useRef<MapStage | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  // the land in 3D; 'painted' is the flat picture, for devices that cannot draw it
  const [mode, setMode] = useState<'loading' | '3d' | 'painted'>('loading');

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !ready) return;
    let gone = false, stage: MapStage | null = null, ro: ResizeObserver | null = null;
    void (async () => {
      try {
        const { MapStage } = await import('./MapStage');
        if (gone) return;
        stage = stageRef.current = new MapStage(host, stageQuality(graphics), reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches, LEVELS.filter((l) => l.developed).length);
        const fit = () => { stage!.resize(host.clientWidth, host.clientHeight, devicePixelRatio * currentScale()); stage!.setView({ ...viewRef.current, animate: false }); };
        stage.canvas.addEventListener('webglcontextlost', () => { if (!gone) setMode('painted'); });
        ro = new ResizeObserver(fit);
        ro.observe(host);
        await stage.load();
        if (gone) return;
        fit();
        setMode('3d');
      } catch (err) {
        console.warn('[map] 3D land unavailable; showing the painted map', err);
        if (!gone) setMode('painted');
      }
    })();
    return () => { gone = true; ro?.disconnect(); stage?.dispose(); stageRef.current = null; };
  }, [ready, graphics, reduceMotion]);

  useEffect(() => { stageRef.current?.setView(view); }, [view]);

  const land = mode === '3d';
  // on the land they keep their own size on screen
  const pinScale = Math.min(1.05, Math.max(0.75, 0.4 + view.s * 0.45)), nameScale = Math.min(0.92, Math.max(0.46, 0.26 + view.s * 0.5));
  useLayoutEffect(() => {
    const host = hostRef.current?.parentElement;
    if (!land || !host) return;
    stageRef.current?.setPins([...host.querySelectorAll<HTMLElement>('[data-level], .region-label')].map((el) => {
      const l = el.dataset.level && LEVELS[Number(el.dataset.level) - 1];
      if (l) return { el, x: l.pos.x, y: l.pos.y, lift: 5 };
      const r = regionById(el.dataset.region!)!;
      return { el, ...r.place, lift: 12, half: (r.label.w / 2) * nameScale };
    }));
  }, [land, nameScale]);

  // Focus the map on whatever is selected (also when arriving by URL or Back).
  useEffect(() => {
    const region = selectedLevel !== undefined ? regionOfLevel(selectedLevel) : selectedRegion ? regionById(selectedRegion) : undefined;
    if (region) focus(region.focus);
    else reset(true);
  }, [selectedRegion, selectedLevel, focus, reset]);

  const markerScale = Math.min(2, Math.max(1, 0.85 / view.s));
  // Labels stay readable when the whole map is small, and shrink back at high zoom so they do not cover the art.
  const labelScale = Math.min(1.5, Math.max(0.6, 0.75 / view.s));
  const activeRegion = selectedLevel !== undefined ? regionOfLevel(selectedLevel)?.id : selectedRegion;

  return (
    <div className="map-frame frame">
      <div className="map-viewport" ref={viewportRef} data-testid="map-viewport">
        <div className={`map-land${land ? ' ready' : ''}`} ref={hostRef} aria-hidden="true" data-mode={mode} hidden={mode === 'painted'} />
        {mode === 'loading' && <p className="map-wait" role="status">The land is rising…</p>}
        {mode !== 'loading' && <div
          className={`map-content${land ? ' pinned' : ''}${land && view.s < 0.6 ? ' dots' : ''}${view.animate ? ' animate' : ''}${view.s < 0.45 ? ' far' : ''}`}
          style={land ? { ['--marker-scale' as string]: pinScale, ['--label-scale' as string]: nameScale } : { width: MAP_WIDTH, height: MAP_HEIGHT, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, ['--marker-scale' as string]: markerScale, ['--label-scale' as string]: labelScale }}
        >
          {!land && <><img className="map-art" src="map/world-map.jpg" alt="Painted world map of TIMEFOLD: eight floating regions joined by a glowing path" draggable={false} />
          <div className="map-motes" aria-hidden="true" />
          <svg className="map-path" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} aria-hidden="true">
            {SEGMENTS.map((s, i) => <path key={i} d={s.d} className={s.built ? 'built' : 'future'} />)}
          </svg></>}

          {REGIONS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`region-label status-${r.status}${activeRegion === r.id ? ' selected' : ''}`}
              style={{ ...(land ? { marginLeft: -r.label.w / 2, marginTop: -r.label.h / 2 } : { left: r.label.x, top: r.label.y }), width: r.label.w, height: r.label.h, ['--accent' as string]: r.accent }}
              onClick={() => onSelectRegion(r.id)}
              data-region={r.id}
              aria-pressed={activeRegion === r.id}
              aria-label={`Region ${r.number}: ${r.name}, levels ${r.firstLevel} to ${r.lastLevel}`}
            >
              <span className="rl-num">{r.number}</span>
              <span className="rl-text">
                <span className="rl-name">{r.name}</span>
                <span className="rl-range">Lv. {r.firstLevel} – {r.lastLevel}</span>
              </span>
              {r.status !== 'developed' && <LockIcon className="rl-lock" />}
            </button>
          ))}

          {LEVELS.map((l) => {
            const st = markerState(l, progress);
            const region = regionById(l.regionId)!;
            return (
              <button
                key={l.number}
                type="button"
                className={`level-marker state-${st}${selectedLevel === l.number ? ' selected' : ''}`}
                style={{ ...(land ? {} : { left: l.pos.x, top: l.pos.y }), ['--accent' as string]: region.accent }}
                onClick={() => onSelectLevel(l.number)}
                data-level={l.number}
                data-state={st}
                aria-pressed={selectedLevel === l.number}
                aria-label={`Level ${l.number}${l.name ? `, ${l.name}` : ''} — ${region.name} — ${STATE_LABEL[st]}`}
              >
                <span className="lm-num">{l.number}</span>
                {st === 'completed' && <CheckIcon className="lm-badge" />}
                {(st === 'locked') && <LockIcon className="lm-badge" />}
              </button>
            );
          })}
        </div>}
      </div>

      <div className="map-controls" role="group" aria-label="Map zoom">
        <button type="button" onClick={() => { zoomBy(1.4); onZoom(); }} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => { zoomBy(1 / 1.4); onZoom(); }} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => { reset(true); onZoom(); }} aria-label="Show the whole map" className="mc-fit">⤢</button>
      </div>
      <p className="map-hint">Drag to explore · pinch or scroll to zoom · tap a region or level</p>
    </div>
  );
}
