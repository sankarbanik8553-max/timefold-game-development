import * as THREE from 'three';
import './open.css';
import { AudioSystem } from '../audio/AudioSystem';
import { CharacterModel } from '../characters/CharacterModel';
import { SculptedModel } from '../characters/SculptedModel';
import { WEAPONS } from '../combat/WeaponManager';
import { GRAPHICS_PRESETS, detectDefaultQuality, gpuName, type GraphicsQuality } from '../config/graphics';
import { FIXED_DT } from '../config/physics';
import { Comfort, COMFORT_STEPS, firstComfort, type ComfortStep } from '../core/Comfort';
import { sessionCharacterStyle, type InitStep } from '../core/Game';
import { warmUp } from '../core/warmUp';
import { EchoSightEffect } from '../effects/EchoSightEffect';
import { PostFX } from '../effects/PostFX';
import { TimeShiftEffect } from '../effects/TimeShiftEffect';
import { setLite } from '../effects/glowLight';
import type { EnemyConfig } from '../enemies/EnemyConfig';
import { EnemyViews } from '../enemies/EnemyView';
import { loadSculpt, SCULPT_IDS, type SculptId } from '../enemies/SculptedEnemy';
import { Scenery, useScenery } from '../environments/scenery';
import { THEMES } from '../environments/themes';
import { chapterForLevel } from '../config/levels';
import { AUTOSTART_KEY, CAMPAIGN_LEVELS, campaignLevel, type AutoStart } from '../levels/campaign';
import type { LevelDef } from '../levels/LevelData';
import { newlyEarned } from '../progression/achievements';
import { campaignProgress, continueTarget, nextBuiltLevel } from '../progression/Progression';
import type { Settings } from '../save/SaveData';
import { createDefaultStorage, SaveSystem } from '../save/SaveSystem';
import { UI } from '../ui/UI';
import { Device } from '../ui/device';
import { setDrawAlpha } from '../utils/drawn';
import { makeFoe, type Foe } from './foes';
import { Boom, freeLength } from './Boom';
import { bent, installFoldShader, standsFree, writeFold, writeNear } from './foldShader';
import { OPEN_SLOTS, counts, foundBefore, recordCheckpoint, recordFind, recordFinish, recordGoal } from './campaign';
import { Guide, type Goal } from './guide';
import { GuideView } from './GuideView';
import { HeroFree } from './HeroFree';
import { ARENA, FINDS, GATE, GOALS, SKY_LIGHTS, UNDER_GOAL, clamp, groundAt, smooth, solidAt, useLand, type V3 } from './land';
import type { OpenStory } from './story';
import { OPEN_PLACE_BRIEF } from './openPlace';
import { OpenHud, nameLevelPlaces, placeName } from './OpenHud';
import { OpenInput } from './OpenInput';
import { OpenSim, OPEN_WEAPONS, type OpenEvent } from './OpenSim';
import { OPEN_LEVEL, OpenView } from './OpenView';
import { OpenStore, PLACES, newOpenSave } from './save';

const KINDS = ['shadowling', 'thornCrawler', 'echoWisp', 'crystalStalker'] as const;
/** From the feet to the middle of the body, where the model hangs. */
const MIDDLE = 0.8;

/** The flight in from the end of a level: a look at the end, then the way back to him. */
const LOOK = 2.4, FLIGHT = 4.2;

/**
 * The open land: a game loop of its own around OpenSim. With a story it is a level of the campaign and
 * writes what is won into the game's save; without one it is the open test place (`?level=open`),
 * which reads the player's settings and never writes the game's save.
 */
export class OpenGame {
  onNavigate: ((label: string) => void) | null = null;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(56, 1, 0.1, 600);
  private view!: OpenView;
  private hero!: HeroFree;
  private enemyViews!: EnemyViews;
  private shiftFx!: TimeShiftEffect;
  private echoFx!: EchoSightEffect;
  private post: PostFX | null = null;
  private audio = new AudioSystem();
  private input!: OpenInput;
  private ui!: UI;
  private hud!: OpenHud;
  private store: OpenStore;
  private sim: OpenSim;
  private settings!: Settings;
  private state: 'loading' | 'menu' | 'playing' | 'paused' | 'complete' = 'loading';
  /** The level as the campaign knows it: its finds, hidden places and number. */
  private def: LevelDef | null;
  private game = new SaveSystem(createDefaultStorage());
  private run = { time: 0, falls: 0, whole: false, shifts: 0, echoes: 0 };
  private endIn = 0;
  private quality: GraphicsQuality = 'medium';
  private comfort = new Comfort();
  private pixelRatio = 1;
  private readonly params = new URLSearchParams(location.search);
  private readonly noAdapt = this.params.has('noadapt');
  private last = 0;
  private acc = 0;
  private elapsed = 0;
  private hiddenAt = 0;
  // the camera: where it looks (yaw 0 = north), and the smoothed point it turns around
  private yaw = 0;
  private pitch = -0.12;
  private far = 5.4;
  private boom = new Boom();
  private focus = new THREE.Vector3();
  private look = new THREE.Vector3(0, 0, -1);
  private eye = new THREE.Vector3();
  private before = new THREE.Vector3();
  private at = new THREE.Vector3();
  private shake = 0;
  private wide = 0;
  private turned = 9;
  /** Photo mode of the browser test: the rules go on, nothing is drawn. */
  private dry = false;
  private foeWas = new Map<Foe, THREE.Vector3>();
  private freed = new WeakSet<THREE.Object3D>();
  private arc: THREE.Mesh;
  private arcMat = new THREE.MeshBasicMaterial({ color: 0x7ee8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private sparks: { p: THREE.Points; t: number }[] = [];
  private told = new Set<string>();
  private guide: Guide;
  private guideView!: GuideView;
  private flight: { t: number; high: number[]; back: number } | null = null;
  private introEl = document.createElement('div');
  private v = new THREE.Vector3();
  private readonly portrait = window.matchMedia('(orientation: portrait)');
  private device = new Device(() => { if (this.ui) this.ui.touch = this.device.touch; });

  constructor(private container: HTMLElement, private story: OpenStory | null = null) {
    if (story) { useLand(story.plan); nameLevelPlaces(story.places); }
    this.def = story ? campaignLevel(story.level.number) ?? null : null;
    this.sim = story?.sim() ?? new OpenSim();
    this.guide = new Guide(story?.brief ?? OPEN_PLACE_BRIEF, () => this.goal());
    this.store = new OpenStore(createDefaultStorage(), story?.slot, story?.flags);
    this.arc = new THREE.Mesh(new THREE.RingGeometry(0.62, 1, 32, 1, -1.25, 2.5).rotateX(-Math.PI / 2), this.arcMat);
    this.arc.visible = false;
    this.scene.add(this.arc);
  }

  async init(onStep: (step: InitStep, label: string) => void = () => {}): Promise<void> {
    onStep('save', 'Loading the open place…');
    this.settings = { ...(await this.game.load()).settings };
    this.settings.characterStyle = sessionCharacterStyle();
    this.sim.load(await this.store.load());

    onStep('physics', 'Waking the Time Core…');
    onStep('renderer', 'Preparing the renderer…');
    installFoldShader();
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    const q = this.params.get('quality'), s = this.settings;
    const forced = q === 'low' || q === 'medium' || q === 'high' ? q : null;
    this.quality = forced ?? (s.graphics === 'auto' ? detectDefaultQuality(isTouch, Math.min(screen.width, screen.height), navigator.hardwareConcurrency ?? 4, isTouch ? gpuName() : '') : s.graphics);
    const preset = GRAPHICS_PRESETS[this.quality];
    setLite(this.quality === 'low');
    const pinned = this.params.get('comfort');
    this.comfort = new Comfort(this.noAdapt && pinned !== null ? Number(pinned) || 0 : firstComfort(this.quality, isTouch));
    this.renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV || this.params.has('shaders');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.className = 'game-canvas';
    this.container.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

    onStep('world', 'Unfolding the land…');
    useScenery(await Scenery.load(THEMES[(this.story?.level ?? OPEN_LEVEL).environment].scenes, { base: import.meta.env.BASE_URL, anisotropy: this.quality === 'low' ? 2 : 8 }));
    this.view = new OpenView(this.scene, this.renderer, preset, this.story);
    this.guideView = new GuideView(this.view.land.aetheria, this.scene, this.guide);

    onStep('player', 'Finding Aaron…');
    CharacterModel.setStyle(s.characterStyle);
    this.hero = new HeroFree(this.scene);
    this.hero.model.setCoreVisible(true);
    this.hero.model.setArmed(this.sim.armed);
    this.enemyViews = new EnemyViews(this.scene);

    onStep('interface', 'Preparing controls and interface…');
    this.input = new OpenInput(canvas);
    this.shiftFx = new TimeShiftEffect(this.container);
    this.echoFx = new EchoSightEffect(this.container);
    this.container.classList.add('open-place');
    this.hud = new OpenHud(this.container, this.input, {
      onPause: () => this.setPaused(true),
      onTravel: (id) => this.travel(id),
      onSheet: (open) => { this.input.enabled = !open; this.input.clear(); if (open) { this.input.freeMouse(); this.hud.fill(this.sim, this.device.touch); } else this.last = performance.now(); },
      onSound: () => { this.audio.unlock(); this.audio.play('ui'); },
    });
    this.ui = new UI(this.container, s, {
      onNewGame: () => void this.newGame(),
      onContinue: () => this.goOn(),
      onChapters: () => this.openChapters(),
      onSettingsChange: (n) => this.applySettings(n),
      onUiSound: () => { this.audio.unlock(); this.audio.play('ui'); },
    }, {
      onResume: () => this.setPaused(false),
      onRestartCheckpoint: () => { this.setPaused(false); this.travel(this.sim.save.checkpoint); },
      onMainMenu: () => { this.setPaused(false); this.toMenu(); },
    });
    this.introEl.className = 'o-intro';
    this.introEl.addEventListener('pointerdown', () => this.land());
    window.addEventListener('keydown', (e) => { if (this.flight && !e.repeat) this.land(); });
    this.container.appendChild(this.introEl);
    this.dressMenus();
    this.applySettings(s);
    this.audio.prepareBattle();

    const unlock = () => { this.audio.unlock(); this.audio.startAmbience(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.portrait.addEventListener('change', (e) => { if (e.matches) this.setPaused(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.hiddenAt = performance.now(); this.setPaused(true); }
      this.audio.setSuspended(document.hidden);
    });
    if (preset.postFX) {
      try { this.post = new PostFX(this.renderer, this.scene, this.camera, preset, this.view.env.noAO); }
      catch (err) { console.warn('Post-processing unavailable', err); }
    }
    COMFORT_STEPS.slice(0, this.comfort.level).forEach((x) => this.ease(x));
    this.resize();
    this.arrive();
    this.expose();
  }

  async assetsReady(): Promise<void> {
    await Promise.all([
      ...(this.settings.characterStyle === 'sculpted' ? (['aaron', ...(this.story?.cast ?? [])] as const).map((c) => SculptedModel.prepare(c, this.renderer).catch(() => undefined)) : []),
      ...KINDS.filter((id) => (SCULPT_IDS as readonly string[]).includes(id)).map((id) => loadSculpt(id as SculptId).catch(() => undefined)),
    ]);
    const need = new Map<EnemyConfig, number>();
    for (const k of KINDS) need.set(makeFoe(k, 0, 0, 0, 'stray').enemy.cfg, 1);
    const bodies = this.enemyViews.prepare(need);
    this.scene.add(...bodies);
    await new Promise((r) => setTimeout(r));
    // both worlds are drawn once, small, behind the loading screen: flying through the gate must not stutter
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(96, 40, false);
    this.post?.setSize(96, 40, 1);
    const here = this.sim.world;
    for (const w of ['underfold', 'aetheria'] as const) {
      this.view.setWorld(w);
      warmUp(this.scene, () => (this.post ? this.post.render(0, true) : this.renderer.render(this.scene, this.camera)));
    }
    this.view.setWorld(here);
    this.scene.remove(...bodies);
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.resize();
    this.state = 'menu';
  }

  start(): void {
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
    this.autoStart();
  }

  handleBack(): boolean {
    if (this.hud.open) { this.hud.toggle(null); return true; }
    if (this.ui.closeTopPanel()) return true;
    if (this.state === 'playing') this.setPaused(true);
    else if (this.state === 'paused') this.setPaused(false);
    else return false;
    return true;
  }

  // ---------------------------------------------------------------- menus
  // ---------------------------------------------------------------- the campaign
  /** `play` starts the level from its beginning, `resume` goes on from the last stone. */
  private begin(mode: AutoStart['mode']): void {
    const fresh = mode !== 'resume' || this.sim.save.done;
    if (fresh) {
      this.sim.load({ ...newOpenSave(), checkpoint: PLACES[0].id, got: this.def ? foundBefore(this.def, this.game.data) : [] });
      this.told.clear();
      this.save();
    }
    this.run = { time: 0, falls: this.sim.falls, whole: fresh, shifts: 0, echoes: 0 };
    this.endIn = 0;
    this.play();
    if (fresh) this.flyIn();
  }
  private async newGame(): Promise<void> {
    if (this.def) {
      await this.game.resetProgress();
      const store = createDefaultStorage();
      for (const s of OPEN_SLOTS) await store.remove(s).catch(() => undefined);
      if (this.def.number !== 1) { this.goToLevel(1, 'play'); return; }
    }
    this.begin('new');
  }
  private goOn(): void {
    if (!this.def) { this.play(); return; }
    const t = continueTarget(CAMPAIGN_LEVELS, this.game.data);
    if (!t) return;
    const mode = t.resume ? 'resume' : 'play';
    if (t.level === this.def.number) this.begin(mode); else this.goToLevel(t.level, mode);
  }
  private openChapters(): void {
    this.ui.showChapters(campaignProgress(CAMPAIGN_LEVELS, this.game.data), (n) => { if (n === this.def?.number) this.begin('play'); else this.goToLevel(n, 'play'); });
  }
  private goToLevel(level: AutoStart['level'], mode?: AutoStart['mode']): void {
    const u = new URL(location.href);
    u.searchParams.set('level', String(level));
    try { if (mode) sessionStorage.setItem(AUTOSTART_KEY, JSON.stringify({ level, mode } satisfies AutoStart)); } catch { /* private mode: the menu shows */ }
    this.onNavigate?.(level === 'trials' ? 'Opening the Waystone Trials…' : `Opening Level ${level}…`);
    location.href = u.toString();
  }
  /** A level picked on another page starts straight away. */
  private autoStart(): void {
    if (!this.def) return;
    let req: AutoStart | null = null;
    try { req = JSON.parse(sessionStorage.getItem(AUTOSTART_KEY) ?? 'null') as AutoStart | null; sessionStorage.removeItem(AUTOSTART_KEY); } catch { req = null; }
    if (req?.level !== this.def.number) return;
    if (req.mode === 'new') void this.newGame(); else this.begin(req.mode);
  }
  /** Something was won: into the game's save, with any badge it brings. */
  private won(): void {
    if (!this.def) return;
    for (const b of newlyEarned(this.game.data, CAMPAIGN_LEVELS)) { this.game.data.achievements.push(b.id); this.ui.toast(`Achievement · ${b.name}`, 'success'); }
    void this.game.save();
  }

  private finish(): void {
    const { def, story, game, run, guide } = this;
    if (!def || !story || this.state !== 'playing') return;
    const first = !game.data.completedLevels.includes(def.number), next = nextBuiltLevel(CAMPAIGN_LEVELS, def.number);
    const missions = recordFinish(def, game.data, { time: run.time, falls: this.sim.falls - run.falls, whole: run.whole });
    this.won();
    this.state = 'complete';
    this.input.enabled = false;
    this.input.clear();
    this.input.freeMouse();
    this.hud.show(false);
    const go = () => this.ui.playJourney({
      from: def.number, to: next?.number ?? null, toName: next?.name, character: 'aaron', completed: game.data.completedLevels,
      calm: this.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches,
      onPhase: (p) => { if (p === 'stamp') this.audio.play('checkpoint'); else if (p === 'unfold') this.audio.play('awaken'); else if (p === 'arrive') this.audio.play('solve'); },
    });
    this.ui.showLevelComplete(def.name, run.time, run.shifts, {
      echoUses: run.echoes, ...counts(def, game.data), number: def.number, chapter: chapterForLevel(def.number)?.name, outro: def.outro, chapterEnding: def.chapterEnding, missions,
      lights: [guide.taken.size, guide.sparks.length],
      nextLabel: next ? `Next · Level ${next.number}: ${next.name}` : undefined,
      onNext: next ? () => void go().then(() => this.goToLevel(next.number, 'play')) : undefined,
      onAgain: () => { this.ui.hideLevelComplete(); this.state = 'menu'; this.begin('play'); },
    }, () => { if (!first) this.toMenu(); else void go().then(() => { this.toMenu(); this.ui.journey.close(); }); });
    this.ui.journey.preload();
  }

  private dressMenus(): void {
    if (this.def) {
      this.ui.chapterLabel = `Ch.${this.def.chapter}`;
      this.ui.configureMenu({ preview: false, altLabel: 'Waystone Trials · character preview', onAlt: () => this.goToLevel('trials') });
      this.controls();
      this.ui.showMenu(true, this.canContinue);
      return;
    }
    const root = this.ui.root;
    this.ui.configureMenu({ preview: false, altLabel: '← Back to the game', onAlt: () => { this.onNavigate?.('Loading TIMEFOLD…'); location.search = ''; } });
    root.querySelector('[data-m="chapters"]')!.classList.add('hidden');
    if (this.params.has('only')) root.querySelector('[data-m="alt"]')?.classList.add('hidden');
    root.querySelector('[data-m="new"]')!.textContent = 'Start the Open Place';
    root.querySelector('.menu-foot')!.textContent = 'Open test place. Your game and its save are not touched.';
    this.controls();
    this.ui.showMenu(true, this.canContinue);
  }
  private controls(): void {
    this.ui.root.querySelector('.controls-ref')!.innerHTML = `
      <b>Touch</b> left: move any way · drag anywhere else: look around · buttons on the right<br>
      <b>Keyboard and mouse</b> WASD move · mouse or arrows look · Space jump / up · Shift run · Q dash / boost · C guard / down · click or J strike · F fold · T Time Shift · R Echo Sight · E use · Tab lock on · 1 2 weapons · M map · B equipment<br>
      <b>Controller</b> sticks move and look · A jump · B dash · X strike · Y fold · LB Echo Sight · RB Time Shift · LT guard · RT run · right stick press lock on`;
  }
  private get canContinue(): boolean {
    if (this.def) return continueTarget(CAMPAIGN_LEVELS, this.game.data) !== null;
    const s = this.sim.save; return s.checkpoint !== PLACES[0].id || s.got.length > 0 || s.goals.length > 0;
  }

  private travel(id: string): void {
    this.sim.placeAt(id);
    this.sim.save.checkpoint = id;
    this.save();
    this.arrive();
    this.hud.hush();
    this.hud.say(placeName(id), 2.5);
  }

  private play(): void {
    this.audio.unlock();
    this.audio.startAmbience();
    this.ui.showMenu(false);
    this.hud.show(true);
    this.state = 'playing';
    this.input.clear();
    this.input.enabled = true;
    this.last = performance.now();
    this.acc = 0;
    this.guide.begin(this.sim, this.sim.save.sparks);
    this.arrive();
    if (this.portrait.matches) this.setPaused(true);
  }

  /** First the place it is all about, then the whole way back to where he stands. A tap skips it. */
  private flyIn(): void {
    if (this.state !== 'playing') return;
    const e = this.guide.brief.end, p = this.sim.pos, lv = this.story?.level;
    const high = Array.from({ length: 25 }, (_, i) => { const k = i / 24, x = e.x + (p.x - e.x) * k, z = e.z + (p.z - e.z) * k; let h = 0; for (const o of [-7, 0, 7]) h = Math.max(h, groundAt('aetheria', x, z + o)); return h; });
    // as far back from the end as the air is free
    let back = 6;
    while (back < 15 && ![1, 2.5].some((o) => solidAt('aetheria', e.x, high[0] + 6, e.z + back + o))) back += 0.5;
    this.flight = { t: 0, high, back };
    this.introEl.innerHTML = `<div><i>${lv ? `LEVEL ${lv.number}` : 'OPEN PLACE'}</i><h2>${lv?.name ?? 'The Broken Plaza'}</h2><p>${this.guide.brief.why}</p></div><span>${this.device.touch ? 'Tap to skip' : 'Click or press a key to skip'}</span>`;
    this.introEl.classList.add('on');
    this.hud.show(false);
    this.input.enabled = false;
  }
  /** The flight is over, or was skipped. */
  private land(): void {
    if (!this.flight) return;
    this.flight = null;
    this.introEl.classList.remove('on');
    this.input.clear();
    this.input.enabled = this.state === 'playing';
    this.hud.show(this.state === 'playing');
    this.guide.trail = 7;
    this.arrive();
  }
  private fly(dt: number): void {
    const f = this.flight!, e = this.guide.brief.end, still = this.settings.reduceMotion;
    f.t += dt;
    if (f.t >= LOOK + (still ? 0.6 : FLIGHT)) { this.land(); return; }
    const k = still ? 0 : smooth(0, 1, (f.t - LOOK) / FLIGHT), home = this.camera.position;
    const i = Math.min(23, Math.floor(k * 24)), rise = f.high[i] + (f.high[i + 1] - f.high[i]) * (k * 24 - i);
    const over = this.v.set(e.x + (home.x - e.x) * k, rise + 7 - (15 - f.back) * 0.25 * (1 - k) + Math.sin(k * Math.PI) * 9, e.z + f.back - Math.min(f.t, LOOK) * (still ? 0 : 0.8) + (home.z - e.z - f.back + LOOK * 0.8) * k);
    writeNear(0);
    const near = smooth(0.72, 1, k);
    const eye = over.lerp(home, near).clone(), down = -0.3 * (1 - near) + this.look.y * near;
    this.camera.position.copy(eye);
    this.camera.lookAt(this.v.copy(eye).add(new THREE.Vector3(this.look.x * near, down, this.look.z * near - (1 - near))));
  }

  private toMenu(): void {
    this.state = 'menu';
    this.input.enabled = false;
    this.input.freeMouse();
    this.hud.show(false);
    this.ui.showMenu(true, this.canContinue);
  }

  private setPaused(p: boolean): void {
    if (p) this.land();
    if (p && this.state === 'playing') {
      if (this.hud.open) this.hud.toggle(null);
      this.state = 'paused';
      this.input.enabled = false;
      this.input.clear();
      this.input.freeMouse();
      this.hud.show(false);
      this.ui.showPause(true);
    } else if (!p && this.state === 'paused') {
      this.state = 'playing';
      this.ui.showPause(false);
      this.hud.show(true);
      this.input.takeCommands();
      this.input.enabled = true;
      this.last = performance.now();
    }
  }

  private applySettings(s: Settings): void {
    this.settings = s;
    if (this.def && this.state !== 'loading') { this.game.data.settings = { ...s }; void this.game.save(); }
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    document.body.classList.toggle('reduce-motion', s.reduceMotion);
    CharacterModel.setStyle(s.characterStyle);
    this.device.set(s.showTouchControls);
    this.ui.touch = this.device.touch;
    this.input.sensitivity = s.cameraSensitivity;
  }

  // ---------------------------------------------------------------- the loop
  private frame(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.elapsed += dt;
    this.adapt(dt);
    const sim = this.sim, sheet = this.hud.open !== null, playing = this.state === 'playing' && !sheet && !this.flight;
    this.input.poll(dt);
    for (const c of this.input.takeCommands()) {
      if (this.flight) { this.land(); continue; }
      if (c === 'pause') { if (this.state === 'paused') this.setPaused(false); else if (sheet) this.hud.toggle(null); else if (playing) this.setPaused(true); }
      else if (this.state === 'playing') this.hud.toggle(c);
    }
    if (playing) {
      this.turnCamera(dt);
      this.acc += dt;
      let n = 0;
      while (this.acc >= FIXED_DT && n++ < 6) { this.acc -= FIXED_DT; this.tick(); }
      if (n >= 6) this.acc = 0;
    }
    const alpha = playing ? this.acc / FIXED_DT : 1;
    setDrawAlpha(alpha);
    this.at.set(sim.pos.x, sim.pos.y, sim.pos.z);
    if (this.at.distanceToSquared(this.before) < 1.5) this.at.lerpVectors(this.before, this.at, alpha);
    const live = this.state === 'paused' || sheet ? 0 : dt, calm = this.settings.reduceMotion;
    writeFold(sim.fold, sim.fold ? sim.fold.side(sim.pos) : 'near', this.elapsed);
    this.placeCamera(live, now);
    if (this.flight) this.fly(dt);
    this.hero.update(live, this.elapsed, sim, this.v.copy(this.at).setY(this.at.y + MIDDLE));
    this.hero.model.setHurt(playing ? sim.vitality.invulnerable : 0, this.elapsed);
    this.hero.root.visible = this.far > 1.15; // squeezed against a wall: look past him, not into his coat
    this.drawFoes(alpha, calm);
    this.drawSparks(live);
    if (this.story) this.hero.model.setCoreVisible(!sim.locked('timeShift'));
    const split = Math.hypot(this.at.x - GATE.x, this.at.y - GATE.y) < 14 && (this.eye.z - GATE.z) * (this.at.z - GATE.z) < 0;
    this.view.update(live, this.elapsed, {
      world: sim.world, focus: this.flight ? this.v.set(this.camera.position.x, 0, this.camera.position.z - 8) : this.at, camera: this.camera.position, save: sim.save, split, skyOpen: sim.skyOpen, gateOpen: sim.gateOpen,
      past: sim.era === 'past', sight: sim.sight.strength, aim: playing ? sim.aim : null, fold: sim.fold, calm, sim,
    });
    if (playing) { this.follow(live); this.run.time += live; if (this.endIn > 0 && (this.endIn -= live) <= 0) this.finish(); }
    this.guideView.update(this.elapsed, calm, sim);
    this.drawHud(live, playing);
    this.camera.updateMatrixWorld();
    this.pointTheWay(playing);
    if (this.dry) return;
    if (sim.gateOpen || sim.world === 'underfold') this.view.lookThrough(this.camera, [...this.hero.parts, this.arc, ...sim.foes.flatMap((f) => this.enemyViews.root(f.enemy.uid) ?? [])], true);
    this.audio.setBattle(playing && sim.fighting);
    this.post?.setSun(this.view.env.sunInSky, 0.55);
    if (this.post) this.post.render(this.elapsed, calm); else this.renderer.render(this.scene, this.camera);
  }

  private tick(): void {
    const { sim, input: i } = this, fly = sim.mode === 'fly';
    this.before.set(sim.pos.x, sim.pos.y, sim.pos.z);
    this.foeWas.clear();
    for (const f of sim.foes) this.foeWas.set(f, new THREE.Vector3(f.pos.x, f.pos.y, f.pos.z));
    const events = sim.step(FIXED_DT, {
      x: i.x, y: i.y, look: this.look, eye: this.eye, run: i.isDown('run') || Math.hypot(i.x, i.y) > 0.97 && this.device.touch, jump: i.took('jump'), jumpHeld: i.isDown('jump'), down: fly && i.isDown('guard'),
      dash: i.took('dash') && !fly, boost: i.isDown('dash') || (fly && i.isDown('run')), guard: !fly && i.isDown('guard'), attack: i.took('attack') || i.isDown('attack'), fold: i.took('fold'),
      timeShift: i.took('timeShift'), sight: i.took('sight'), use: i.took('use'), lock: i.took('lock'), weapon: i.takeWeapon(),
    });
    for (const e of events) this.react(e);
  }

  // ---------------------------------------------------------------- the camera
  private turnCamera(dt: number): void {
    const t = this.input.takeLook(dt), sim = this.sim;
    this.yaw -= t.x;
    this.pitch = clamp(this.pitch - t.y, -1.25, 1.05);
    this.turned = Math.abs(t.x) + Math.abs(t.y) > 0.0005 ? 0 : this.turned + dt;
    const ease = (want: number, r: number) => { const d = want - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-r * dt)); };
    if (sim.lock && !sim.lock.away && this.turned > 0.25) {
      bent(sim.lock.pos, this.v);
      ease(Math.atan2(-(this.v.x - sim.pos.x), -(this.v.z - sim.pos.z)), 5);
    } // otherwise it turns only when the player turns it
    this.aimLook();
  }
  private aimLook(): void {
    const c = Math.cos(this.pitch);
    this.look.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c);
  }

  /** Is the picture blocked at this point? While the land is folded, the place seen there counts. */
  private wall(p: V3): boolean {
    const { fold, world, pos } = this.sim, q = { x: 0, y: 0, z: 0 };
    if (fold && !fold.closed) return p.y < groundAt(world, pos.x, pos.z, pos.y + 0.6) + 0.15;
    if (fold) fold.seenAt(p, fold.side(pos), q); else { q.x = p.x; q.y = p.y; q.z = p.z; }
    return solidAt(world, q.x, q.y - 0.22, q.z);
  }

  private placeCamera(dt: number, now: number): void {
    const fly = this.sim.mode === 'fly', k = (r: number) => 1 - Math.exp(-r * dt);
    if (this.state === 'menu') { this.yaw = Math.sin(now / 9000) * 0.35; this.pitch = -0.08; }
    this.aimLook();
    this.focus.x += (this.at.x - this.focus.x) * k(18); this.focus.z += (this.at.z - this.focus.z) * k(18);
    this.focus.y += (this.at.y - this.focus.y) * k(fly ? 14 : 9);
    const speed = Math.hypot(this.sim.vel.x, this.sim.vel.z), want = fly ? 7.4 : this.sim.fighting ? 6.2 : 5.4;
    // over the right shoulder, so that the middle of the picture stays free for aiming
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), side = fly ? 0 : 0.62;
    const ox = this.focus.x, oy = this.focus.y + (fly ? 1.1 : 1.62), oz = this.focus.z;
    const spot = (d: number, out: THREE.Vector3) => out.set(ox + (rx * side * Math.min(1, d / 2)) - this.look.x * d, oy - this.look.y * d, oz + (rz * side * Math.min(1, d / 2)) - this.look.z * d);
    const target = freeLength(want, (d, off) => { spot(d, this.v); this.v.x += rx * off; this.v.z += rz * off; return this.wall(this.v); });
    this.far = this.boom.update(dt, target);
    spot(this.far, this.eye);
    this.camera.position.copy(this.eye);
    const low = this.eye.y - groundAt(this.sim.world, this.eye.x, this.eye.z, this.eye.y);
    writeNear(this.sim.fold ? 0 : clamp(low * 1.2, 0, 1.8));
    if (this.shake > 0) {
      // a short nod, not a rattle
      this.camera.position.y += Math.sin(now * 0.055) * this.shake * 0.45;
      this.shake = Math.max(0, this.shake - dt * 0.5);
    }
    this.camera.lookAt(this.v.copy(this.camera.position).add(this.look));
    const w = this.settings.reduceMotion ? 0 : fly ? clamp((speed - 10) / 8, 0, 1) * 9 : clamp((speed - 7.5) / 9, 0, 1) * 5;
    if (Math.abs(w - this.wide) > 0.02) { this.wide += (w - this.wide) * k(2.5); this.lens(); }
  }

  // ---------------------------------------------------------------- what is drawn
  private drawFoes(alpha: number, calm: boolean): void {
    const foes = this.sim.foes;
    this.enemyViews.sync(foes.map((f) => f.enemy), this.elapsed, calm, this.sim.sight.strength);
    for (const f of foes) {
      const view = this.enemyViews.view(f.enemy.uid);
      if (!view) continue;
      if (!this.freed.has(view.root) || this.elapsed % 2 < 0.05) { standsFree(view.root); this.freed.add(view.root); } // again now and then: models load late
      const was = this.foeWas.get(f), now = this.v.set(f.pos.x, f.pos.y, f.pos.z);
      if (was && was.distanceToSquared(now) < 1) now.lerpVectors(was, now, alpha);
      bent(now, now);
      view.stand(now, Math.atan2(-f.az, f.ax), Math.atan2(this.camera.position.x - now.x, this.camera.position.z - now.z));
      if (f.away && this.sim.fold && this.sim.fold.k > 0.75) view.root.visible = false;
    }
    if (this.arc.visible) {
      this.arcMat.opacity -= 0.09;
      if (this.arcMat.opacity <= 0) this.arc.visible = false;
    }
  }

  private spark(at: V3, color: number, n = 14): void {
    let s = this.sparks.find((o) => o.t <= 0);
    if (!s) {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
      const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      p.frustumCulled = false;
      const dir = Array.from({ length: 24 }, () => new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 3));
      p.userData.dir = dir;
      this.scene.add(p);
      this.sparks.push(s = { p, t: 0 });
    }
    s.t = 0.45;
    s.p.visible = true;
    bent(at, s.p.position);
    s.p.geometry.setDrawRange(0, n);
    (s.p.material as THREE.PointsMaterial).color.setHex(color);
  }
  private drawSparks(dt: number): void {
    for (const s of this.sparks) {
      if (s.t <= 0) continue;
      s.t -= dt;
      const a = s.p.geometry.getAttribute('position') as THREE.BufferAttribute, dir = s.p.userData.dir as THREE.Vector3[], age = 0.45 - s.t;
      dir.forEach((d, i) => a.setXYZ(i, d.x * age, d.y * age - age * age * 4, d.z * age));
      a.needsUpdate = true;
      (s.p.material as THREE.PointsMaterial).opacity = Math.max(0, s.t / 0.45);
      s.p.visible = s.t > 0;
    }
  }

  private drawHud(dt: number, playing: boolean): void {
    const { sim } = this;
    this.ui.update(dt);
    if (this.state === 'menu') return;
    this.hud.update(playing || this.hud.open ? Math.max(dt, 0.016) : 0, sim, { yaw: this.yaw, touch: this.device.touch, goal: this.guide.goal, guide: this.guide, story: this.story !== null });
    this.echoFx.setStrength(sim.sight.strength);
    this.post?.setEcho(sim.sight.strength);
    this.post?.setEraBlend(sim.world === 'underfold' ? 0.5 : this.view.eraBlend);
    if (playing) this.teach();
  }

  /** Steps done and lights picked up. */
  private follow(dt: number): void {
    const { guide, sim, audio } = this;
    for (const e of guide.update(dt, sim)) {
      if (e.type === 'step') { if (!sim.save.done) { this.hud.say(`✓ ${e.name}`, 2.8, 'good', 1); audio.play('checkpoint'); } }
      else {
        audio.chime(e.row);
        this.spark(e.at, 0xffcf7a, 8);
        sim.energy = Math.min(100, sim.energy + 6);
        sim.vitality.hp = Math.min(sim.vitality.max, sim.vitality.hp + 3);
        sim.save.sparks = [...guide.taken];
      }
    }
  }

  /** The gem over the next task, or the arrow at the edge of the picture that turns towards it. */
  private pointTheWay(playing: boolean): void {
    const { goal: g, far } = this.guide, w = this.container.clientWidth, h = this.container.clientHeight;
    if (!playing || !g.at || far === null || far < 3.2 || this.sim.lock) { this.hud.way(null); return; }
    const p = bent(g.at, this.v); p.y += 2.1;
    p.applyMatrix4(this.camera.matrixWorldInverse);
    const back = p.z > -0.2, sx = p.x, sy = back ? Math.min(0, p.y) : p.y;
    p.applyMatrix4(this.camera.projectionMatrix);
    const rx = w * 0.33, ry = h * 0.3, x = p.x * w / 2, y = -p.y * h / 2;
    if (!back && Math.hypot(x / rx, y / ry) < 1) { this.hud.way({ x: w / 2 + x, y: h / 2 + y, off: false, turn: 0, far }); return; }
    const a = back ? Math.atan2(-sy, sx || 0.01) : Math.atan2(y, x);
    // at the sides it stays above the stick and the buttons
    const c = Math.cos(a), dy = Math.abs(c) > 0.45 ? Math.min(Math.sin(a) * ry, -h * 0.07) : Math.sin(a) * ry;
    this.hud.way({ x: w / 2 + c * rx, y: h / 2 + dy, off: true, turn: a, far });
  }

  private goal(): Goal {
    if (this.story) return this.story.goal(this.sim);
    const { sim } = this, s = sim.save, p = sim.pos;
    const near = <T extends V3>(list: readonly T[]) => [...list].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
    if (sim.world === 'underfold') return s.done ? { text: 'You reached the last light', at: null } : { text: 'Fly to the last light', at: UNDER_GOAL };
    const goals = GOALS.filter((g) => !s.goals.includes(g.id));
    if (goals.length) {
      const g = near(goals);
      if (g.id === 'ring' && sim.wave >= 0) return { text: `Hold the ring: ${sim.foes.filter((f) => f.group === 'ring' && f.enemy.alive).length} left`, at: null };
      return { text: `${g.name} (${s.goals.length}/${GOALS.length} lit)`, at: g };
    }
    const lights = SKY_LIGHTS.filter((l) => !s.lights.includes(l.id));
    if (lights.length) return sim.mode === 'fly' || p.y > 20 ? { text: `Touch the lights of the sky (${s.lights.length}/3)`, at: near(lights) } : { text: 'Step into the light on the plaza', at: { x: 0, y: 0, z: 0 } };
    return { text: 'Fly through the sky gate', at: GATE };
  }

  /** Each thing is explained once, when it is first needed. */
  private teach(): void {
    const { sim, told } = this, t = this.device.touch;
    const say = (id: string, touch: string, keys = touch, secs = 6) => { if (told.has(id)) return; told.add(id); this.hud.say(t ? touch : keys, secs); };
    if (this.story) { this.story.teach(sim, say); return; }
    say('look', 'Move with the left thumb. Drag on the right to look any way.', 'WASD to move. Click once, then move the mouse to look any way.', 6);
    if (sim.aim && this.elapsed > 0 && told.has('look') && Math.hypot(sim.pos.x, sim.pos.z - 44) > 4) say('fold', 'See the ring of light far off? Press Fold: that place comes to you.', 'See the ring of light far off? Press F: that place comes to you.', 7);
    if (sim.fold?.closed && !sim.fold.quick) say('step', 'The two places touch. Step over the shining line.', undefined, 5);
    if (sim.foes.some((f) => f.enemy.alive && Math.hypot(f.pos.x - sim.pos.x, f.pos.z - sim.pos.z) < 11) && sim.world === 'aetheria') say('fight', 'Lock on, then Fold: you come out behind the enemy.', 'Tab locks on. Then F: you come out behind the enemy.', 7);
    if (Math.hypot(sim.pos.x - ARENA.x, sim.pos.z - ARENA.z) > 20 && sim.target()?.kind === 'garden' && sim.era === 'present') say('past', 'This light sleeps now. Try Time Shift.', 'This light sleeps now. Try Time Shift (T).', 6);
    if (sim.mode === 'fly') say('fly', 'You fly where you look. Up, Down and Boost are on the right.', 'You fly where you look. Space up, C down, Q boost.', 7);
  }

  // ---------------------------------------------------------------- sound, light and words
  private react(e: OpenEvent): void {
    const { audio, sim, hud } = this, calm = this.settings.reduceMotion;
    const mid = (f: Foe): V3 => ({ x: f.pos.x, y: f.pos.y + f.enemy.hover + f.enemy.cfg.height * 0.6, z: f.pos.z });
    switch (e.type) {
      case 'jump': audio.play('jump'); break;
      case 'land': audio.play('land'); break;
      case 'dash': audio.play('skillPulse'); break;
      case 'takeOff': audio.play('wispReturn'); break;
      case 'swing': {
        this.hero.model.swing();
        audio.play('swing');
        const r = OPEN_WEAPONS[sim.weapon].basic.range, thin = sim.weapon === 'spear';
        this.arc.visible = true;
        this.arcMat.opacity = 0.85;
        this.arcMat.color.set(thin ? 0xffd98a : WEAPONS.aaron.color);
        this.arc.position.set(sim.pos.x, sim.pos.y + 0.95, sim.pos.z);
        this.arc.rotation.set(0, Math.atan2(-sim.fz, sim.fx), thin ? 0 : 0.16);
        this.arc.scale.set(r, 1, thin ? r * 0.16 : r);
        break;
      }
      case 'enemy':
        if (e.event.type === 'telegraph') audio.play('enemyTelegraph');
        else if (e.event.type === 'attack') audio.play('enemyLunge');
        break;
      case 'hit': audio.play(e.shell ? 'guardStop' : 'enemyHit'); this.spark(mid(e.foe), e.shell ? 0xffffff : 0x9ff4ff); if (e.shell) hud.say('Its shell is up: get behind it, or wait', 2.5, 'warn'); break;
      case 'beaten': audio.play('enemyDefeat'); this.spark(mid(e.foe), 0xffcf7a, 24); break;
      case 'perfect': audio.play('guardStop'); hud.say('Perfect guard', 1.4, 'good'); this.spark({ x: sim.pos.x + sim.fx, y: sim.pos.y + 1.1, z: sim.pos.z + sim.fz }, 0xffffff, 24); break;
      case 'blocked': audio.play('guardStop'); this.shake = calm ? 0 : 0.05; break;
      case 'hurt': audio.play('playerHurt'); hud.flashHurt(); this.shake = calm ? 0 : 0.14; break;
      case 'respawn': audio.play('dormant'); this.arrive(false); break;
      case 'era': { const past = sim.era === 'past', p = this.onScreen(); this.run.shifts++; audio.play(past ? 'shiftPast' : 'shiftPresent'); audio.setEra(past); this.shiftFx.play(p.x, p.y, past); break; }
      case 'sightOn': { this.run.echoes++; audio.play('echoOn'); const p = this.onScreen(); this.echoFx.open(p.x, p.y); break; }
      case 'sightOff': audio.play('echoOff'); break;
      case 'deny': audio.play('deny'); if (e.text) hud.say(e.text, 2.6, 'warn'); break;
      case 'fold': audio.play(e.quick ? 'phantomSplit' : 'door'); this.shake = calm || e.quick ? 0 : 0.07; break;
      case 'foldClosed': audio.play('stone'); break;
      case 'unfold': audio.play('door'); break;
      case 'foldedAway': hud.say(`${e.count} ${e.count === 1 ? 'enemy' : 'enemies'} folded away`, 2.5, 'good'); break;
      case 'seam': {
        // the picture stays where it is: only the numbers move on
        const dx = sim.pos.x - this.before.x, dy = sim.pos.y - this.before.y, dz = sim.pos.z - this.before.z;
        this.focus.x += dx; this.focus.y += dy; this.focus.z += dz;
        this.before.set(sim.pos.x, sim.pos.y, sim.pos.z);
        this.hero.jump();
        audio.play('fieldOn');
        break;
      }
      case 'lit': audio.play('solve'); break;
      case 'goal': if (this.story) { audio.play(e.id === 'overlook' ? 'solve' : 'awaken'); this.tell(e.id); recordGoal(this.game.data, e.id); this.won(); this.save(); break; }
        audio.play('solve'); hud.say(`${GOALS.find((g) => g.id === e.id)!.name}: lit`, 3, 'good', 1); this.save(); break;
      case 'skyOpen': audio.play('awaken'); hud.say('All three shine. The plaza folds gravity away: step into its light and fly.', 8, 'good', 2); break;
      case 'light': audio.play('collect'); hud.say(`Light of the sky ${sim.save.lights.length} of 3`, 2.5, 'good', 1); this.save(); break;
      case 'gateOpen': audio.play('awaken'); hud.say('The sky tears open. Fly through the gate.', 6, 'good', 2); break;
      case 'crossed': {
        audio.play('fieldOn');
        audio.setEra(e.world === 'underfold');
        this.shiftFx.setEra(false);
        const p = this.onScreen();
        this.shiftFx.play(p.x, p.y, false);
        this.under();
        hud.say(e.world === 'underfold' ? 'The Underfold: futures that never happened' : 'Aetheria', 4, 'info', 2);
        this.save();
        break;
      }
      case 'found': { audio.play('collect'); const f = FINDS.find((o) => o.id === e.id)!; this.spark(f, f.hidden ? 0xffcf7a : 0x9ff4ff, 24); if (this.story) { this.tell(e.id); if (this.def) recordFind(this.def, this.story, this.game.data, e.id); this.won(); this.save(); break; } hud.say(`Time shard ${sim.save.got.length} of ${FINDS.length}`, 1.8, 'good'); this.save(); break; }
      case 'wave': audio.play('enemyTelegraph'); hud.say(e.n === 1 ? 'They come from all sides!' : 'Once more!', 2.6, 'warn', 1); break;
      case 'checkpoint': audio.play('checkpoint'); if (this.def && !sim.save.done) { recordCheckpoint(this.def, this.game.data, e.id); void this.game.save(); } this.save(); break;
      case 'done': audio.play('solve'); this.save(); if (this.story) { this.endIn = 2.2; break; } hud.say('You reached the last light. Open the map to try any place again.', 10, 'good', 3); break;
    }
  }

  /** A story moment: its name, then what it means. */
  private tell(id: string): void { const l = this.story?.said(id); if (l) this.hud.say(`${l.title}. ${l.text}`, clamp(l.text.length / 16, 6, 14), 'good', 3); }

  private save(): void { void this.store.write(this.sim.save); }
  private under(): void { this.container.classList.toggle('open-under', this.sim.world === 'underfold'); }

  /** The player is somewhere new at once: no camera flight, no trail across the land. */
  private arrive(turn = true): void {
    const { pos } = this.sim;
    this.before.set(pos.x, pos.y, pos.z);
    this.at.copy(this.before);
    this.focus.copy(this.before);
    if (turn) { this.yaw = Math.atan2(-this.sim.fx, -this.sim.fz); this.pitch = -0.1; }
    this.far = 5.4;
    this.boom.set(5.4);
    this.foeWas.clear();
    this.hero.forget();
    this.audio.setEra(this.sim.world === 'underfold');
    this.shiftFx?.setEra(false);
    this.under();
  }

  private onScreen(): { x: number; y: number } {
    const v = this.at.clone().setY(this.at.y + 1).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.container.clientWidth, y: ((1 - v.y) / 2) * this.container.clientHeight };
  }

  private lens(): void { const a = this.camera.aspect; this.camera.fov = (a < 1 ? 74 : a < 1.5 ? 62 : 54) + this.wide; this.camera.updateProjectionMatrix(); }
  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.post?.setSize(w, h, this.pixelRatio);
    this.camera.aspect = w / h;
    this.lens();
  }

  /** Same easing as in the levels when the frame rate drops; not remembered, so the game's own setting stays as it is. */
  private adapt(dt: number): void {
    const step = this.comfort.frame(dt, !this.noAdapt && this.state === 'playing' && performance.now() - this.hiddenAt > 2000);
    if (!step) return;
    this.ease(step);
    this.resize();
  }
  private ease(step: ComfortStep): void {
    if (step === 'effects') { while (this.post?.degrade()); }
    else if (step === 'shadows') this.view.env.dropShadows();
    else if (step === 'foliage') this.view.dropGrass();
    else { this.pixelRatio = Math.min(this.pixelRatio, step === 'sharpness' ? 1.25 : 1); this.renderer.setPixelRatio(this.pixelRatio); }
  }

  /** For the browser test: reads, and a few ways to stand somewhere for a picture. */
  private expose(): void {
    const { sim } = this;
    (window as unknown as { __timefold: unknown }).__timefold = {
      state: () => this.state,
      hero: () => ({ ...sim.pos, vx: sim.vel.x, vy: sim.vel.y, vz: sim.vel.z, fx: sim.fx, fz: sim.fz, mode: sim.mode, grounded: sim.grounded, energy: sim.energy, hp: sim.vitality.hp, world: sim.world, era: sim.era, weapon: sim.weapon, guarding: sim.guarding, lock: Boolean(sim.lock), sight: sim.sight.active }),
      cam: () => ({ yaw: this.yaw, pitch: this.pitch, x: this.eye.x, y: this.eye.y, z: this.eye.z, far: this.far }),
      aim: () => sim.aim && { ...sim.aim },
      fold: () => sim.fold && { k: sim.fold.k, dir: sim.fold.dir, side: sim.fold.side(sim.pos), len: sim.fold.len, quick: sim.fold.quick },
      foes: () => sim.foes.map((f) => ({ id: f.enemy.cfg.id, x: f.pos.x, z: f.pos.z, hp: f.enemy.health.hp, state: f.enemy.state, away: f.away })),
      save: () => structuredClone(sim.save),
      stored: () => createDefaultStorage().read(this.story?.slot ?? 'open-place'),
      slot1: () => createDefaultStorage().read('slot1'),
      falls: () => sim.falls,
      heal: () => { sim.vitality.reset(); sim.energy = 100; },
      place: (id: string) => this.travel(id),
      stand: (x: number, y: number, z: number, yaw = this.yaw, pitch = this.pitch) => { sim.pos.x = x; sim.pos.y = y; sim.pos.z = z; sim.vel = { x: 0, y: 0, z: 0 }; sim.fx = -Math.sin(yaw); sim.fz = -Math.cos(yaw); this.arrive(false); this.yaw = yaw; this.pitch = pitch; },
      look: (yaw: number, pitch: number) => { this.yaw = yaw; this.pitch = pitch; },
      give: (goals: string[], lights: string[]) => { sim.save.goals = goals as typeof sim.save.goals; sim.save.lights = lights; },
      begin: (mode: AutoStart['mode']) => this.begin(mode),
      /** Every frame's camera while `seconds` pass undrawn: where it stands, how far off, how it looks. */
      trace: (seconds: number, step = 1 / 60) => {
        const out: number[][] = [];
        this.renderer.setAnimationLoop(null);
        this.dry = true;
        for (let t = 0; t < seconds; t += step) { this.frame(this.last + step * 1000); const c = this.camera.position; out.push([c.x, c.y, c.z, this.far, this.yaw, this.camera.fov, this.at.x, this.at.y, this.at.z]); }
        this.dry = false;
        this.renderer.setAnimationLoop((t) => this.frame(t));
        this.last = performance.now();
        return out;
      },
      go: () => { if (this.state === 'menu') this.play(); },
      fly: () => { this.flyIn(); return this.flight !== null; },
      flying: () => this.flight !== null,
      skip: () => this.land(),
      guide: () => ({ at: this.guide.at, steps: this.guide.brief.steps.length, goal: { ...this.guide.goal }, helping: this.guide.helping, trail: this.guide.trail, sparks: this.guide.taken.size, of: this.guide.sparks.length }),
      /** Let `seconds` pass without drawing, then draw one picture and hand it over. */
      photo: (seconds = 0.2): string => {
        this.renderer.setAnimationLoop(null);
        this.dry = true;
        for (let t = 0; t < seconds; t += 0.05) this.frame(this.last + 50);
        this.dry = false;
        this.frame(this.last + 17);
        return this.renderer.domElement.toDataURL('image/jpeg', 0.93);
      },
      press: (b: 'fold' | 'attack' | 'jump' | 'dash' | 'timeShift' | 'sight' | 'use' | 'lock' | 'guard', on = true) => { if (on) this.input.press(b, 'test'); else this.input.release(b, 'test'); },
      programs: () => this.renderer.info.programs?.length ?? 0,
      draws: () => ({ calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }),
      scene: () => this.scene,
    };
  }
}
