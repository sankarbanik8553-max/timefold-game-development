import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS, characterById } from '../characters/CharacterRegistry';
import { isOwned, stateFromSave } from '../characters/CharacterUnlockSystem';
import { RUBY_INTRO_LEVEL } from '../characters/CharacterData';
import { modelUrl } from '../characters/modelUrl';
import { levelByNumber } from '../data/levels';
import { useGameSave } from '../services/game/useGameSave';
import { playTarget, type GraphicsSetting } from '../services/game/gameSave';
import { launchGame, LAUNCH_ERROR } from '../services/game/launcher';
import { navigate } from '../utils/router';
import { play } from '../services/audio/sfx';
import { LockIcon, MapIcon } from '../components/navigation/icons';
import { LobbyCharacterPanel } from '../components/lobby/LobbyCharacterPanel';
import type { LobbyStage, Quality } from '../lobby/LobbyStage';

const HERO_KEY = 'timefold:lobby-hero';

/** Lobby graphics follow the game's own Graphics setting; Auto picks Medium on phones and Low on weak devices. */
export function lobbyQuality(g: GraphicsSetting): Quality {
  if (g !== 'auto') return g;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4) return 'low';
  return matchMedia('(pointer: coarse)').matches || innerWidth < 900 ? 'medium' : 'high';
}

type StageState = 'loading' | 'ready' | 'nowebgl';

/** The Chrono Sanctum: the main lobby players see first. */
export function LobbyPage() {
  const { view, ready } = useGameSave();
  const state = useMemo(() => stateFromSave(view), [view]);
  const owned = useMemo(() => new Set(CHARACTERS.filter((c) => isOwned(c, state)).map((c) => c.id)), [state]);
  const [heroId, setHeroId] = useState<string>(() => localStorage.getItem(HERO_KEY) ?? 'aaron');
  const hero = characterById(heroId) ?? CHARACTERS[0];
  const [panelId, setPanelId] = useState<string | null>(null);
  const [stageState, setStageState] = useState<StageState>('loading');
  const [clips, setClips] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<LobbyStage | null>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef(new Map<string, HTMLButtonElement>());
  const pickRef = useRef<(id: string) => void>(() => {});

  // A hero that is not (or no longer) in the party falls back to Aaron.
  useEffect(() => {
    if (ready && !owned.has(heroId)) setHeroId('aaron');
  }, [ready, owned, heroId]);

  pickRef.current = (id: string) => {
    play('panel');
    if (owned.has(id) && id !== heroId) {
      setHeroId(id);
      try { localStorage.setItem(HERO_KEY, id); } catch { /* storage blocked */ }
    }
    setPanelId(id);
  };

  // Build the 3D scene once the save is known (ownership decides who is lit and who is an echo).
  useEffect(() => {
    if (!ready || !hostRef.current) return;
    let stage: LobbyStage | null = null;
    let cancelled = false;
    const reduced = view.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    import('../lobby/LobbyStage').then(({ LobbyStage }) => {
      if (cancelled || !hostRef.current) return;
      try {
        stage = new LobbyStage(hostRef.current, lobbyQuality(view.settings.graphics), reduced, {
          onPick: (id) => pickRef.current(id),
          onModel: (id, ok, names) => {
            if (ok) setClips((c) => ({ ...c, [id]: names }));
            if (id === startHero) setStageState('ready');
          },
        });
      } catch {
        setStageState('nowebgl');
        return;
      }
      const startHero = owned.has(heroId) ? heroId : 'aaron';
      stage.setRoster(CHARACTERS.map((c) => ({ id: c.id, name: c.name, accent: c.accent, url: modelUrl(c), owned: owned.has(c.id) })), startHero);
      stage.setHeroPlate(plateRef.current);
      for (const [id, el] of labelRefs.current) stage.setLabel(id, el);
      stageRef.current = stage;
    }).catch(() => setStageState('nowebgl'));
    return () => { cancelled = true; stage?.dispose(); stageRef.current = null; };
    // Rebuilt only when the save changes who is in the party; hero changes are animated in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, owned, view.settings.graphics, view.settings.reduceMotion]);

  useEffect(() => { stageRef.current?.setHero(hero.id); }, [hero.id]);

  const target = playTarget(view);
  const targetLevel = levelByNumber(target.level);
  const playDetail = target.kind === 'continue'
    ? `${target.mode === 'resume' ? 'Resume' : 'Next'}: Level ${target.level}${targetLevel?.name ? ` · ${targetLevel.name}` : ''}`
    : target.kind === 'replay' ? `All built levels done · Replay Level ${target.level}` : `New game · Level 1${targetLevel?.name ? ` · ${targetLevel.name}` : ''}`;

  const onPlay = async () => {
    play('region');
    setMessage(null);
    setLaunching(true);
    const r = await launchGame(target, view);
    if (!r.ok) { setLaunching(false); setMessage(LAUNCH_ERROR[r.reason]); }
  };

  const walletOpen = Math.max(0, ...view.completedLevels) >= RUBY_INTRO_LEVEL;

  return (
    <main className={`lobby stage-${stageState}`} data-testid="lobby" data-stage={stageState} aria-label="Chrono Sanctum lobby">
      <div className="lobby-scene" ref={hostRef} data-testid="lobby-scene" />
      <div className="lobby-vignette" aria-hidden="true" />

      {/* Top-left corner: the world map */}
      <button type="button" className="lobby-map frame" data-testid="lobby-map" aria-label="World Map — explore Aetheria and view progress"
        onClick={() => { play('zoom'); navigate({ page: 'map' }); }}>
        <img src="map/world-map.jpg" alt="" width={200} height={120} />
        <span className="lm-text"><strong><MapIcon /> World Map</strong><small>Explore Aetheria · View Progress</small></span>
      </button>

      <div className="ruby-badge frame" data-testid="ruby-badge" data-state={walletOpen ? 'open' : 'locked'}>
        <img src="ui/skills/ruby.png" alt="" width={34} height={34} />
        {walletOpen
          ? <span><strong>Rubies</strong><b>0</b></span>
          : <span><strong>Rubies <LockIcon className="rb-lock" /></strong><small>Undiscovered · Level {RUBY_INTRO_LEVEL}</small></span>}
      </div>

      {stageState === 'nowebgl' && (
        <p className="lobby-note frame" role="status">This device can't show the 3D sanctum (WebGL is off or unavailable). Every button still works.</p>
      )}
      {stageState === 'loading' && <p className="lobby-loading" role="status">Opening the Chrono Sanctum…</p>}

      {/* Name chips follow the characters in the scene */}
      <div className="lobby-labels" data-testid="lobby-roster" aria-label="Characters in the sanctum">
        {CHARACTERS.map((c) => (
          <button key={c.id} type="button" className={`lobby-chip${owned.has(c.id) ? '' : ' locked'}${c.id === hero.id ? ' is-hero' : ''}`}
            style={{ ['--accent' as string]: c.accent }} data-char={c.id}
            ref={(el) => { if (el) { labelRefs.current.set(c.id, el); stageRef.current?.setLabel(c.id, el); } else labelRefs.current.delete(c.id); }}
            aria-label={`${c.name}${owned.has(c.id) ? '' : ' (not in your party yet)'} — show details`}
            onClick={() => pickRef.current(c.id)}>
            {!owned.has(c.id) && <LockIcon className="chip-lock" />}{c.name}
          </button>
        ))}
      </div>

      <div className="hero-plate" ref={plateRef} style={{ ['--accent' as string]: hero.accent }} data-testid="hero-plate">
        <button type="button" onClick={() => pickRef.current(hero.id)} aria-label={`${hero.name}, ${hero.title} — show details`}>
          <span className="hp-name">{hero.name}</span>
          <span className="hp-title">{hero.title}</span>
        </button>
      </div>

      <div className="lobby-tools" aria-label="View controls">
        <button type="button" onClick={() => stageRef.current?.zoomBy(0.35)} aria-label="Zoom in" data-testid="zoom-in" disabled={stageState !== 'ready'}>+</button>
        <button type="button" onClick={() => stageRef.current?.zoomBy(-0.35)} aria-label="Zoom out" disabled={stageState !== 'ready'}>−</button>
      </div>
      {stageState === 'ready' && <p className="lobby-hint" aria-hidden="true">Drag to turn · pinch or scroll to zoom · tap a character</p>}

      <nav className="lobby-actions" aria-label="Main actions">
        <button type="button" className="la-play" data-testid="play-game" onClick={onPlay} disabled={launching}>
          <svg viewBox="0 0 48 48" className="la-swords" aria-hidden="true">
            <path d="M8 8l22 22M40 8L18 30" /><path d="M14 30l4 4M34 30l-4 4M10 38l6-6M38 38l-6-6" />
          </svg>
          <span className="la-title">{launching ? 'Opening…' : 'Play Game'}</span>
          <span className="la-sub">Continue Your Journey</span>
          <span className="la-detail" data-testid="play-detail">{playDetail}</span>
        </button>
        <button type="button" className="la-side la-chapters" data-testid="lobby-chapters" onClick={() => { play('panel'); navigate({ page: 'chapters' }); }}>
          <img src="regions/final-timeline.jpg" alt="" width={120} height={80} />
          <span className="la-title">Chapters</span>
          <span className="la-sub">Story Progress · Unlock New Regions</span>
        </button>
      </nav>

      {message && (
        <p className="lobby-msg frame" role="alert" data-testid="launch-msg">
          {message} <button type="button" onClick={() => setMessage(null)}>OK</button>
        </p>
      )}

      {panelId && characterById(panelId) && (
        <LobbyCharacterPanel
          c={characterById(panelId)!}
          state={state}
          isHero={panelId === hero.id}
          clips={clips[panelId] ?? []}
          onPlayClip={(name) => stageRef.current?.playClip(panelId, name)}
          onMakeHero={() => pickRef.current(panelId)}
          onClose={() => setPanelId(null)}
        />
      )}
    </main>
  );
}
