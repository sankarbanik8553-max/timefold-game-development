import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHARACTERS, characterById } from '../characters/CharacterRegistry';
import { isOwned, stateFromSave, walletActive } from '../characters/CharacterUnlockSystem';
import { modelUrl } from '../characters/modelUrl';
import { levelByNumber } from '../data/levels';
import { useGameSave } from '../services/game/useGameSave';
import { BUILT_GAME_LEVELS, playTarget, type GraphicsSetting } from '../services/game/gameSave';
import { launchGame, LAUNCH_ERROR } from '../services/game/launcher';
import { navigate, type Route } from '../utils/router';
import { play } from '../services/audio/sfx';
import { ArtIcon, PlayIcon, type ArtName } from '../components/navigation/icons';
import { SystemButtons } from '../components/navigation/SystemButtons';
import { REGIONS } from '../data/regions';
import { MISSIONS, rank, starCount } from '../data/missions';
import { bootReady, setBoot, STAGE } from '../services/boot/bootScreen';
import { journey, useProfile } from '../services/profile/profile';
import { useHeroSpeech } from '../characters/useHeroSpeech';
import { lobbyHero, setLobbyHero } from '../services/lobbyHero';
import { RUBY_ICON } from '../components/characters/TierBadge';
import { SpokenLine } from '../components/characters/SpokenLine';
import type { LobbyStage, Quality } from '../lobby/LobbyStage';

/** Lobby graphics follow the game's own Graphics setting; Auto picks Medium on phones and Low on weak devices. */
export function lobbyQuality(g: GraphicsSetting): Quality {
  if (g !== 'auto') return g;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if ((nav.deviceMemory ?? 8) < 4 || (navigator.hardwareConcurrency ?? 8) < 4) return 'low';
  return matchMedia('(pointer: coarse)').matches || innerWidth < 900 ? 'medium' : 'high';
}

type StageState = 'loading' | 'ready' | 'nowebgl';

const MENU: { to: Route; label: string; icon: ArtName; id: string }[] = [
  { to: { page: 'missions' }, label: 'Missions', icon: 'missions', id: 'lobby-missions' },
  { to: { page: 'map' }, label: 'World Map', icon: 'map', id: 'lobby-map' },
  { to: { page: 'chapters' }, label: 'Chapters', icon: 'chapters', id: 'lobby-chapters' },
  { to: { page: 'characters' }, label: 'Characters', icon: 'party', id: 'lobby-characters' },
];

/** The painting behind the characters: ready (or given up on) before the opening screen lifts. */
const backdropReady = () => { const i = new Image(); i.src = 'ui/lobby-bg.webp'; return i.decode().catch(() => {}); };

/**
 * The Chrono Sanctum: the main lobby players see first. One character in full view, the player's card
 * and the buttons along the edges, Play in the corner under the right thumb.
 */
export function LobbyPage() {
  const { view, ready } = useGameSave();
  const state = useMemo(() => stateFromSave(view), [view]);
  const owned = useMemo(() => new Set(CHARACTERS.filter((c) => isOwned(c, state)).map((c) => c.id)), [state]);
  const [heroId, setHeroId] = useState<string>(lobbyHero);
  const party = useMemo(() => CHARACTERS.filter((c) => owned.has(c.id)), [owned]);
  const hero = characterById(heroId) ?? CHARACTERS[0];
  const profile = useProfile();
  const avatar = (owned.has(profile.avatar) && characterById(profile.avatar)) || CHARACTERS[0];
  const j = journey(view);
  const stars = starCount(view.records);
  const [stageState, setStageState] = useState<StageState>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const placeRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<LobbyStage | null>(null);
  const { said, speak } = useHeroSpeech(hero.id, useCallback(() => stageRef.current, []));
  const speakRef = useRef(speak);
  speakRef.current = speak; // tapping the hero makes them speak

  // A hero that is not (or no longer) in the party falls back to Aaron.
  useEffect(() => {
    if (ready && !owned.has(heroId)) setHeroId('aaron');
  }, [ready, owned, heroId]);

  const bringForward = (id: string) => {
    play('tap');
    setHeroId(id);
    setLobbyHero(id);
  };
  // Build the 3D scene once the save is known (ownership decides who is lit and who is an echo).
  useEffect(() => {
    if (!ready || !hostRef.current) return;
    setBoot(STAGE.save, 'Reading your journey');
    const backdrop = backdropReady();
    const open = () => { void backdrop.then(bootReady); };
    let stage: LobbyStage | null = null;
    let cancelled = false;
    const reduced = view.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    import('../lobby/LobbyStage').then(({ LobbyStage }) => {
      if (cancelled || !hostRef.current) return;
      setBoot(STAGE.scene, 'Entering the Chrono Sanctum');
      const startHero = owned.has(heroId) ? heroId : 'aaron';
      try {
        stage = new LobbyStage(hostRef.current, lobbyQuality(view.settings.graphics), reduced, {
          onPick: () => speakRef.current(),
          onModel: (id) => {
            if (id === startHero) { setStageState('ready'); open(); }
          },
          onProgress: (share) => setBoot(STAGE.scene + (STAGE.model - STAGE.scene) * share, `Calling ${characterById(startHero)?.name ?? 'your hero'}`),
        });
      } catch {
        setStageState('nowebgl');
        open();
        return;
      }
      stage.setRoster(party.map((c) => ({ id: c.id, name: c.name, accent: c.accent, url: modelUrl(c) })), startHero);
      stageRef.current = stage;
    }).catch(() => { setStageState('nowebgl'); open(); });
    return () => { cancelled = true; stage?.dispose(); stageRef.current = null; };
    // Rebuilt only when the save changes who is in the party; hero changes are animated in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, owned, view.settings.graphics, view.settings.reduceMotion]);

  // The place shifts a little against the pointer, so it reads as a space and not as a picture.
  useEffect(() => {
    if (view.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const el = placeRef.current;
      if (!el) return;
      el.style.setProperty('--px', String(0.5 - e.clientX / innerWidth));
      el.style.setProperty('--py', String(0.5 - e.clientY / innerHeight));
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, [view.settings.reduceMotion]);

  useEffect(() => { stageRef.current?.setHero(hero.id); }, [hero.id]);

  const target = playTarget(view);
  const targetLevel = levelByNumber(target.level);
  const region = REGIONS.find((r) => target.level >= r.firstLevel && target.level <= r.lastLevel);
  // the first star still open in that level; none once all three are earned
  const goal = MISSIONS.find((m) => !view.records[BUILT_GAME_LEVELS.find((l) => l.number === target.level)?.id ?? '']?.stars.includes(m.id));
  const playVerb = target.kind === 'start' ? 'New journey' : target.kind === 'replay' ? 'Play again' : target.mode === 'resume' ? 'Continue' : 'Next';

  const onPlay = async () => {
    play('region');
    setMessage(null);
    setLaunching(true);
    const r = await launchGame(target, view);
    if (!r.ok) { setLaunching(false); setMessage(LAUNCH_ERROR[r.reason]); }
  };


  return (
    <main className={`lobby stage-${stageState}`} data-testid="lobby" data-stage={stageState} aria-label="Chrono Sanctum lobby">
      <div className="lobby-place" ref={placeRef} aria-hidden="true">
        <img src="ui/lobby-bg.webp" alt="" draggable={false} />
        <i className="lp-gate" /><i className="lp-lamp a" /><i className="lp-lamp b" /><i className="lp-lamp c" /><i className="lp-mist" /><i className="lp-mist far" />
      </div>
      <div className="lobby-scene" ref={hostRef} data-testid="lobby-scene" />
      <div className="lobby-vignette" aria-hidden="true" />

      <header className="lb-top">
        <div className="lb-id">
          <button type="button" className="lb-profile" data-testid="lobby-profile" aria-label={`${profile.name}, Level ${j.level}, rank ${rank(stars).name} — open your profile`}
            onClick={() => { play('panel'); navigate({ page: 'profile' }); }}>
            <img src={avatar.portrait} alt="" width={44} height={44} />
            <span>
              <strong>{profile.name}</strong>
              <small>Level {j.level}</small>
              <i aria-hidden="true"><b style={{ width: `${(j.done / j.built) * 100}%` }} /></i>
            </span>
          </button>
          {/* earned in the game, read from its save */}
          <p className="lb-wallet" data-testid="lobby-wallet">
            <span aria-label={`${stars} stars`}><ArtIcon name="star" size={24} />{stars}</span>
            <span aria-label={`${view.timeShards} Time Shards`}><ArtIcon name="shard" size={24} />{view.timeShards}</span>
            {walletActive(state) && <span aria-label={`${view.rubies} Rubies`} data-testid="lobby-rubies"><img src={RUBY_ICON} alt="" width={24} height={24} />{view.rubies}</span>}
          </p>
        </div>
        <div className="lb-sys">
          <img className="brand-logo" src="ui/timefold-emblem.webp" alt="TIMEFOLD" width={256} height={256} />
          <SystemButtons />
          <button type="button" className="sound-toggle" aria-label="Settings" title="Settings" data-testid="lobby-settings"
            onClick={() => { play('tap'); navigate({ page: 'settings' }); }}><ArtIcon name="settings" /></button>
        </div>
      </header>

      {goal && (
        <button type="button" className="lb-goal" data-testid="lobby-goal" onClick={() => { play('panel'); navigate({ page: 'missions' }); }}>
          <ArtIcon name={`star-${goal.id}`} size={34} />
          <span><small>Goal · Level {target.level}</small><strong>{goal.text}</strong></span>
        </button>
      )}

      <nav className="lb-menu" aria-label="Main">
        {MENU.map((m) => (
          <button key={m.id} type="button" data-testid={m.id} onClick={() => { play('zoom'); navigate(m.to); }}>
            <ArtIcon name={m.icon} size={28} /><span>{m.label}</span>
          </button>
        ))}
      </nav>

      {stageState === 'nowebgl' && (
        <p className="lobby-note frame" role="status">This device can't show the 3D characters (WebGL is off or unavailable). Every button still works.</p>
      )}

      <button type="button" className="lb-hero" data-testid="hero-plate" onClick={() => { play('panel'); navigate({ page: 'characters', id: hero.id }); }} aria-label={`${hero.name}, ${hero.title} — skills and story`}>
        <strong>{hero.name}</strong><small>{hero.title}</small>
      </button>

      <SpokenLine said={said} name={hero.name} />

      <div className="lb-play">
        {/* Only characters who have joined; everyone else is in Characters */}
        {party.length > 1 && (
          <div className="lb-party" data-testid="lobby-roster" role="group" aria-label="Your party">
            {party.map((c) => (
              <button key={c.id} type="button" data-char={c.id} aria-pressed={c.id === hero.id} style={{ ['--accent' as string]: c.accent }}
                aria-label={`${c.name} — show in the lobby`} title={c.name} onClick={() => bringForward(c.id)}>
                <img src={c.portrait} alt="" width={40} height={40} />
              </button>
            ))}
          </div>
        )}
        <button type="button" className="lb-next" data-testid="play-detail" aria-label={`${playVerb}: Level ${target.level}${targetLevel?.name ? `, ${targetLevel.name}` : ''} — see it on the map`}
          onClick={() => { play('panel'); navigate({ page: 'map', level: target.level }); }}>
          {region && <img src={region.image} alt="" width={960} height={540} />}
          <span><small>{playVerb} · Level {target.level}</small><strong>{targetLevel?.name ?? region?.name}</strong></span>
        </button>
        <button type="button" className="la-play" data-testid="play-game" onClick={onPlay} disabled={launching}>
          <PlayIcon />{launching ? 'Opening' : 'Play'}
        </button>
      </div>

      {message && (
        <p className="lobby-msg frame" role="alert" data-testid="launch-msg">
          {message} <button type="button" onClick={() => setMessage(null)}>OK</button>
        </p>
      )}
    </main>
  );
}
