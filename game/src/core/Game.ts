import { lightFor, payLevel, type LevelReward } from '../progression/levelRewards';
import { lightOf, setBladeLight } from '../characters/WeaponModel';
import { PastSelfView } from '../effects/PastSelfView';
import { finishRun, type MissionOutcome } from '../progression/missions';
import type { LevelRecord } from '../save/SaveData';
import { PastSelf, RunRecorder } from '../time/PastSelf';
import * as THREE from 'three';
import { CharacterModel } from '../characters/CharacterModel';
import { SculptedModel } from '../characters/SculptedModel';
import { Scenery, useScenery } from '../environments/scenery';
import { Comfort, COMFORT_STEPS, firstComfort, loadComfort, saveComfort, type ComfortStep } from './Comfort';
import { calmMaterials, warmUp } from './warmUp';
import { powerSamples } from '../characters/PowerFx';
import { setLite } from '../effects/glowLight';
import { loadSculpt, SCULPT_IDS, type SculptId } from '../enemies/SculptedEnemy';
import { rememberStep, setDrawAlpha } from '../utils/drawn';
import { FIXED_DT, KILL_PLANE_Y } from '../config/physics';
import { GRAPHICS_PRESETS, detectDefaultQuality, gpuName, type GraphicsQuality, keepsPacked } from '../config/graphics';
import { CHARACTERS, SWITCH_RULES, type CharacterId } from '../config/characters';
import { CharacterRoster } from '../characters/CharacterRoster';
import { SnowTracks } from '../effects/SnowTracks';
import { AbilityEffects } from '../effects/AbilityEffects';
import { KAEL_COLOR } from '../levels/Platforms';
import { AERIN_COLOR, NYRA_COLOR } from '../levels/Mechanisms';
import { EventBus } from './EventBus';
import { InputManager } from '../input/InputState';
import { KeyboardInput } from '../input/KeyboardInput';
import { GamepadInput } from '../input/GamepadInput';
import { TouchInput } from '../input/TouchInput';
import { loadRapier, PhysicsWorld } from '../physics/PhysicsWorld';
import { Player } from '../player/Player';
import { SideViewCamera } from '../camera/SideViewCamera';
import { AncientForest } from '../environments/AncientForest';
import { THEMES } from '../environments/themes';
import { LevelRuntime } from '../levels/LevelRuntime';
import type { InteractableDef, LevelDef, TriggerDef } from '../levels/LevelData';
import { recruitmentProblem } from '../characters/CharacterRoster';

/** A campaign recruitment that does not match the story order is refused (data guard). */
function recruitmentGuard(stage: number, id: CharacterId): string | null {
  return recruitmentProblem(stage, id, false);
}
import { TimeState, type Era } from '../time/TimeState';
import { TimeShiftEffect } from '../effects/TimeShiftEffect';
import { EchoSightEffect } from '../effects/EchoSightEffect';
import { Rhythm } from '../time/Rhythm';
import { EchoSight } from '../time/EchoSight';
import type { MechEvent } from '../levels/Mechanisms';
import { PostFX } from '../effects/PostFX';
import { AudioSystem, type AudioState } from '../audio/AudioSystem';
import { SaveSystem, createDefaultStorage } from '../save/SaveSystem';
import { UI } from '../ui/UI';
import type { Settings } from '../save/SaveData';
import { CAMPAIGN_LEVELS, campaignLevel, AUTOSTART_KEY, type AutoStart } from '../levels/campaign';
import {
  STORY_FLAGS, campaignProgress, collectibleKey, continueTarget, hasEchoSight, hasTimeCore,
  levelProgress, nextBuiltLevel, secretKey,
  endingFor,
} from '../progression/Progression';
import { newlyEarned } from '../progression/achievements';
import { chapterForLevel, stageNumber } from '../config/levels';
import type { CollectibleKind } from '../levels/LevelData';
import { ABILITIES, TEMPORAL_FIELD } from '../config/abilities';
import type { AbilityPhase } from '../ui/UI';
import { lessonFlag, lessonText, pendingLessons, storyReached, type SkillId } from '../combat/CombatSkills';
import { earnedUpgrades, UPGRADES } from '../combat/CombatUpgrades';
import { weaponFor } from '../combat/WeaponManager';
import { roadLength, sealId } from '../levels/road';
import { ROADS } from '../levels/data/roads';
import { HOLD_TIME } from '../combat/SkillSystem';
import { SkillEffects } from '../effects/SkillEffects';
import { CombatManager, type CombatEvent, type CombatSnapshot } from '../combat/CombatManager';
import { encountersForLevel, encounterUpgrade } from '../levels/data/encounters';
import { Device } from '../ui/device';
import { guardianForLevel } from '../bosses/GuardianConfig';
import { GuardianView } from '../bosses/GuardianView';
import { TimeSpearView } from '../bosses/TimeSpearView';
import { WARNING_TIME } from '../enemies/EnemySpawner';
import { EnemyViews } from '../enemies/EnemyView';
import type { EnemyConfig } from '../enemies/EnemyConfig';
import { getEnemy } from '../enemies/EnemyRegistry';
import { MAX_ACTIVE_ENEMIES } from '../enemies/EnemyManager';
import { ControlPostView } from '../enemies/ControlPostView';
import { preloadSculpts } from '../enemies/SculptedEnemy';
import { CombatEffects } from '../effects/CombatEffects';
import { CombatHUD } from '../ui/CombatHUD';

/** Milliseconds one frame may take behind the loading screen; the rest of a 60th is for the game itself. */
const FRAME_ROOM = 13;
/** Save flag for an encounter cleared at least once (its one-time reward is claimed). */
const encounterFlag = (id: string): string => `encounter:${id}`;
/** Set while a run of the level has its guardian defeated but the spear not yet taken. */
const guardianFlag = (id: string): string => `guardian:${id}`;
const SPEAR_CLAIM_TIME = 1.6;

type GameState = 'menu' | 'playing' | 'paused' | 'complete';
const PORTRAIT_QUERY = '(orientation: portrait)';
/** new: fresh campaign (progress reset) · resume: saved checkpoint · play: this level from its start. */
type StartMode = AutoStart['mode'];

export interface DebugHandle {
  /** Tests that watch one enemy for a long time keep the player standing with this. */
  heal(): void;
  /** Where the goal is, and how long the level's road is. */
  goal(): number;
  roadLength(): number;
  /** Where a fight starts. */
  fightAt(id: string): number;
  /** Dev inspection only: the live scene. */
  scene: () => THREE.Scene;
  camera: () => THREE.Camera;
  state: () => GameState | 'loading';
  player: () => { x: number; y: number; z: number; lane: number; grounded: boolean };
  move: () => Record<string, number | boolean>;
  era: () => Era;
  checkpoint: () => string;
  fps: () => number;
  quality: () => GraphicsQuality;
  /** Graphics programs built so far (a new one during play is a hitch). */
  programs: () => string[];
  /** How many comfort steps have been taken for a smooth frame rate. */
  comfort: () => number;
  /** Testing/screenshot helper: move Aaron (no gameplay effect beyond position). */
  teleport: (x: number, y: number) => void;
  /** Whether the hero is showing their signature move, for E2E tests. */
  casting: () => boolean;
  /** Echo Sight state for E2E tests. */
  echo: () => { phase: string; strength: number; uses: number };
  /** Mechanism state for E2E tests. */
  mech: () => { doorOpen: boolean; doors: Record<string, boolean>; lit: string[]; /** Light beams that reached their receiver. */ lights: string[]; collected: string[]; near: string | null; objective: number; used: string[] };
  /** Character system state for E2E tests. */
  character: () => { active: CharacterId; unlocked: CharacterId[]; switchesLeft: number; atWaystone: boolean; field: string };
  level: () => string;
  /** Audio loading/playback state for E2E tests. */
  audio: () => AudioState;
  /** Campaign progress for E2E tests: the save's view, never UI state. */
  progress: () => {
    level: number; timeCore: boolean; echoUnlocked: boolean; completed: number[]; achievements: string[];
    timeShards: number; rubies: number; secrets: [number, number]; found: Record<CollectibleKind, [number, number]>; checkpointLevel: string | null;
  };
  /** Past Self and stars for E2E tests. */
  past: () => { active: boolean; visible: boolean; opacity: number; x: number; lead: number | null; falls: number; whole: boolean; time: number; record: LevelRecord | null };
  /** Start this level directly (E2E): 'new' resets progress, 'play' keeps it. */
  /** Phase of the map after a level; null when it is closed. */
  journey: () => string | null;
  start: (mode: StartMode) => void;
  /** Combat state for E2E tests (enemies, vitality, encounters, HUD banner). */
  combat: () => CombatSnapshot & { banner: string; guardianHud: string; views: number; attackButton: boolean };
}

/** Recharge for the instant, targeted abilities (Aerin, Nyra). */
const INSTANT_COOLDOWN = 0.6;
const ABILITY_COLOR: Record<CharacterId, string> = { aaron: '#a9b8ff', aerin: '#7dff8a', kael: '#b07bff', nyra: '#ffa53a' };

const ECHO_FLAG = STORY_FLAGS.echoSight;
const COLLECT_HEADING: Record<CollectibleKind, string> = {
  memory: 'MEMORY FRAGMENT', relic: 'RELIC FOUND', log: 'CHRONARI DATA LOG', shard: 'TIME SHARD', ruby: 'RUBY',
};

export class Game {
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam!: SideViewCamera;
  private physics!: PhysicsWorld;
  private env!: AncientForest;
  private level!: LevelRuntime;
  private player!: Player;
  private input = new InputManager();
  private touch: TouchInput | null = null;
  private time = new TimeState(ABILITIES.timeShift.cooldown);
  private echo = new EchoSight(8, ABILITIES.echoSight.cooldown);
  private echoFx!: EchoSightEffect;
  private bus = new EventBus();
  private fx!: TimeShiftEffect;
  private audio = new AudioSystem();
  private save = new SaveSystem(createDefaultStorage());
  private ui!: UI;
  private state: GameState = 'menu';
  private accumulator = 0;
  private lastTime = 0;
  private elapsed = 0;
  private levelTime = 0;
  // Past Self and stars
  private recorder = new RunRecorder();
  private past: PastSelf | null = null;
  private pastView: PastSelfView | null = null;
  private falls = 0;
  private farthest = 0;
  private wholeRun = false;
  private quality: GraphicsQuality = 'medium';
  private checkpoint = { id: 'cp-start', x: 0, y: 1, era: 'present' as Era };
  private objectiveIndex = 0;
  /** Touch or keys, and the interface size (follows the last input used). */
  private device = new Device(() => {
    if (this.ui) this.ui.touch = this.device.touch;
    if (this.state === 'playing') this.touch?.setVisible(this.device.touch);
  });
  private guardianView: GuardianView | null = null;
  private spearView: TimeSpearView | null = null;
  /** Seconds left of the spear-taking moment (0: not running). */
  private claiming = 0;
  private lastBlockToast = -10;
  private postViews: ControlPostView[] = [];
  private comfort = new Comfort();
  private pixelRatio = 1;
  private roster = new CharacterRoster(['aaron']);
  /** Kael's temporal field: the same timed-ability state machine as Echo Sight. */
  private field = new EchoSight(TEMPORAL_FIELD.duration, ABILITIES.temporalControl.cooldown);
  private instantCd = 0;
  private abilityFx!: AbilityEffects;
  /** Preview levels keep collectibles for the session only. */
  private sessionCollected = new Set<string>();
  private lastTimeDeny = 0;
  /** The Level 1 altar was used this run (the save flag covers later runs). */
  private coreTaken = false;
  private hiddenAt = 0;
  private readonly portrait = window.matchMedia(PORTRAIT_QUERY);
  private tmpV = new THREE.Vector3();
  private post: PostFX | null = null;
  private combat!: CombatManager;
  private enemyViews!: EnemyViews;
  private combatFx!: CombatEffects;
  private combatHud!: CombatHUD;
  private skillFx!: SkillEffects;
  /** The skill lesson on screen, and seconds until the next may come. */
  private lesson: { id: SkillId; text: string; shown: number } | null = null;
  private lessonWait = 0;
  /** ?noadapt disables adaptive quality (for reproducible screenshots in software rendering). */
  /** `?noadapt`: stay at the picture this quality starts with. `?comfort=0`: at the richest (0–5), for tests and photographs. */
  private readonly pinned = new URLSearchParams(location.search).get('comfort');
  private readonly noAdapt = new URLSearchParams(location.search).has('noadapt');

  /** Set where the age turns by itself somewhere in this level. */
  private rhythm: Rhythm | null = null;
  private rumble = 0;
  /** Prints in the snow, and the snow that flies up from under the feet. */
  private tracks: SnowTracks | null = null;

  constructor(private container: HTMLElement, private levelDef: LevelDef) {
    if (levelDef.rhythm) this.rhythm = new Rhythm(levelDef.rhythm);
    this.field.unlocked = true;
    this.field.label = 'Temporal field';
  }

  private get preview(): boolean {
    return Boolean(this.levelDef.preview);
  }

  /** Called just before the page navigates to another level (the loading screen covers the change). */
  onNavigate: ((label: string) => void) | null = null;

  /**
   * Resolves once what the first frame needs is in place: the painted backdrop
   * and (sculpted style) the player's model. Failures resolve too — the box
   * model and the unpainted sky are the fallbacks.
   */
  async assetsReady(): Promise<void> {
    const waits: Promise<unknown>[] = [this.env.backdropReady];
    const spawns = this.combat.encounters.defs.flatMap((d) => d.spawns.map((x) => x.enemy));
    if (this.save.data.settings.characterStyle === 'sculpted') {
      // everyone the player may meet or switch to in this level
      const cast = new Set<CharacterId>(['aaron', ...this.save.data.unlockedCharacters, ...(this.levelDef.interactables ?? []).flatMap((i) => (i.character ? [i.character] : []))]);
      for (const id of cast) waits.push(SculptedModel.prepare(id, this.renderer).catch(() => undefined));
    }
    for (const id of new Set(spawns)) if ((SCULPT_IDS as readonly string[]).includes(id)) waits.push(loadSculpt(id as SculptId).catch(() => undefined));
    await Promise.all(waits);
    this.env.settle();
    await this.warm();
    this.ready = true;
  }

  /** Loading and warm-up are over: only now may the player begin. */
  private ready = false;

  /** Build every enemy of the level and draw everything once, small, while the loading screen is still up. */
  private async warm(): Promise<void> {
    const need = new Map<EnemyConfig, number>();
    for (const d of this.combat.encounters.defs) for (const x of d.spawns) {
      const c = getEnemy(x.enemy);
      if (c) need.set(c, Math.max(need.get(c) ?? 0, Math.min(MAX_ACTIVE_ENEMIES, d.spawns.filter((y) => y.enemy === x.enemy).length)));
    }
    const bodies = [powerSamples(), ...this.enemyViews.prepare(need)];
    this.scene.add(...bodies);
    await new Promise((r) => setTimeout(r)); // the loaded sculpts take their places
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(96, 40, false);
    this.post?.setSize(96, 40, 1);
    calmMaterials(this.scene);
    warmUp(this.scene, () => (this.post ? this.post.render(0, true) : this.renderer.render(this.scene, this.cam.camera)));
    if (await this.fit()) warmUp(this.scene, () => (this.post ? this.post.render(0, true) : this.renderer.render(this.scene, this.cam.camera)));
    this.scene.remove(...bodies);
    // The chip works behind our back: ask for one point of the picture, which waits until all of it is done.
    // Otherwise the loading screen would close early and the rest be paid as a freeze in the first seconds.
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.resize();
  }

  /**
   * Still behind the loading screen: draw some frames at their real size and take steps until the
   * device keeps up, so that nothing has to be taken away while he runs. True when a step was taken.
   */
  private async fit(): Promise<boolean> {
    if (this.noAdapt) return false;
    const gl = this.renderer.getContext(), dot = new Uint8Array(4);
    let taken = false;
    for (;;) {
      this.resize();
      const times: number[] = [], began = performance.now();
      for (let i = 0; i < 9 && (i < 3 || performance.now() - began < 450); i++) {
        const t = performance.now();
        if (this.post) this.post.render(0, true); else this.renderer.render(this.scene, this.cam.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); // waits until it is really drawn
        if (i > 0) times.push(performance.now() - t);
      }
      const middle = times.sort((a, b) => a - b)[times.length >> 1];
      if (middle <= FRAME_ROOM) break;
      // far too slow: do not try every step in between
      const steps = middle > FRAME_ROOM * 3 ? COMFORT_STEPS.length : 1;
      let any = false;
      for (let i = 0; i < steps; i++) { const s = this.comfort.heavier(); if (s) { this.ease(s); any = true; } }
      if (!any) break;
      taken = true;
      await new Promise((r) => setTimeout(r)); // the loading bar goes on
    }
    if (taken) saveComfort(this.quality, this.comfort.level, this.comfort.floor, this.comfort.fine);
    return taken;
  }

  /**
   * Build the game. `onStep` is called as each setup step starts (a step ends when the
   * next one starts or init resolves), so the loading screen can show real progress.
   */
  async init(onStep: (step: InitStep, label: string) => void = () => {}): Promise<void> {
    onStep('save', 'Loading save data…');
    await this.save.load();
    setBladeLight(lightFor(this.save.data.timeShards)?.color ?? null);
    const s = this.save.data.settings;
    // Sculpted characters always show first when the game is launched; a Classic choice in
    // Settings lasts for this play session only (it survives level-to-level page loads).
    s.characterStyle = sessionCharacterStyle();

    onStep('physics', 'Waking the Time Core…');
    const R = await loadRapier();
    this.physics = new PhysicsWorld(R);

    onStep('renderer', 'Preparing the renderer…');
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    // ?quality=low|medium|high overrides the saved setting (testing / screenshots)
    const q = new URLSearchParams(location.search).get('quality');
    const forced = q === 'low' || q === 'medium' || q === 'high' ? q : null;
    this.quality = forced ?? (s.graphics === 'auto'
      ? detectDefaultQuality(isTouch, Math.min(screen.width, screen.height), navigator.hardwareConcurrency ?? 4, isTouch ? gpuName() : '')
      : s.graphics);
    const preset = GRAPHICS_PRESETS[this.quality];
    setLite(this.quality === 'low');
    this.comfort = new Comfort(...(this.noAdapt ? [this.pinned !== null ? Number(this.pinned) || 0 : firstComfort(this.quality, isTouch)] as [number] : loadComfort(this.quality, firstComfort(this.quality, isTouch))));
    this.renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking after every program makes the chip finish it at once
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // PCF + light.shadow.radius gives soft penumbrae (PCFSoft was removed in r18x)
    this.renderer.domElement.className = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.ui?.toast('Graphics context lost — restoring…', 'warn');
    });

    this.cam = new SideViewCamera(1);
    this.cam.bounds = { minX: this.levelDef.bounds.minX + 4, maxX: this.levelDef.bounds.maxX - 4 };
    this.cam.sensitivity = s.cameraSensitivity;

    onStep('world', THEMES[this.levelDef.environment].loadingText);
    const theme = THEMES[this.levelDef.environment];
    useScenery(await Scenery.load(theme.scenes, { base: import.meta.env.BASE_URL, anisotropy: this.quality === 'low' ? 4 : 8, fine: keepsPacked() ? this.renderer : null }));
    this.env = new AncientForest(this.scene, this.levelDef, preset);
    this.env.buildEnvironment(this.renderer);
    this.level = new LevelRuntime(this.levelDef, this.scene, this.physics, this.env.M);
    this.level.setEra('present', true);

    onStep('player', 'Finding Aaron…');
    CharacterModel.setStyle(s.characterStyle);
    this.player = new Player(this.physics, this.scene, this.levelDef.spawn, {
      onJump: () => this.audio.play('jump'),
      onLane: () => this.audio.play('switch'),
      onLand: (impact) => {
        this.audio.play('land');
        if (impact > 16) this.cam.addShake(0.12);
      },
    });
    this.physics.step(); // build broad-phase so the first controller query works
    this.cam.snap(this.player.position);

    // ---------- Input
    onStep('interface', 'Preparing controls and interface…');
    this.input.add(new KeyboardInput());
    this.input.add(new GamepadInput());
    this.touch = new TouchInput(this.container);
    this.input.add(this.touch); // was missing: on-screen controls drew but never reached gameplay
    this.applyTouchVisibility(s);

    // ---------- UI & effects
    this.fx = new TimeShiftEffect(this.container);
    if (this.levelDef.environment === 'temporalPeaks') this.scene.add((this.tracks = new SnowTracks(this.levelDef)).root);
    if (this.tracks) this.env.noAO.push(this.tracks.root);
    this.abilityFx = new AbilityEffects(this.scene, TEMPORAL_FIELD.radius);
    this.echoFx = new EchoSightEffect(this.container);
    // Combat (Enemy Milestone 1): only levels with encounters get attack, vitality and enemies
    const guardian = this.preview ? null : guardianForLevel(this.levelDef.id);
    this.combat = new CombatManager(this.levelDef, this.preview ? [] : encountersForLevel(this.levelDef.id), undefined, guardian);
    if (guardian) {
      this.guardianView = new GuardianView(this.scene, guardian);
      this.spearView = new TimeSpearView(guardian.spear.x, guardian.spear.y);
      this.scene.add(this.spearView.root);
      this.level.hideGoalCore();
    }
    this.enemyViews = new EnemyViews(this.scene);
    if (this.combat.encounters.defs.length) this.audio.prepareBattle();
    preloadSculpts(this.combat.encounters.defs.flatMap((d) => d.spawns.map((s) => s.enemy)));
    this.postViews = this.combat.posts.map((d) => new ControlPostView(d));
    for (const v of this.postViews) this.scene.add(v.root);
    this.combatFx = new CombatEffects(this.scene);
    this.skillFx = new SkillEffects(this.scene);
    this.ui = new UI(this.container, s, {
      onNewGame: () => void this.newGame(),
      onContinue: () => this.continueGame(),
      onChapters: () => this.openChapters(),
      onSettingsChange: (st) => this.applySettings(st),
      onUiSound: () => { this.audio.unlock(); this.audio.play('ui'); },
    }, {
      onResume: () => this.setPaused(false),
      onRestartCheckpoint: () => { this.setPaused(false); this.respawn(); },
      onMainMenu: () => this.toMenu(),
    });
    this.ui.touch = this.device.touch;
    this.ui.chapterLabel = `Ch.${this.levelDef.chapter}`;
    this.combatHud = new CombatHUD(this.container, this.combat.vitality.max);
    this.ui.setCharacter('aaron', this.preview);
    this.ui.configureMenu(this.preview
      ? { preview: true, altLabel: '← Chapter 1 · The Ancient Forest', onAlt: () => this.goToLevel(null) }
      : { preview: false, altLabel: 'Waystone Trials · character preview', onAlt: () => this.goToLevel('trials') });
    this.ui.showMenu(true, this.canContinue());
    this.player.setAaronCore(this.hasCore);
    this.touch.setVisible(false);
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    document.body.classList.toggle('reduce-motion', s.reduceMotion);
    CharacterModel.setStyle(s.characterStyle);

    this.bus.on('toast', ({ text, tone }) => this.ui.toast(text, tone));

    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    // Landscape only: turning the device to portrait pauses play behind the rotate screen.
    this.portrait.addEventListener('change', (e) => { if (e.matches && this.state === 'playing') this.setPaused(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.hiddenAt = performance.now();
        if (this.state === 'playing') this.setPaused(true);
      }
      this.audio.setSuspended(document.hidden); // no music from a hidden tab or a backgrounded app
    });
    // first user gesture unlocks audio (autoplay policy)
    const unlock = () => {
      this.audio.unlock();
      this.audio.startAmbience();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });

    if (preset.postFX) {
      try {
        this.post = new PostFX(this.renderer, this.scene, this.cam.camera, preset, this.env.noAO);
      } catch (err) {
        console.warn('Post-processing unavailable, falling back to direct render', err);
        this.post = null;
      }
    }
    COMFORT_STEPS.slice(0, this.comfort.level).forEach((x) => this.ease(x));
    this.resize();
    this.exposeDebug();
  }

  start(): void {
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    this.autoStart();
  }

  /** A level picked on another page (New Game, Continue, level select) starts straight away. */
  private autoStart(): void {
    let req: AutoStart | null = null;
    try {
      const raw = sessionStorage.getItem(AUTOSTART_KEY);
      sessionStorage.removeItem(AUTOSTART_KEY);
      req = raw ? (JSON.parse(raw) as AutoStart) : null;
    } catch {
      req = null;
    }
    if (!req) return;
    const here = this.preview ? 'trials' : this.levelDef.number;
    if (req.level === here) this.startGame(req.mode);
  }

  /** Time Core available in this level run (Level 1: only after the altar). */
  private get hasCore(): boolean {
    return this.preview || hasTimeCore(this.levelDef, this.save.data, this.coreTaken);
  }

  // ------------------------------------------------------------------ campaign navigation
  private async newGame(): Promise<void> {
    if (this.preview || this.levelDef.number === 1) {
      this.startGame('new');
      return;
    }
    await this.save.resetProgress();
    setBladeLight(null);
    this.goToLevel(1, 'play');
  }

  private continueGame(): void {
    const t = continueTarget(CAMPAIGN_LEVELS, this.save.data);
    if (!t) return;
    const mode: StartMode = t.resume ? 'resume' : 'play';
    if (t.level === this.levelDef.number && !this.preview) this.startGame(mode);
    else this.goToLevel(t.level, mode);
  }

  /** Level select: every chapter, built levels playable once unlocked. */
  private openChapters(): void {
    const chapters = campaignProgress(CAMPAIGN_LEVELS, this.save.data);
    this.ui.showChapters(chapters, (n) => {
      if (n === this.levelDef.number && !this.preview) this.startGame('play');
      else this.goToLevel(n, 'play');
    });
  }

  // ------------------------------------------------------------------ state
  private startGame(mode: StartMode): void {
    const resume = mode === 'resume';
    this.audio.unlock();
    this.audio.startAmbience();
    // New Game: fresh progress, settings kept. Preview levels never touch the save.
    if (mode === 'new' && !this.preview) void this.save.resetProgress();
    const cp = resume && !this.preview ? this.save.data.checkpoint : null;
    const trig = cp && cp.level === this.levelDef.id ? this.level.checkpointById(cp.id) : undefined;
    const mech = this.level.mech;
    const saved = trig ? this.save.data.levelState[this.levelDef.id] ?? null : null;
    // replaying Level 1 after finding the Core: the altar stays empty
    const altar = (this.levelDef.interactables ?? []).find((i) => i.kind === 'timeCore');
    const coreFlag = !this.preview && this.save.data.storyFlags[STORY_FLAGS.timeCore] === true;
    mech.restore(altar && coreFlag
      ? { used: [...new Set([...(saved?.used ?? []), altar.id])], solved: saved?.solved ?? [] }
      : saved);
    this.coreTaken = altar ? mech.isUsed(altar.id) : false;
    this.player.setAaronCore(this.hasCore);
    mech.markPreviouslyCollected(this.collectedIds());
    this.level.resetHints();
    this.level.resetCheckpoints();
    if (trig) this.level.markCheckpointsReached(trig.id);
    mech.platforms.reset();
    this.sessionCollected.clear();
    this.echo.reset();
    // Level 2's mural awakens Echo Sight; later levels (and replays) start with it
    this.echo.unlocked = this.preview ? Boolean(this.levelDef.startAbilities?.echoSight) : hasEchoSight(this.levelDef, this.save.data);
    this.echo.usesThisLevel = 0;
    this.field.reset();
    this.field.usesThisLevel = 0;
    this.instantCd = 0;
    this.startCombat(Boolean(resume && trig));
    // Character system (spec §8): every level starts as Aaron with 3 switches.
    // Preview companions are lent per session; campaign recruits come from the save.
    this.roster = new CharacterRoster(this.save.data.unlockedCharacters);
    this.roster.startLevel();
    this.player.setCharacter('aaron');
    this.ui.setCharacter('aaron', this.preview);
    this.time.reset('present');
    this.rhythm?.reset();
    this.level.avalanche?.reset();
    this.level.setEra('present', true);
    this.env.setEraBlend(0);
    this.fx.setEra(false);
    this.audio.setEra(false);
    this.levelTime = 0;
    this.falls = 0;
    this.wholeRun = !trig && !this.preview;
    this.recorder.reset();
    this.loadPastSelf(mode === 'new');
    if (trig) {
      this.checkpoint = { id: trig.id, x: trig.x, y: trig.y, era: 'present' };
      this.objectiveIndex = this.objectiveFromState(trig.objective ?? 0);
    } else {
      this.checkpoint = { id: 'cp-start', ...this.levelDef.spawn, era: 'present' };
      this.objectiveIndex = 0;
    }
    this.player.teleport(this.checkpoint.x, this.checkpoint.y);
    this.player.frozen = false;
    this.cam.snap(this.player.position);
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.ui.setSwitches(this.roster.switchesLeft, SWITCH_RULES.maxSwitchesPerLevel);
    this.ui.setObjective(this.levelDef.objectives[this.objectiveIndex]);
    this.ui.hideLore(false);
    this.ui.showInteract(null);
    this.refreshCollectibles();
    this.applyTouchVisibility(this.save.data.settings);
    this.state = 'playing';
    if (this.portrait.matches) this.setPaused(true); // started in portrait: wait behind the rotate screen
    const ch = chapterForLevel(this.levelDef.number);
    this.ui.toast(resume && trig ? 'Resumed from checkpoint' : this.preview ? `Preview · ${this.levelDef.name}` : `Chapter ${ch?.id ?? 1} · Level ${this.levelDef.number} · ${this.levelDef.name}`, 'info');
    const intro = this.levelDef.intro;
    if (intro && !trig && !this.preview) this.ui.showLore(`LEVEL ${this.levelDef.number} · ${ch?.name.toUpperCase() ?? ''}`, intro.title, intro.text, 'echo', 11);
  }

  private toMenu(): void {
    this.state = 'menu';
    this.ui.showPause(false);
    this.ui.hideCharacterSelect();
    this.ui.showHud(false);
    this.combatHud.setVisible(false);
    this.ui.showInteract(null);
    this.ui.hideLore(false);
    this.echo.reset();
    this.touch?.setVisible(false);
    this.ui.showMenu(true, this.canContinue());
  }

  private canContinue(): boolean {
    return !this.preview && continueTarget(CAMPAIGN_LEVELS, this.save.data) !== null;
  }

  /**
   * Load another level (page navigation keeps every other URL flag, e.g.
   * ?quality). With `mode` the level starts as soon as it has loaded.
   */
  private goToLevel(level: number | 'trials' | null, mode?: StartMode): void {
    const u = new URL(location.href);
    if (level === null) u.searchParams.delete('level');
    else u.searchParams.set('level', String(level));
    if (mode && level !== null) {
      try {
        sessionStorage.setItem(AUTOSTART_KEY, JSON.stringify({ level, mode } satisfies AutoStart));
      } catch {
        /* private mode without storage: the menu simply shows */
      }
    }
    this.onNavigate?.(level === null ? 'Returning to Chapter 1…' : level === 'trials' ? 'Opening the Waystone Trials…' : `Opening Level ${level}…`);
    location.href = u.toString();
  }

  /**
   * Android Back button: close the open panel, else pause / resume.
   * False on the main menu, where the app itself should step back.
   */
  handleBack(): boolean {
    if (this.ui.closeTopPanel()) return true;
    if (this.state === 'playing') this.setPaused(true);
    else if (this.state === 'paused') this.setPaused(false);
    else return false;
    return true;
  }

  private setPaused(p: boolean): void {
    if (p && this.state === 'playing') {
      this.state = 'paused';
      this.ui.showPause(true);
    } else if (!p && this.state === 'paused') {
      this.state = 'playing';
      this.ui.showPause(false);
      this.ui.hideCharacterSelect();
      this.lastTime = performance.now();
    }
  }

  private applySettings(s: Settings): void {
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    this.cam.sensitivity = s.cameraSensitivity;
    document.body.classList.toggle('reduce-motion', s.reduceMotion);
    CharacterModel.setStyle(s.characterStyle);
    rememberSessionCharacterStyle(s.characterStyle);
    if (this.state !== 'menu') this.applyTouchVisibility(s);
    void this.save.save();
  }

  private applyTouchVisibility(s: Settings): void {
    this.device.set(s.showTouchControls);
    if (this.ui) this.ui.touch = this.device.touch;
    this.touch?.setVisible(this.device.touch);
  }

  // ------------------------------------------------------------------ loop
  private frame(now: number): void {
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.1); // avoid spiral of death after tab switches
    this.elapsed += dt;
    this.trackPerformance(dt);

    if (this.state === 'playing') {
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < 5) {
        this.input.poll();
        rememberStep(this.combat.enemies.active, this.combat.bolts.live, this.level.mech.platforms.moving, this.combat.guardian ? [this.combat.guardian] : []);
        this.fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
        steps++;
      }
      if (steps === 5) this.accumulator = 0;
    } else {
      this.input.poll();
      const closeSelect = this.ui.isCharSelectOpen() && this.input.pressed('characterSelect');
      if (this.state === 'paused' && (this.input.pressed('pause') || closeSelect)) this.setPaused(false);
    }

    const alpha = this.state === 'playing' ? this.accumulator / FIXED_DT : 1;
    setDrawAlpha(alpha);
    this.player.render(this.state === 'playing' ? dt : 0, alpha);
    this.time.update(this.state === 'playing' ? dt : 0);
    this.updateEraVisuals();
    if (this.state !== 'paused') this.audio.setBattle(this.fighting);
    this.level.update(this.state === 'paused' ? 0 : dt, this.elapsed, this.player.renderPosition.x);
    this.env.update(this.elapsed, this.player.renderPosition, this.cam.camera.position);
    this.ui.update(dt);
    const who = this.roster.active;
    const core = this.levelDef.timeShift && this.hasCore;
    this.ui.setTimeCore(this.time.era === 'past', this.time.readiness, core);
    const ab = this.abilityHud();
    this.ui.setAbility(ab.phase, ab.meter);
    this.touch?.setAbilityState(ab.phase, ab.name, ABILITY_COLOR[who], who === 'aaron' && core);
    if (this.state === 'playing') this.instantCd = Math.max(0, this.instantCd - dt);
    this.abilityFx.update(this.state === 'paused' ? 0 : dt, this.elapsed, this.player.renderPosition, this.field.strength);
    this.echoFx.setStrength(this.echo.strength);
    this.renderCombat(this.state === 'paused' ? 0 : dt);
    this.renderPastSelf(this.state === 'playing' ? dt : 0);
    if (this.tracks && this.state === 'playing') this.leaveTracks(this.tracks, dt);
    this.post?.setEcho(this.echo.strength);

    if (this.state === 'menu') {
      // slow cinematic drift behind the title screen
      const x = 6 + Math.sin(this.elapsed * 0.05) * 10;
      this.tmpV.set(x, 1.2, 0);
      this.cam.update(dt, this.tmpV, 1, 0, true);
    } else {
      // a guardian fight is framed on both fighters, so neither hides behind the edge or the thumb buttons
      const g = this.combat.guardian;
      const duel = g !== null && (g.fighting || g.state === 'discover' || g.state === 'falling');
      const p = this.player.renderPosition;
      this.tmpV.copy(p);
      if (duel) this.tmpV.x += Math.max(-4, Math.min(4, (g.x - p.x) / 2));
      this.cam.update(dt, this.tmpV, duel ? 0 : this.player.facing, duel ? 0 : this.player.move.vx, this.player.move.grounded);
    }
    if (this.ui.journey.open) return; // the map covers the whole screen
    this.post?.setSun(this.env.sunInSky);
    if (this.post) this.post.render(this.elapsed, this.save.data.settings.reduceMotion);
    else this.renderer.render(this.scene, this.cam.camera);
  }

  /** Any fight going on, guardian included? */
  private get fighting(): boolean {
    const g = this.combat.guardian;
    return this.state === 'playing' && (this.combat.encounters.activeRun() !== undefined || (g !== null && g.fighting));
  }

  private fixedUpdate(dt: number): void {
    const inp = this.input;
    if (inp.pressed('pause')) {
      this.setPaused(true);
      return;
    }
    if (inp.pressed('characterSelect')) {
      this.openCharacterSelect();
      return;
    }
    if (inp.pressed('timeShift') && this.levelDef.timeShift) this.tryTimeShift();
    if (inp.pressed('ability')) this.useAbility();

    // moving / unstable platforms first, so a rider moves with the platform
    const p0 = this.player.position;
    const carry = this.level.mech.stepPlatforms(dt, p0.x, p0.y, this.player.move.vy);
    this.player.bodies = this.combat.enabled ? this.combat.bodies() : [];
    this.player.fixedUpdate(dt, inp, carry);
    this.physics.step();
    this.levelTime += dt;
    if (this.wholeRun) {
      const q = this.player.position;
      this.recorder.update(this.levelTime, { x: q.x, y: q.y, facing: this.player.facing, era: this.time.era, character: this.roster.active, grounded: this.player.move.grounded });
    }

    const p = this.player.position;
    if (p.y < KILL_PLANE_Y) {
      this.respawn();
      return;
    }

    // Combat: the player's swing, encounters, enemies (no-op in levels without encounters)
    if (this.combat.enabled) {
      const events = this.combat.update(dt, {
        attackPressed: inp.pressed('attack'),
        attackHeld: inp.held('attack'),
        skillPressed: inp.pressed('skill'),
        guardPressed: inp.pressed('guard'),
        player: { x: p.x, y: p.y, z: p.z, facing: this.player.facing, character: this.roster.active, era: this.time.era },
        field: this.field.active ? { active: true, x: p.x, y: p.y, radius: TEMPORAL_FIELD.radius } : null,
        echoSight: this.echo.active,
      });
      if (this.handleCombat(events)) return;
      this.syncSeals();
      this.teachSkills(dt);
    }

    if (this.rhythm) this.beat(dt);
    if (this.level.avalanche && this.runFrom(dt)) return;

    // Echo Sight: tick, then let mechanisms reveal/solidify (never inside Aaron)
    const wasActive = this.echo.active;
    this.echo.update(dt);
    if (wasActive && !this.echo.active) this.audio.play('echoOff');
    const fieldWas = this.field.active;
    this.field.update(dt);
    if (fieldWas && !this.field.active) this.audio.play('fieldOff');
    const mech = this.level.mech;
    mech.setEcho(this.echo.strength, this.echo.active, p.x, p.y, p.z);
    mech.setTemporalField({ active: this.field.active, x: p.x, y: p.y, radius: TEMPORAL_FIELD.radius });

    // Interactables (E / touch hand button)
    const near = mech.nearest(p.x, p.y);
    const spear = this.combat.guardian?.canClaim(p.x, p.y) ?? false;
    const post = this.combat.nearPost(p.x, p.y);
    this.ui.showInteract(spear ? this.combat.guardian!.def.prize?.take ?? 'Take the Time Spear' : post ? this.combat.postPrompt(post).text : near ? this.interactLabel(near) : null);
    if (inp.pressed('interact')) {
      if (spear) this.claimSpear();
      else if (post) {
        if (this.combat.postPrompt(post).ready) this.handleCombat(this.combat.usePost(p.x, p.y));
        else this.audio.play('deny');
      }
      else if (near) this.useInteractable(near);
    }
    this.handleMech(mech.takePending());
    this.handleMech(mech.checkPickups(p.x, p.y, this.time.era, this.echo.strength, p.z));

    this.handleMech(mech.checkSeek(p.x, p.y, p.z, this.time.era, this.echo.strength));

    const hit = this.level.query(p.x, p.y, this.time.era, p.z);
    if (hit.warp?.to) this.leadBack(hit.warp.to);
    if (hit.checkpoint) {
      this.checkpoint = { id: hit.checkpoint.id, x: hit.checkpoint.x, y: hit.checkpoint.y, era: this.time.era };
      if (!this.preview) this.save.data.checkpoint = { level: this.levelDef.id, id: hit.checkpoint.id };
      this.persistMech();
      this.combat.vitality.heal(); // waystones restore vitality
      if (hit.checkpoint.id !== 'cp-start') {
        this.audio.play('checkpoint');
        this.ui.toast(this.roster.available.length > 1 ? this.device.touch ? 'Waystone reached · people button to switch characters' : 'Waystone reached · C to switch characters' : 'Checkpoint reached', 'success');
      }
      if (hit.checkpoint.objective !== undefined) this.advanceObjective(hit.checkpoint.objective);
    }
    if (hit.objective?.objective !== undefined) this.advanceObjective(hit.objective.objective);
    if (hit.hint?.text) {
      this.ui.showHint((this.device.touch && hit.hint.touchText) || hit.hint.text);
      if (hit.hint.shake && !this.save.data.settings.reduceMotion) this.cam.addShake(0.35);
    }
    if (hit.secret) this.discoverSecret(hit.secret);
    // where a Time Spear is the goal, taking it completes the level (claimSpear)
    if (hit.goal && !this.combat.guardian) this.completeLevel();
    if (this.claiming > 0) {
      this.claiming -= dt;
      if (this.claiming <= 0) this.completeLevel();
    }
  }

  /** Objective to resume at: the checkpoint's, or later if the saved mechanism state is further along. */
  private objectiveFromState(base: number): number {
    const mech = this.level.mech;
    let o = base;
    const g = this.combat.guardian;
    if (g?.spear === 'free') o = Math.max(o, g.def.objectives.claim);
    for (const i of this.levelDef.interactables ?? []) if (i.objective !== undefined && mech.isUsed(i.id)) o = Math.max(o, i.objective);
    for (const pz of this.levelDef.puzzles ?? []) if (pz.objective !== undefined && mech.isSolved(pz.id)) o = Math.max(o, pz.objective);
    for (const b of this.levelDef.beams ?? []) if (b.objective !== undefined && mech.isSolved(b.id)) o = Math.max(o, b.objective);
    return o;
  }

  // ------------------------------------------------------------------ abilities (Q)
  /** Q / ✦ uses the active character's ability (spec §7). */
  private useAbility(): void {
    switch (this.roster.active) {
      case 'aaron': this.tryEchoSight(); break;
      case 'kael': this.tryTemporalField(); break;
      case 'aerin': this.tryTargeted('vineSeed', 'Nothing to grow here. Look for a glowing green seed pod.'); break;
      case 'nyra': this.tryTargeted('generator', 'No machine within reach. Look for a Chronari generator.'); break;
    }
  }

  /** The hero acts out the power they just used. */
  private showPower(): void {
    this.player.model.cast(!this.save.data.settings.reduceMotion);
  }

  /** Aerin and Nyra act on the mechanism in front of them (the same as E). */
  private tryTargeted(kind: InteractableDef['kind'], none: string): void {
    if (this.instantCd > 0) return;
    const p = this.player.position;
    const near = this.level.mech.nearest(p.x, p.y);
    if (!near || near.kind !== kind) {
      this.audio.play('deny');
      this.ui.toast(none, 'warn');
      return;
    }
    this.instantCd = INSTANT_COOLDOWN;
    this.showPower();
    this.useInteractable(near);
  }

  private tryTemporalField(): void {
    const res = this.field.toggle();
    if (!res.ok) {
      this.audio.play('deny');
      if (res.reason) this.ui.toast(res.reason, 'warn');
      return;
    }
    this.audio.play(this.field.active ? 'fieldOn' : 'fieldOff');
    if (this.field.active) {
      this.showPower();
      const p = this.player.position;
      this.abilityFx.burst(p.x, p.y, KAEL_COLOR, 36, 4, 0.12, 0.9);
    }
  }

  /** Ability HUD for the active character. */
  private abilityHud(): { phase: AbilityPhase; meter: number; name: string } {
    const who = this.roster.active;
    const name = ABILITIES[CHARACTERS[who].abilities[who === 'aaron' ? 1 : 0]].name;
    if (who === 'aaron') return { phase: this.echo.phase, meter: this.echo.meter, name };
    if (who === 'kael') return { phase: this.field.phase, meter: this.field.meter, name };
    const cd = this.instantCd;
    return { phase: cd > 0 ? 'recharging' : 'ready', meter: 1 - cd / INSTANT_COOLDOWN, name };
  }

  // ------------------------------------------------------------------ Echo Sight & mechanisms
  private tryEchoSight(): void {
    const res = this.echo.toggle();
    if (!res.ok) {
      this.audio.play('deny');
      if (res.reason) this.ui.toast(res.reason, 'warn');
      return;
    }
    if (this.echo.active) {
      this.showPower();
      this.audio.play('echoOn');
      const sp = this.worldToScreen(this.player.renderPosition);
      this.echoFx.open(sp.x, sp.y);
    } else {
      this.audio.play('echoOff');
    }
  }

  private interactLabel(i: InteractableDef): string {
    const mech = this.level.mech;
    const who = this.roster.active;
    if (i.kind === 'recruit') return `Talk to ${CHARACTERS[i.character ?? 'aerin'].name}`;
    if (i.kind === 'vineSeed') {
      if (mech.isGrown(i.id)) return 'Living vines';
      return who === 'aerin' ? 'Grow the vines' : 'Dormant vine seed · Aerin';
    }
    if (i.kind === 'generator') {
      if (mech.isPowered(i.id)) return 'Generator running';
      if (i.runsIn === this.time.era) return 'Start the generator';
      return who === 'nyra' ? 'Repair the generator' : 'Broken generator · Nyra';
    }
    if (i.kind === 'mural') return this.level.mech.isUsed(i.id) ? 'Read the mural' : 'Touch the mural';
    if (i.kind === 'prism') return mech.beams.isSettled(i.id) ? 'Steady light' : 'Turn the prism';
    if (i.kind === 'timeCore') return who === 'aaron' ? 'Take the Time Core' : 'The Time Core · Aaron';
    const glyph = i.glyph ? i.glyph[0].toUpperCase() + i.glyph.slice(1) : 'Glyph';
    return `Touch the ${glyph} stone`;
  }

  private useInteractable(i: InteractableDef): void {
    const mech = this.level.mech;
    const events = mech.interact(i.id, this.time.era, this.roster.active);
    if (i.objective !== undefined && mech.isUsed(i.id)) this.advanceObjective(i.objective);
    this.handleMech(events);
  }

  private handleMech(events: MechEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'coreFound': {
          this.coreTaken = true;
          if (!this.preview) this.save.data.storyFlags[STORY_FLAGS.timeCore] = true;
          this.player.setAaronCore(true);
          this.audio.play('awaken');
          if (!this.save.data.settings.reduceMotion) this.cam.addShake(0.2);
          const p = this.player.position;
          this.abilityFx.burst(p.x, p.y + 0.4, 0x5ff2ff, 48, 4, 0.12, 1.2);
          if (e.lore) this.ui.showLore('THE TIME CORE', e.lore.title, e.lore.text, 'echo', 12);
          this.ui.showHint('The Time Core is yours. Press T (touch: the glowing cyan Time button) to Time Shift between the Present and the Past.', 10);
          this.persistMech();
          this.checkAchievements();
          break;
        }
        case 'awaken':
          this.echo.unlocked = true;
          this.save.data.storyFlags[ECHO_FLAG] = true;
          this.audio.play('awaken');
          this.ui.flashEchoAwaken();
          if (e.lore) this.ui.showLore('CHRONARI MURAL', e.lore.title, e.lore.text, 'echo', 12);
          this.ui.showHint('Echo Sight awakened. Press Q (touch: ✦) to see echoes of the past: hidden paths, symbols and memories.', 10);
          this.persistMech();
          this.checkAchievements();
          break;
        case 'lore':
          this.ui.showLore(e.heading ?? 'CHRONARI MURAL', e.lore.title, e.lore.text);
          if (e.found !== undefined) { this.audio.play('collect'); this.advanceObjective(this.levelDef.seek!.objective + e.found); this.persistMech(); }
          break;
        case 'dormant':
          this.audio.play('dormant');
          this.ui.toast(e.text, 'warn');
          break;
        case 'stone':
          if (e.outcome === 'progress' || e.outcome === 'solved') this.audio.play('stone');
          else if (e.outcome === 'wrong') {
            this.audio.play('wrong');
            this.ui.toast('The stones fall silent. The order was wrong.', 'warn');
          } else if (e.outcome === 'already-lit') this.ui.toast('This stone is already glowing.', 'info');
          else if (e.outcome === 'already-solved') this.ui.toast('The seal is already open.', 'info');
          break;
        case 'doorOpened': {
          this.audio.play('door');
          if (!this.save.data.settings.reduceMotion) this.cam.addShake(0.25);
          this.ui.toast(this.doorMessage(e.id), 'success');
          const pz = (this.levelDef.puzzles ?? []).find((p) => p.opens === e.id);
          if (pz?.objective !== undefined) this.advanceObjective(pz.objective);
          this.persistMech();
          break;
        }
        case 'turned':
          this.audio.play('stone');
          break;
        case 'charged': {
          this.audio.play('solve');
          const r = e.beam.receiver;
          this.abilityFx.burst(r.x, r.y, 0xd58cff, 36, 3.5, 0.12, 1);
          if (e.beam.bridge) this.ui.toast('A bridge of light takes shape', 'success');
          else if (e.waiting) this.ui.toast('One receiver holds its light. Another is still dark.', 'info');
          if (e.beam.objective !== undefined) this.advanceObjective(e.beam.objective);
          this.persistMech();
          break;
        }
        case 'needs': {
          this.audio.play('dormant');
          const who = CHARACTERS[e.character];
          const how = this.roster.isUnlocked(e.character)
            ? ` Switch to ${who.name} at a waystone (C).`
            : ` ${who.name} joins in Level ${stageNumber(who.unlockLevel)}.`;
          this.ui.showHint(e.text + how, 6);
          break;
        }
        case 'info':
          this.ui.toast(e.text, 'info');
          break;
        case 'grown': {
          this.audio.play('grow');
          const i = this.findInteractable(e.id);
          if (i) {
            this.abilityFx.burst(i.x, i.y + 0.6, AERIN_COLOR, 40, 3.5, 0.13, 1.3);
            for (const g of i.grows ?? []) this.abilityFx.burst(g.x, g.y, 0x9cff9c, 24, 2.2, 0.11, 1.2);
          }
          this.ui.toast('The vines answer Aerin', 'success');
          this.persistMech();
          break;
        }
        case 'powered': {
          this.audio.play('power');
          const i = this.findInteractable(e.id);
          if (i) this.abilityFx.burst(i.x, i.y + 1, NYRA_COLOR, 44, 5, 0.1, 0.8);
          this.ui.toast(e.waiting ? 'One generator runs. The door waits for the other.' : i?.runsIn === this.time.era ? 'Started. It has been running ever since.' : 'Nyra brings the generator back to life', 'success');
          this.persistMech();
          break;
        }
        case 'recruit': {
          const c = e.character;
          const why = this.preview ? null : recruitmentGuard(this.levelDef.stage, c);
          if (why) {
            this.ui.toast(why, 'warn');
            break;
          }
          this.roster.recruit(c);
          if (!this.preview && !this.save.data.unlockedCharacters.includes(c)) {
            this.save.data.unlockedCharacters.push(c);
            this.persistMech();
            this.checkAchievements();
          }
          this.audio.play('recruit');
          const p = this.player.position;
          this.abilityFx.burst(p.x + 0.8, p.y, CHARACTERS[c].color, 40, 3, 0.12, 1.2);
          if (e.lore) this.ui.showLore(this.preview ? 'COMPANION · TRIAL' : 'COMPANION JOINS', e.lore.title, e.lore.text, 'echo', 9);
          this.ui.showHint(`${CHARACTERS[c].name} joined${this.preview ? ' for this session' : ''}. At a waystone press C (touch: the people button) to switch.`, 7);
          break;
        }
        case 'collected': {
          const d = e.def;
          if (this.preview) this.sessionCollected.add(d.id);
          else {
            const key = collectibleKey(this.levelDef.id, d.id);
            const fresh = !this.save.data.collectibles[key];
            this.save.data.collectibles[key] = true;
            if (d.kind === 'shard' && fresh) this.save.data.timeShards++;
            if (d.kind === 'ruby' && fresh) this.save.data.rubies++;
            void this.save.save();
            this.checkAchievements();
          }
          this.audio.play('collect');
          const kind = d.kind ?? 'memory';
          this.ui.showLore(COLLECT_HEADING[kind], d.lore.title, d.lore.text, kind === 'relic' || kind === 'shard' || kind === 'ruby' ? 'relic' : 'echo');
          this.refreshCollectibles();
          break;
        }
      }
    }
  }

  /** Hidden room (spec §13.5): saved once; its lore card shows the first time. */
  private discoverSecret(t: TriggerDef): void {
    const key = secretKey(this.levelDef.id, t.id);
    const first = this.preview ? !this.sessionCollected.has(key) : !this.save.data.collectibles[key];
    if (!first) return;
    if (this.preview) this.sessionCollected.add(key);
    else {
      this.save.data.collectibles[key] = true;
      void this.save.save();
      this.checkAchievements();
    }
    this.audio.play('collect');
    this.ui.toast('Hidden place discovered', 'success');
    if (t.lore) this.ui.showLore('HIDDEN PLACE', t.lore.title, t.lore.text, 'relic', 11);
    this.refreshCollectibles();
  }

  private doorMessage(doorId: string): string {
    const viaVine = (this.levelDef.interactables ?? []).some((i) => i.kind === 'vineSeed' && i.opens === doorId);
    if (viaVine) return 'The roots draw back';
    if ((this.levelDef.beams ?? []).some((b) => b.opens === doorId)) return 'The light opens the door';
    if (doorId === 'shrine-door') return 'The shrine door grinds open';
    return 'The seal opens';
  }

  /** Award badges the save now qualifies for (spec §13.6). */
  private checkAchievements(): void {
    if (this.preview) return;
    for (const b of newlyEarned(this.save.data, CAMPAIGN_LEVELS)) {
      this.save.data.achievements.push(b.id);
      this.ui.toast(`Achievement · ${b.name}`, 'success');
    }
    void this.save.save();
  }

  /** Save the level's mechanism state (murals used, puzzles solved) with the checkpoint. */
  private persistMech(): void {
    if (this.preview) return; // preview sessions are never saved
    this.save.data.levelState[this.levelDef.id] = this.level.mech.getState();
    void this.save.save();
  }

  private findInteractable(id: string): InteractableDef | undefined {
    return (this.levelDef.interactables ?? []).find((i) => i.id === id);
  }

  private collectedIds(): Set<string> {
    if (this.preview) {
      const own = `${this.levelDef.id}:`;
      return new Set([...this.sessionCollected].map((k) => (k.startsWith(own) ? k.slice(own.length) : k)));
    }
    const prefix = `${this.levelDef.id}:`;
    return new Set(Object.keys(this.save.data.collectibles).filter((k) => k.startsWith(prefix) && this.save.data.collectibles[k]).map((k) => k.slice(prefix.length)));
  }

  private collectibleCounts(): { memories: [number, number]; relics: [number, number]; logs: [number, number]; shards: [number, number]; rubies: [number, number]; secrets: [number, number] } {
    const have = this.collectedIds();
    const all = this.levelDef.collectibles ?? [];
    const count = (kind: CollectibleKind) => {
      const list = all.filter((c) => (c.kind ?? 'memory') === kind);
      return [list.filter((c) => have.has(c.id)).length, list.length] as [number, number];
    };
    const secrets = this.levelDef.triggers.filter((t) => t.kind === 'secret');
    return {
      memories: count('memory'), relics: count('relic'), logs: count('log'), shards: count('shard'), rubies: count('ruby'),
      secrets: [secrets.filter((t) => have.has(`secret:${t.id}`)).length, secrets.length],
    };
  }

  private refreshCollectibles(): void {
    const c = this.collectibleCounts();
    this.ui.setCollectibles(c);
  }

  private advanceObjective(i: number): void {
    if (i <= this.objectiveIndex) return;
    this.objectiveIndex = i;
    this.ui.setObjective(this.levelDef.objectives[i]);
  }

  private tryTimeShift(): void {
    if (this.rhythm?.holds(this.player.position.x)) {
      this.audio.play('deny');
      this.fx.deny();
      this.ui.toast('Time does not listen to you here. Listen to it: it turns on a beat.', 'info');
      return;
    }
    if (!this.hasCore) {
      this.audio.play('deny');
      if (this.elapsed - this.lastTimeDeny > 1.5) {
        this.ui.toast('Aaron has nothing to shift time with yet. Something glows at the old altar ahead…', 'warn');
        this.lastTimeDeny = this.elapsed;
      }
      return;
    }
    if (this.roster.active !== 'aaron') {
      // only Aaron carries the Time Core (spec §7)
      this.audio.play('deny');
      this.fx.deny();
      if (this.elapsed - this.lastTimeDeny > 1.5) {
        this.ui.toast('Only Aaron carries the Time Core. Switch back to him at a waystone — it is free.', 'warn');
        this.lastTimeDeny = this.elapsed;
      }
      return;
    }
    const p = this.player.position;
    const res = this.time.shift((target) => this.level.checkShiftSafety(target, p.x, p.y, p.z));
    if (!res.ok) {
      this.audio.play('deny');
      this.fx.deny();
      if (res.reason && !res.reason.startsWith('Time Core recharging')) this.ui.toast(res.reason, 'warn');
      return;
    }
    this.showPower();
    this.eraTurned();
  }

  /** The other age is here: world, sound and picture follow. */
  private eraTurned(): void {
    const past = this.time.era === 'past';
    this.level.setEra(this.time.era);
    this.audio.play(past ? 'shiftPast' : 'shiftPresent');
    this.audio.setEra(past);
    const sp = this.worldToScreen(this.player.renderPosition);
    this.fx.play(sp.x, sp.y, past, this.save.data.settings.reduceMotion);
  }

  /** The avalanche wakes, comes and may reach him. True when it has. */
  private runFrom(dt: number): boolean {
    const a = this.level.avalanche!, x = this.player.position.x;
    const news = a.step(dt, x, this.time.era);
    if (news === 'woke') { this.audio.play('guardianWake'); this.ui.toast('The slope wakes. Run!', 'warn'); }
    else if (news === 'spent') { this.audio.play('guardianSlam'); this.ui.toast('It lies still again', 'success'); }
    else if (news === 'caught') { this.respawn(); return true; }
    else if (a.state === 'falling') {
      this.rumble -= dt;
      if (this.rumble <= 0) { this.rumble = 0.85 - 0.4 * a.near(x); this.audio.play('guardianWave'); }
    }
    return false;
  }

  /** Where time will not listen to Aaron it turns by itself, always after a warning. */
  private beat(dt: number): void {
    const p = this.player.position;
    const b = this.rhythm!.update(dt, p.x);
    this.ui.setEraWarning(b.warn);
    if (b.tick) this.audio.play('switch');
    if (b.flip === null || b.flip === this.time.era) return;
    this.time.cooldownLeft = 0;
    const res = this.time.shift((target) => this.level.checkShiftSafety(target, p.x, p.y, p.z));
    if (!res.ok) { this.rhythm!.wait(); return; }
    this.eraTurned();
  }

  private leaveTracks(tracks: SnowTracks, dt: number): void {
    const p = this.player.renderPosition;
    tracks.walk(this.player, { x: p.x, feet: p.y - 0.82, z: p.z, grounded: this.player.move.grounded }, dt);
    tracks.update(dt);
  }

  private updateEraVisuals(): void {
    const e = this.time.transition;
    const eased = e * e * (3 - 2 * e);
    const blend = this.time.era === 'past' ? eased : 1 - eased;
    this.env.setEraBlend(blend);
    this.post?.setEraBlend(blend);
    this.player.model.setCorePulse(Math.max(0, 1 - e) * (e < 1 ? 1 : 0));
  }

  /** The echo of the best run: only on whole runs, so both start together. */
  private loadPastSelf(fresh: boolean): void {
    this.past = null;
    this.ui.setPastSelf(null);
    const id = this.levelDef.id;
    if (fresh || !this.wholeRun || !this.save.data.records[id]?.best) return;
    void this.save.loadRun(id).then((run) => { if (run && this.wholeRun) this.past = new PastSelf(run); });
  }

  private renderPastSelf(dt: number): void {
    const on = this.past !== null && this.state !== 'menu' && this.save.data.settings.pastSelf;
    if (!on && !this.pastView) return;
    this.pastView ??= new PastSelfView(this.scene);
    const p = this.player.renderPosition;
    this.pastView.update(dt, on ? this.past!.pose(this.levelTime) : null, p);
    this.ui.setPastSelf(on && this.state === 'playing' ? this.past!.lead(this.levelTime, this.farthest = Math.max(this.levelTime < 0.2 ? p.x : this.farthest, p.x)) : null);
  }

  /** A way that leads back to where it began: no harm done, but he has to find the right one. */
  private leadBack(to: { x: number; y: number }): void {
    this.player.teleport(to.x, to.y);
    this.cam.snap(this.player.position);
    this.audio.play(this.time.era === 'past' ? 'shiftPast' : 'shiftPresent');
    this.ui.toast('This is where you came in…', 'info');
  }

  private respawn(): void {
    this.falls++;
    const cp = this.checkpoint;
    this.rhythm?.reset();
    if (this.level.avalanche && cp.x < this.level.avalanche.def.to) this.level.avalanche.reset();
    // restore the era the checkpoint was reached in, so the route is always valid
    if (this.time.era !== cp.era) {
      this.time.era = cp.era;
      this.time.transition = 1;
      this.level.setEra(cp.era, true);
      this.audio.setEra(cp.era === 'past');
      this.fx.setEra(cp.era === 'past');
    }
    this.player.teleport(cp.x, cp.y);
    this.cam.snap(this.player.position);
    this.echo.reset();
    this.field.reset();
    this.level.mech.setEcho(0, false, cp.x, cp.y);
    this.level.mech.resetPartialPuzzles();
    this.resetCombatForRespawn();
    this.ui.toast('The Time Core pulls you back…', 'info');
  }

  // ------------------------------------------------------------------ combat (Enemy Milestone 1)
  private encounterFlags(): Set<string> {
    const flags = this.save.data.storyFlags;
    return new Set(this.combat.encounters.defs.map((d) => d.id).filter((id) => flags[encounterFlag(id)] === true));
  }

  /** New run of the level. A resumed run keeps encounters it had already cleared. */
  private startCombat(resumed: boolean): void {
    const claimed = this.preview ? new Set<string>() : this.encounterFlags();
    this.combat.encounters.claimed = claimed;
    const g = this.combat.guardian;
    const freed = resumed && g !== null && this.save.data.storyFlags[guardianFlag(g.def.id)] === true;
    this.combat.startLevel(resumed ? claimed : [], freed);
    if (g && !resumed) delete this.save.data.storyFlags[guardianFlag(g.def.id)]; // a new run wakes it again
    this.claiming = 0;
    this.syncSeals();
    this.combat.reached = storyReached(this.levelDef.stage, this.save.data.completedLevels.flatMap((n) => campaignLevel(n)?.stage ?? []));
    this.refreshUpgrades();
    this.player.setArmed(this.combat.enabled);
    this.lesson = null;
    this.lessonWait = 3;
    this.combatFx.clearWarnings();
    this.combatHud.hideEncounter();
    this.combatHud.setVisible(this.combat.enabled);
    this.touch?.setCombat(this.combat.enabled);
  }

  /** The seals follow the fights: closed until the fight before them is won. */
  private syncSeals(): void {
    for (const d of this.combat.encounters.defs) this.level.mech.setSeal(sealId(d.id), this.combat.encounters.sealed(d.id));
  }

  /** Upgrades follow from the optional fights recorded in the save, in any level. */
  private refreshUpgrades(): void {
    const won = Object.keys(this.save.data.storyFlags).filter((k) => k.startsWith('encounter:') && this.save.data.storyFlags[k]).map((k) => k.slice('encounter:'.length));
    this.combat.setUpgrades(earnedUpgrades(new Set(won)));
  }

  /**
   * A newly learned skill is explained once, in a calm moment: never over another hint, never in
   * a fight, one at a time. It counts as shown after 4 seconds, so a hint cut short comes back.
   */
  private teachSkills(dt: number): void {
    if (this.preview) return;
    const l = this.lesson;
    if (l) {
      if (this.ui.hintText !== l.text) this.lesson = null;
      else if ((l.shown += dt) >= 4) {
        this.save.data.storyFlags[lessonFlag(l.id)] = true;
        void this.save.save();
        this.lesson = null;
        this.lessonWait = 15;
      }
      return;
    }
    this.lessonWait -= dt;
    const g = this.combat.guardian;
    if (this.lessonWait > 0 || !this.ui.quiet || this.combat.enemies.active.length > 0 || this.combat.spawner.pending > 0 || (g !== null && g.state !== 'asleep')) return;
    const next = pendingLessons(this.roster.active, this.combat.reached, this.save.data.storyFlags)[0];
    if (!next) return;
    this.ui.showHint(lessonText(next, this.device.touch), 8);
    this.lesson = { id: next.id, text: this.ui.hintText, shown: 0 };
  }

  private resetCombatForRespawn(): void {
    if (!this.combat.enabled) return;
    this.combat.respawn();
    this.combatFx.clearWarnings();
    this.combatHud.hideEncounter();
  }

  /** Turn combat events into sound, light and HUD. Returns true when the player went down (respawned). */
  private handleCombat(events: CombatEvent[]): boolean {
    const calm = this.save.data.settings.reduceMotion;
    for (const e of events) {
      this.atSide('enemy' in e && typeof e.enemy === 'object' ? e.enemy.z : this.player.position.z);
      switch (e.type) {
        case 'swing':
          this.audio.play('swing');
          this.combatFx.heading = e.facing > 0 ? 0 : Math.PI;
          this.combatFx.swing(e.x, e.y, e.weapon.basic.range, lightOf(this.roster.active));
          this.player.model.swing();
          break;
        case 'skill': {
          const k = e.skill;
          this.audio.play(k.slot === 'guard' ? 'skillGuard' : k.slot === 'power' ? 'skillHeavy' : k.id === 'vineSnare' ? 'skillVine' : k.id === 'slowField' ? 'skillField' : 'skillPulse');
          this.skillFx.cast(k, e.x, e.y, e.facing, e.range, lightOf(k.character));
          if (k.slot !== 'guard') this.player.model.swing(1.25);
          if (k.id === 'thornBurst') this.abilityFx.burst(e.x, e.y - 0.4, AERIN_COLOR, 30, 4.2, 0.1, 0.6);
          if (k.slot === 'power' && !calm) this.cam.addShake(0.12);
          break;
        }
        case 'skillNotReady':
          this.audio.play('deny');
          break;
        case 'snared':
          this.abilityFx.burst(e.enemy.x, e.enemy.y + 0.3, AERIN_COLOR, 18, 2, 0.09, 0.7);
          break;
        case 'guarded':
          this.audio.play('guardStop');
          this.skillFx.flare();
          this.abilityFx.burst(e.x, e.y + 0.2, new THREE.Color(weaponFor(e.skill.character).color).getHex(), 14, 2.6, 0.08, 0.5);
          break;
        case 'turretShot':
          this.audio.play('turretShot');
          this.skillFx.shot(e.x, e.y, e.tx, e.ty);
          break;
        case 'warning':
          this.audio.play('enemyWarn');
          this.combatFx.warn(e.x, e.y, WARNING_TIME);
          this.abilityFx.burst(e.x, e.y + 0.6, 0x7ee8ff, 18, 1.6, 0.09, 1.1);
          if (!calm) this.cam.addShake(0.08); // faint ground tremor
          break;
        case 'telegraph':
          this.audio.play('enemyTelegraph');
          break;
        case 'fade':
          this.audio.play('wispFade');
          break;
        case 'reappear':
          this.audio.play('wispReturn');
          break;
        case 'enemyAttack':
          this.audio.play(e.enemy.cfg.attack.shape === 'burst' ? 'thornBurst' : e.enemy.cfg.attack.shape === 'bolt' ? 'droneShot' : 'enemyLunge');
          break;
        case 'shieldUp':
          this.audio.play('crystalUp');
          break;
        case 'shieldDown':
          this.audio.play('crystalBreak');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + 0.7, 0xc48bff, 26, 3.4, 0.1, 0.7);
          break;
        case 'enemyBlocked':
          this.audio.play('guardianBlock');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + 0.7, 0xc48bff, 6, 1.6, 0.06, 0.3);
          if (this.elapsed - this.lastBlockToast > 4) {
            this.lastBlockToast = this.elapsed;
            this.ui.toast('The crystal turns your strike aside', 'warn');
          }
          break;
        case 'split':
          this.audio.play('phantomSplit');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + 1, 0xa9b8ff, 20, 2.2, 0.09, 0.7);
          break;
        case 'echoPopped':
          this.audio.play('echoPop');
          this.abilityFx.burst(e.x, e.y, 0xa9b8ff, 22, 2.8, 0.08, 0.6);
          break;
        case 'bell':
          this.audio.play('bell');
          this.postViews.find((v) => v.def.kind === 'bell' && v.def.x === e.x)?.ring(this.elapsed);
          this.abilityFx.burst(e.x + 0.7, e.y + 2.3, 0xffd27a, 26, 4, 0.08, 0.8);
          break;
        case 'distracted':
          break; // its view shows it listening
        case 'disabled':
          this.audio.play('droneOff');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + e.enemy.hover + 0.4, 0x7ee8ff, 20, 2.4, 0.08, 0.7);
          break;
        case 'rebooted':
          this.audio.play('droneOn');
          break;
        case 'boltEnded':
          this.abilityFx.burst(e.x, e.y, 0xff4fd8, 8, 1.8, 0.06, 0.35);
          break;
        case 'enemyHit':
          this.audio.play('enemyHit');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + e.enemy.hover + 0.45, 0x7ee8ff, 14, 2.6, 0.08, 0.5);
          if (!calm) this.cam.addShake(0.05);
          break;
        case 'enemyDefeated':
          this.audio.play('enemyDefeat');
          this.abilityFx.burst(e.enemy.x, e.enemy.y + e.enemy.hover + 0.45, 0xbff6ff, 34, 3.2, 0.1, 1.0);
          this.combatHud.setRemaining(this.combat.encounters.remaining(e.enemy.encounter));
          break;
        case 'playerHurt': {
          this.audio.play('playerHurt');
          const away = Math.sign(this.player.position.x - e.fromX) || 1;
          this.player.move.vx = away * 7;
          this.player.move.vy = Math.max(this.player.move.vy, 4.5);
          if (!calm) this.cam.addShake(0.2);
          break;
        }
        case 'playerDown':
          this.respawn();
          return true;
        case 'started':
          this.combatHud.showEncounter(e.def.name, e.def.objective, e.def.spawns.length);
          if (e.def.hint) this.ui.showHint(this.device.touch ? e.def.hint.touch : e.def.hint.keyboard, 8, true);
          break;
        case 'cleared':
          this.audio.play('encounterClear');
          this.combatHud.showCleared(`${e.def.name} · cleared`);
          if (e.firstTime && !this.preview) {
            this.save.data.storyFlags[encounterFlag(e.def.id)] = true;
            void this.save.save();
            this.refreshUpgrades();
            const up = encounterUpgrade(e.def);
            if (up) this.ui.toast(`Upgrade: ${UPGRADES[up].name} · ${UPGRADES[up].text}`, 'success');
          }
          break;
        case 'abandoned':
          this.combatFx.clearWarnings();
          this.combatHud.hideEncounter();
          break;
        // ---- the Time Spear and its guardian
        case 'spearFound':
          this.combatFx.clearWarnings();
          this.combatHud.hideEncounter();
          this.spearView?.pulse();
          this.audio.play('awaken');
          this.advanceObjective(this.combat.guardian!.def.objectives.fight);
          this.ui.showHint(this.combat.guardian!.def.texts.found, 4, true);
          break;
        case 'guardianWakes':
          this.audio.play('guardianWake');
          if (!calm) this.cam.addShake(0.22);
          break;
        case 'guardianPhase':
          if (e.index > 0) this.audio.play('guardianPhase');
          this.ui.showHint(this.device.touch ? e.phase.hint.touch : e.phase.hint.keyboard, 8, true);
          break;
        case 'guardianWindup':
          this.audio.play('enemyTelegraph');
          break;
        case 'guardianSlam':
          this.audio.play('guardianSlam');
          if (!calm) this.cam.addShake(0.22);
          break;
        case 'guardianWave':
          this.audio.play('guardianWave');
          break;
        case 'guardianRecall':
          this.audio.play('guardianSlam');
          this.audio.play('guardianWave');
          if (!calm) this.cam.addShake(0.1);
          break;
        case 'falseEcho':
          this.audio.play('guardianBlock');
          this.abilityFx.burst(e.x, e.y, 0xb49cff, 22, 2.6, 0.08, 0.7);
          this.ui.toast(this.combat.guardian!.def.texts.falseEcho ?? '', 'warn');
          break;
        case 'echoesFade':
          this.audio.play('guardianPhase');
          this.ui.toast('The false ones fade. Only the real one is left.', 'success');
          break;
        case 'guardianVents':
          this.audio.play('steam');
          if (!calm) this.cam.addShake(0.12);
          break;
        case 'guardianOverload': {
          const g = this.combat.guardian!;
          this.audio.play('overload');
          this.abilityFx.burst(g.x, g.y + 1.8, 0xffd27a, 44, 5, 0.1, 0.9);
          if (!calm) this.cam.addShake(0.2);
          this.ui.toast('Overloaded! The hatch is open.', 'success');
          break;
        }
        case 'plateBursts':
          this.audio.play('steam');
          this.ui.toast('The pressure forces the hatch open!', 'success');
          break;
        case 'guardianOpens':
          this.audio.play('guardianOpen');
          break;
        case 'guardianHit':
          this.audio.play('enemyHit');
          this.guardianView?.hit();
          this.abilityFx.burst(e.x, e.y, 0xffd27a, 20, 3, 0.09, 0.6);
          if (!calm) this.cam.addShake(0.08);
          break;
        case 'guardianBlocked':
          this.audio.play('guardianBlock');
          this.abilityFx.burst(e.x, e.y, 0x7e8ca8, 6, 1.6, 0.06, 0.3);
          if (this.elapsed - this.lastBlockToast > 4) {
            this.lastBlockToast = this.elapsed;
            this.ui.toast(e.reason === 'ward' ? 'The ward turns your strike aside. Try the other age.' : (e.reason === 'plated' && this.combat.guardian!.def.texts.plated) || this.combat.guardian!.def.texts.closed, 'warn');
          }
          break;
        case 'wardCracks':
          this.audio.play('guardianPhase');
          this.ui.toast('The ward cracks! Strike when the core opens.', 'success');
          break;
        case 'guardianSleeps':
          this.ui.toast(this.combat.guardian!.def.texts.sleeps, 'info');
          break;
        case 'guardianFalls':
          this.audio.play('guardianFall');
          this.abilityFx.burst(e.x, this.combat.guardian!.y + 1.4, 0x7ee8ff, 48, 4, 0.12, 1.4);
          if (!calm) this.cam.addShake(0.3);
          break;
        case 'spearFree': {
          const g = this.combat.guardian!;
          this.audio.play('spearFree');
          this.spearView?.pulse();
          this.combat.vitality.heal();
          this.advanceObjective(g.def.objectives.claim);
          this.combatHud.showCleared(g.def.prize?.free ?? 'The Time Spear is free');
          this.save.data.storyFlags[guardianFlag(g.def.id)] = true;
          void this.save.save();
          break;
        }
      }
    }
    return false;
  }

  /** Effects appear on the path their cause is on. */
  private atSide(z: number): void {
    this.abilityFx.z = this.combatFx.z = this.skillFx.z = z;
  }

  /** Per rendered frame: enemy views, combat light, HUD, mercy flicker. */
  private renderCombat(dt: number): void {
    if (!this.combat.enabled) return;
    this.enemyViews.sync(this.combat.enemies.active, this.elapsed, this.save.data.settings.reduceMotion, this.echo.strength);
    this.combatFx.showBolts(this.combat.bolts.live);
    for (const v of this.postViews) {
      const boss = this.combat.guardian?.def.posts?.includes(v.def) ? this.combat.guardian : null;
      v.update(this.elapsed, this.combat.postReady(v.def.id) && (!boss || boss.sealed), this.save.data.settings.reduceMotion, boss?.inPostReach(v.def.x));
    }
    this.combatFx.update(dt, this.elapsed);
    this.combatHud.update(dt);
    const who = this.roster.active;
    const color = lightOf(who);
    const sk = this.combat.skills;
    this.skillFx.update(dt, this.elapsed, sk, this.player.renderPosition, color, this.combat.enemies.active, this.save.data.settings.reduceMotion);
    const learned = sk.hud(who, this.combat.reached, this.combat.stats);
    this.combatHud.setSkills(learned, this.device.touch);
    this.touch?.setSkills(learned, sk.held > 0.15 ? sk.held / HOLD_TIME : 0, color);
    const v = this.combat.vitality;
    this.combatHud.setVitality(v.hp, v.invulnerable > 0);
    const g = this.combat.guardian;
    if (g && this.guardianView) {
      const calm = this.save.data.settings.reduceMotion;
      const warded = g.warded(this.time.era, this.field.active);
      this.guardianView.era = this.time.era;
      this.guardianView.update(g, dt, this.elapsed, calm, this.echo.strength);
      this.spearView?.update(dt, this.elapsed, g.spear, calm);
      this.combatHud.setGuardian(g.fighting && this.state !== 'complete' ? {
        name: g.def.name, phase: g.phaseIndex, phaseName: g.phase.name, phases: g.def.phases.length, hp: g.hp, maxHp: g.maxHp,
        status: g.state === 'windup' || g.state === 'strike' ? 'danger' : warded ? 'ward' : g.state === 'open' ? 'open' : g.sealed ? 'sealed' : '',
      } : null);
    }
    this.touch?.setAttackReady(this.combat.attack.readiness);
    // a hero who has just been hit glows softly; switching the model off and on made it flicker apart while running
    this.player.model.setHurt(this.state === 'playing' ? v.invulnerable : 0, this.elapsed);
  }

  /** The Time Spear is taken: it rises into light, then the level is complete. */
  private claimSpear(): void {
    const g = this.combat.guardian;
    const p = this.player.position;
    if (!g?.claim(p.x, p.y)) return;
    this.claiming = SPEAR_CLAIM_TIME;
    this.player.frozen = true;
    this.audio.play('spearClaim');
    this.ui.showInteract(null);
    this.abilityFx.burst(g.def.spear.x, g.y + 1.8, 0xffd27a, 48, 3.4, 0.12, 1.3);
  }

  private completeLevel(): void {
    if (this.state !== 'playing') return;
    this.state = 'complete';
    this.player.frozen = true;
    this.audio.play('solve');
    let missions: MissionOutcome | undefined;
    let reward: LevelReward | undefined;
    const first = !this.preview && !this.save.data.completedLevels.includes(this.levelDef.number);
    const next = this.preview ? undefined : nextBuiltLevel(CAMPAIGN_LEVELS, this.levelDef.number);
    if (!this.preview) {
      const d = this.save.data;
      if (!d.completedLevels.includes(this.levelDef.number)) d.completedLevels.push(this.levelDef.number);
      d.completedLevels.sort((a, b) => a - b);
      d.storyFlags[`done:${this.levelDef.id}`] = true;
      if (this.levelDef.id === 'proto-forest-gate') d.storyFlags['proto-forest-gate-solved'] = true;
      d.checkpoint = null;
      delete d.levelState[this.levelDef.id];
      missions = finishRun(this.levelDef, d, { time: this.levelTime, falls: this.falls, whole: this.wholeRun });
      const run = missions.newBest ? this.recorder.finish(this.levelTime) : null;
      if (run) void this.save.storeRun(this.levelDef.id, run);
      reward = payLevel(d, this.levelDef.number, first, missions.fresh.length);
      setBladeLight(lightFor(d.timeShards)?.color ?? null);
      this.checkAchievements();
    }
    this.touch?.setVisible(false);
    this.ui.showInteract(null);
    this.ui.hideLore(false); // a pickup card just before the goal would sit behind the results
    this.echo.end();
    const c = this.collectibleCounts();
    const ch = chapterForLevel(this.levelDef.number);
    this.ui.showLevelComplete(
      this.levelDef.name,
      this.levelTime,
      this.time.shiftsThisLevel,
      {
        echoUses: this.echo.usesThisLevel, ...c, switches: this.roster.switchesUsed, preview: this.preview,
        number: this.levelDef.number, chapter: ch?.name,
        outro: [this.combat.guardian?.def.lore.text, this.levelDef.outro].filter(Boolean).join(' '), chapterEnding: this.preview ? undefined : endingFor(this.levelDef, CAMPAIGN_LEVELS),
        nextLabel: next ? `Next · Level ${next.number}: ${next.name}` : undefined,
        onNext: next ? () => void this.journey(next).then(() => this.goToLevel(next.number, 'play')) : undefined,
        missions, reward,
        onAgain: this.preview ? undefined : () => this.goToLevel(this.levelDef.number, 'play'),
      },
      () => {
        // a level finished for the first time always shows where the road leads
        if (!first) this.toMenu();
        else void this.journey(next).then(() => { this.toMenu(); this.ui.journey.close(); });
      },
    );
    if (!this.preview) this.ui.journey.preload();
  }

  /** The world map: the hero walks from this level to the next one. It stays up while that loads. */
  private journey(next: LevelDef | undefined): Promise<void> {
    return this.ui.playJourney({
      from: this.levelDef.number, to: next?.number ?? null, toName: next?.name,
      character: this.roster.active, completed: this.save.data.completedLevels,
      calm: this.save.data.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
      onPhase: (p) => {
        if (p === 'stamp') this.audio.play('checkpoint');
        else if (p === 'unfold') this.audio.play('awaken');
        else if (p === 'arrive') this.audio.play('solve');
      },
    });
  }

  /** C / people button: character select (spec §8). Switching only at a reached waystone. */
  private openCharacterSelect(): void {
    const p = this.player.position;
    const atWaystone = this.level.activeCheckpointNear(p.x, p.y) !== null;
    this.state = 'paused';
    const savedUnlocked = new Set(this.save.data.unlockedCharacters);
    this.ui.showCharacterSelect(
      {
        unlocked: this.roster.available,
        lent: this.preview ? this.roster.available.filter((c) => c !== 'aaron' && !savedUnlocked.has(c)) : [],
        active: this.roster.active,
        atCheckpoint: atWaystone,
        switchesLeft: this.roster.switchesLeft,
        maxSwitches: SWITCH_RULES.maxSwitchesPerLevel,
        recruited: this.save.data.recruited,
        ...(this.combat.enabled ? { combat: { reached: this.combat.reached, upgrades: this.combat.upgrades } } : {}),
      },
      (id) => {
        const res = this.roster.switchTo(id, atWaystone);
        if (!res.ok) {
          this.audio.play('deny');
          return res.reason;
        }
        this.applyCharacter(id, res.free);
        return null;
      },
      () => {
        this.state = 'playing';
        this.lastTime = performance.now();
      },
    );
  }

  /** Swap the active character. Puzzle progress, era and position are untouched (spec §8 rule 4). */
  private applyCharacter(id: CharacterId, free: boolean): void {
    const prev = this.player.character;
    if (prev === 'aaron') this.echo.end();
    if (prev === 'kael') this.field.end();
    this.player.setCharacter(id);
    this.ui.setCharacter(id, this.preview);
    this.ui.setSwitches(this.roster.switchesLeft, SWITCH_RULES.maxSwitchesPerLevel);
    this.audio.play('switch');
    const p = this.player.position;
    this.abilityFx.burst(p.x, p.y, CHARACTERS[id].color, 36, 3, 0.12, 0.9);
    const c = CHARACTERS[id];
    this.ui.toast(free && id === 'aaron' ? 'Back to Aaron (free switch)' : `${c.name} · ${c.title}`, 'success');
  }

  // ------------------------------------------------------------------ helpers
  private worldToScreen(v: THREE.Vector3): { x: number; y: number } {
    const p = this.tmpV.copy(v).project(this.cam.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: ((p.x + 1) / 2) * rect.width + rect.left, y: ((1 - p.y) / 2) * rect.height + rect.top };
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const hgt = this.container.clientHeight || window.innerHeight;
    const ratio = this.pixelRatio * this.comfort.fine;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, hgt);
    this.post?.setSize(w, hgt, ratio);
    this.cam.resize(w / hgt);
  }

  /** Watch the frame rate and make the picture cheaper when the device cannot keep up. */
  private trackPerformance(dt: number): void {
    const watching = !this.noAdapt && this.state === 'playing' && performance.now() - this.hiddenAt >= 2000;
    const was = this.comfort.level, coarser = this.comfort.frame(dt, watching);
    if (this.comfort.proven) { this.comfort.proven = false; saveComfort(this.quality, ...this.comfort.richer()); }
    if (coarser) this.resize();
    // a lighter picture is kept for the next level: nothing disappears in the middle of this one
    if (coarser || this.comfort.level !== was) saveComfort(this.quality, this.comfort.level, this.comfort.floor, this.comfort.fine);
  }

  private ease(step: ComfortStep): void {
    if (step === 'effects') { while (this.post?.degrade()); }
    else if (step === 'shadows') this.env.dropShadows();
    else if (step === 'foliage') this.env.thinFoliage();
    else this.pixelRatio = Math.min(this.pixelRatio, step === 'sharpness' ? 1.25 : 1);
  }

  private exposeDebug(): void {
    const handle: DebugHandle = {
      heal: () => this.combat.vitality.heal(),
      goal: () => this.levelDef.triggers.find((g) => g.kind === 'goal')?.x ?? 0,
      fightAt: (id) => encountersForLevel(this.levelDef.id).find((e) => e.id === id)?.trigger.x ?? 0,
      roadLength: () => { const r = Object.values(ROADS).find((o) => o.levelId === this.levelDef.id); return r ? roadLength(r) : 0; },
      scene: () => this.scene,
      camera: () => this.cam.camera,
      state: () => (this.ready ? this.state : 'loading'),
      player: () => ({ x: this.player.position.x, y: this.player.position.y, z: this.player.position.z, lane: this.player.lane, grounded: this.player.move.grounded }),
      move: () => ({ ...this.player.move, jumpHeld: this.input.held('jump') }),
      era: () => this.time.era,
      checkpoint: () => this.checkpoint.id,
      fps: () => Math.round(this.comfort.smoothed),
      quality: () => this.quality,
      programs: () => (this.renderer.info.programs ?? []).map((p) => `${p.name} ${(p as unknown as { cacheKey: string }).cacheKey}`),
      comfort: () => this.comfort.level,
      teleport: (x, y) => this.player.teleport(x, y),
      casting: () => this.player.model.casting,
      echo: () => ({ phase: this.echo.phase, strength: this.echo.strength, uses: this.echo.usesThisLevel }),
      character: () => ({
        active: this.roster.active,
        unlocked: this.roster.available,
        switchesLeft: this.roster.switchesLeft,
        atWaystone: this.level.activeCheckpointNear(this.player.position.x, this.player.position.y) !== null,
        field: this.field.phase,
      }),
      level: () => this.levelDef.id,
      audio: () => this.audio.state(),
      progress: () => {
        const d = this.save.data;
        const lp = levelProgress(this.levelDef, d);
        return {
          level: this.levelDef.number, timeCore: this.hasCore, echoUnlocked: this.echo.unlocked,
          completed: [...d.completedLevels], achievements: [...d.achievements], timeShards: d.timeShards, rubies: d.rubies,
          secrets: lp.secrets, found: lp.found, checkpointLevel: d.checkpoint?.level ?? null,
        };
      },
      past: () => {
        const v = this.pastView;
        return {
          active: this.past !== null, visible: v?.root.visible ?? false, opacity: v?.opacity ?? 0, x: v?.root.position.x ?? 0,
          lead: this.past ? this.past.lead(this.levelTime, this.farthest) : null,
          falls: this.falls, whole: this.wholeRun, time: this.levelTime, record: this.save.data.records[this.levelDef.id] ?? null,
        };
      },
      journey: () => this.ui.journey.phase,
      start: (mode) => this.startGame(mode),
      combat: () => ({
        ...this.combat.snapshot(),
        banner: this.combatHud.bannerText,
        guardianHud: this.combatHud.guardianText,
        views: this.enemyViews.count,
        attackButton: this.touch?.root.classList.contains('combat') ?? false,
      }),
      mech: () => {
        const m = this.level.mech;
        const near = m.nearest(this.player.position.x, this.player.position.y);
        const doors: Record<string, boolean> = {};
        for (const d of this.levelDef.doors ?? []) doors[d.id] = m.isDoorOpen(d.id);
        return {
          doorOpen: m.isDoorOpen('shrine-door'),
          doors,
          used: m.getState().used,
          lit: m.litStones('shrine-seal'),
          lights: m.beams.solvedIds(),
          collected: [...this.collectedIds()],
          near: near?.id ?? null,
          objective: this.objectiveIndex,
        };
      },
    };
    (window as unknown as { __timefold: DebugHandle }).__timefold = handle;
  }
}

export type InitStep = 'save' | 'physics' | 'renderer' | 'world' | 'player' | 'interface';
export const INIT_STEPS: readonly InitStep[] = ['save', 'physics', 'renderer', 'world', 'player', 'interface'];

const STYLE_SESSION_KEY = 'timefold:characterStyle';
/** 'sculpted' on every fresh launch; 'classic' only if chosen earlier in this session. */
export function sessionCharacterStyle(): 'classic' | 'sculpted' {
  try {
    return sessionStorage.getItem(STYLE_SESSION_KEY) === 'classic' ? 'classic' : 'sculpted';
  } catch {
    return 'sculpted';
  }
}
function rememberSessionCharacterStyle(style: 'classic' | 'sculpted'): void {
  try { sessionStorage.setItem(STYLE_SESSION_KEY, style); } catch { /* private mode: launch default only */ }
}
