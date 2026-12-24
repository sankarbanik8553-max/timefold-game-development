import * as THREE from 'three';
import './proto.css';
import { AudioSystem, type AudioState } from '../audio/AudioSystem';
import { CharacterModel } from '../characters/CharacterModel';
import { SculptedModel } from '../characters/SculptedModel';
import { GRAPHICS_PRESETS, detectDefaultQuality, gpuName, type GraphicsQuality } from '../config/graphics';
import { FIXED_DT } from '../config/physics';
import { Comfort, COMFORT_STEPS, firstComfort, type ComfortStep } from '../core/Comfort';
import { sessionCharacterStyle, type InitStep } from '../core/Game';
import { warmUp } from '../core/warmUp';
import { CombatEffects } from '../effects/CombatEffects';
import { EchoSightEffect } from '../effects/EchoSightEffect';
import { PostFX } from '../effects/PostFX';
import { TimeShiftEffect } from '../effects/TimeShiftEffect';
import { setLite } from '../effects/glowLight';
import type { EnemyConfig } from '../enemies/EnemyConfig';
import { EnemyViews } from '../enemies/EnemyView';
import { loadSculpt, SCULPT_IDS, type SculptId } from '../enemies/SculptedEnemy';
import { Scenery, useScenery } from '../environments/scenery';
import { THEMES } from '../environments/themes';
import { GamepadInput } from '../input/GamepadInput';
import { InputManager } from '../input/InputState';
import { KeyboardInput } from '../input/KeyboardInput';
import { TouchInput } from '../input/TouchInput';
import { WEAPONS } from '../combat/WeaponManager';
import { sanitizeSave, type Settings } from '../save/SaveData';
import { createDefaultStorage } from '../save/SaveSystem';
import { CombatHUD } from '../ui/CombatHUD';
import { UI } from '../ui/UI';
import { Device } from '../ui/device';
import { rememberStep, setDrawAlpha } from '../utils/drawn';
import type { Action } from '../config/controls';
import { FOES, OBJECTIVES, PARTS, PICKUPS } from './course';
import { segmentAt } from './FoldWorld';
import { HeroView } from './HeroView';
import { ProtoSim, type SimEvent } from './ProtoSim';
import { GroundMark, ProtoView, ROOM_LEVEL } from './ProtoView';
import { ProtoStore, newSave } from './save';

/** On the three paths the stick is pushed up a lot; the jump button must work then too. */
class LaneTouch extends TouchInput {
  private jumpWas = false;
  override isDown(action: Action): boolean {
    if (action !== 'jump') return super.isDown(action);
    const t = this as unknown as { buttons: Map<Action, number>; activeTaps: Set<Action>; freshTaps: Set<Action> };
    // let go and pressed again between two slow frames: still two presses, or the dash would be lost
    if (this.jumpWas && t.activeTaps.has('jump')) { t.freshTaps.add('jump'); return this.jumpWas = false; }
    return this.jumpWas = (t.buttons.get('jump') ?? 0) > 0 || t.activeTaps.has('jump');
  }
}

const POWER_NAME = { wall: 'Wall-run and ledge-grab', dash: 'Air dash', glide: 'Glide', fold: 'The Fold' } as const;

/**
 * TEST ROOM ONLY: `?level=fold`. A game loop of its own around ProtoSim, so nothing in Levels
 * 1–13 is touched. It reads the player's settings and never writes the game's save.
 */
export class ProtoGame {
  onNavigate: ((label: string) => void) | null = null;
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
  private view!: ProtoView;
  private hero!: HeroView;
  private mark!: GroundMark;
  private foeMarks: GroundMark[] = [];
  private enemyViews!: EnemyViews;
  private fx!: CombatEffects;
  private shiftFx!: TimeShiftEffect;
  private echoFx!: EchoSightEffect;
  private post: PostFX | null = null;
  private audio = new AudioSystem();
  private input = new InputManager();
  private touch!: LaneTouch;
  private ui!: UI;
  private hud!: CombatHUD;
  private iris!: HTMLDivElement;
  private store = new ProtoStore(createDefaultStorage());
  private sim = new ProtoSim();
  private settings!: Settings;
  private state: 'loading' | 'menu' | 'playing' | 'paused' = 'loading';
  private quality: GraphicsQuality = 'medium';
  private comfort = new Comfort();
  private pixelRatio = 1;
  private readonly noAdapt = new URLSearchParams(location.search).has('noadapt');
  private readonly pinned = new URLSearchParams(location.search).get('comfort');
  private last = 0;
  private acc = 0;
  private elapsed = 0;
  private hiddenAt = 0;
  private before = new THREE.Vector3();
  private at = new THREE.Vector3();
  private look = new THREE.Vector3();
  private eye = new THREE.Vector3();
  private lead = 0;
  private groundY = 0;
  private shake = 0;
  private stale = true;
  private bolts: THREE.Object3D[] = [];
  private readonly portrait = window.matchMedia('(orientation: portrait)');
  private device = new Device(() => {
    if (this.ui) this.ui.touch = this.device.touch;
    if (this.state === 'playing') this.touch?.setVisible(this.device.touch);
  });

  constructor(private container: HTMLElement) {}

  async init(onStep: (step: InitStep, label: string) => void = () => {}): Promise<void> {
    onStep('save', 'Loading the test room…');
    const raw = await createDefaultStorage().read('slot1').catch(() => null);
    this.settings = { ...sanitizeSave(raw).settings };
    this.settings.characterStyle = sessionCharacterStyle();
    this.sim.load(await this.store.load());

    onStep('physics', 'Waking the Time Core…');
    onStep('renderer', 'Preparing the renderer…');
    const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    const q = new URLSearchParams(location.search).get('quality');
    const forced = q === 'low' || q === 'medium' || q === 'high' ? q : null;
    const s = this.settings;
    this.quality = forced ?? (s.graphics === 'auto' ? detectDefaultQuality(isTouch, Math.min(screen.width, screen.height), navigator.hardwareConcurrency ?? 4, isTouch ? gpuName() : '') : s.graphics);
    const preset = GRAPHICS_PRESETS[this.quality];
    setLite(this.quality === 'low');
    this.comfort = new Comfort(this.noAdapt && this.pinned !== null ? Number(this.pinned) || 0 : firstComfort(this.quality, isTouch));
    this.renderer = new THREE.WebGLRenderer({ antialias: preset.antialias, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV || new URLSearchParams(location.search).has('shaders');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    onStep('world', 'Unfolding two worlds…');
    useScenery(await Scenery.load(THEMES[ROOM_LEVEL.environment].scenes, { base: import.meta.env.BASE_URL, anisotropy: this.quality === 'low' ? 4 : 8 }));
    this.view = new ProtoView(this.scene, this.renderer, this.sim.world, preset);

    onStep('player', 'Finding Aaron…');
    CharacterModel.setStyle(s.characterStyle);
    this.hero = new HeroView(this.scene);
    this.hero.model.setCoreVisible(true);
    this.hero.model.setArmed(true);
    this.mark = new GroundMark(this.scene, true);
    this.enemyViews = new EnemyViews(this.scene);
    this.fx = new CombatEffects(this.scene);

    onStep('interface', 'Preparing controls and interface…');
    this.touch = new LaneTouch(this.container);
    this.input.add(new KeyboardInput());
    this.input.add(new GamepadInput());
    this.input.add(this.touch);
    this.touch.setCombat(true);
    this.shiftFx = new TimeShiftEffect(this.container);
    this.echoFx = new EchoSightEffect(this.container);
    this.container.classList.add('proto-room');
    this.iris = document.createElement('div');
    this.iris.className = 'proto-iris';
    this.container.appendChild(this.iris);
    this.ui = new UI(this.container, s, {
      onNewGame: () => { this.sim.load(newSave()); void this.store.write(this.sim.save); this.play(); },
      onContinue: () => this.play(),
      onChapters: () => {},
      onSettingsChange: (n) => this.applySettings(n),
      onUiSound: () => { this.audio.unlock(); this.audio.play('ui'); },
    }, {
      onResume: () => this.setPaused(false),
      onRestartCheckpoint: () => { this.setPaused(false); this.sim.respawn(); this.arrive(); },
      onMainMenu: () => { this.setPaused(false); this.toMenu(); },
    });
    this.hud = new CombatHUD(this.container, this.sim.vitality.max);
    this.dressMenus();
    this.ui.chapterLabel = 'Test';
    this.ui.setCharacter('aaron');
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
    const ids = [...new Set(FOES.map((f) => f.enemy))];
    await Promise.all([
      this.view.env.backdropReady,
      this.settings.characterStyle === 'sculpted' ? SculptedModel.prepare('aaron', this.renderer).catch(() => undefined) : null,
      ...ids.filter((id) => (SCULPT_IDS as readonly string[]).includes(id)).map((id) => loadSculpt(id as SculptId).catch(() => undefined)),
    ]);
    this.view.env.settle();
    const need = new Map<EnemyConfig, number>();
    for (const f of this.sim.foes) need.set(f.enemy.cfg, Math.max(need.get(f.enemy.cfg) ?? 0, 2));
    const bodies = this.enemyViews.prepare(need);
    this.scene.add(...bodies);
    await new Promise((r) => setTimeout(r));
    // both worlds are drawn once, small, behind the loading screen: crossing over must not stutter
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(96, 40, false);
    this.post?.setSize(96, 40, 1);
    const here = this.sim.dim;
    for (const dim of ['underfold', 'aetheria'] as const) {
      this.view.setDim(dim);
      warmUp(this.scene, () => (this.post ? this.post.render(0, true) : this.renderer.render(this.scene, this.camera)));
    }
    this.view.setDim(here);
    this.scene.remove(...bodies);
    this.takePictures();
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.resize();
    this.state = 'menu';
  }

  start(): void {
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  handleBack(): boolean {
    if (this.ui.closeTopPanel()) return true;
    if (this.state === 'playing') this.setPaused(true);
    else if (this.state === 'paused') this.setPaused(false);
    else return false;
    return true;
  }

  // ---------------------------------------------------------------- menus
  private dressMenus(): void {
    const root = this.ui.root;
    this.ui.configureMenu({ preview: false, altLabel: '← Back to the game', onAlt: () => { this.onNavigate?.('Loading TIMEFOLD…'); location.search = ''; } });
    root.querySelector('[data-m="chapters"]')!.classList.add('hidden');
    // the separate test app holds only this room, so there is no game to go back to
    if (new URLSearchParams(location.search).has('only')) root.querySelector('[data-m="alt"]')?.classList.add('hidden');
    root.querySelector('[data-m="new"]')!.textContent = 'Start the Test Room';
    root.querySelector('.menu-foot')!.textContent = 'Movement and dimension test room. Your game and its save are not touched.';
    this.ui.showMenu(true, this.canContinue);
    const modal = root.querySelector('[data-p="resume"]')!.parentElement!;
    modal.classList.add('proto-pause');
    const label = document.createElement('p');
    label.className = 'proto-parts-label';
    label.textContent = 'Go to part';
    const box = document.createElement('div');
    box.className = 'proto-parts';
    PARTS.forEach((name, i) => {
      const b = document.createElement('button');
      b.className = 'btn';
      b.dataset.part = String(i);
      b.textContent = `${i + 1}. ${name}`;
      b.addEventListener('click', () => { this.audio.play('ui'); this.goToPart(i); });
      box.appendChild(b);
    });
    modal.append(label, box);
  }

  private get canContinue(): boolean { return this.sim.save.checkpoint !== 'c0' || this.sim.save.got.length > 0; }

  private goToPart(i: number): void {
    this.sim.goToPart(i);
    this.ui.hideLore(false);
    void this.store.write(this.sim.save);
    if (this.state === 'menu') this.play(); else { this.setPaused(false); this.arrive(); }
  }

  private play(): void {
    this.audio.unlock();
    this.audio.startAmbience();
    this.ui.showMenu(false);
    this.ui.showHud(true);
    this.hud.setVisible(true);
    this.touch.setVisible(this.device.touch);
    this.state = 'playing';
    this.last = performance.now();
    this.acc = 0;
    this.arrive();
    if (this.portrait.matches) this.setPaused(true);
  }

  private toMenu(): void {
    this.state = 'menu';
    this.ui.showHud(false);
    this.hud.setVisible(false);
    this.touch.setVisible(false);
    this.ui.showInteract(null);
    this.ui.showMenu(true, this.canContinue);
  }

  private setPaused(p: boolean): void {
    if (p && this.state === 'playing') { this.state = 'paused'; this.ui.showPause(true); }
    else if (!p && this.state === 'paused') { this.state = 'playing'; this.ui.showPause(false); this.last = performance.now(); }
  }

  private applySettings(s: Settings): void {
    this.settings = s;
    this.audio.setVolumes(s.musicVolume, s.sfxVolume);
    document.body.classList.toggle('reduce-motion', s.reduceMotion);
    CharacterModel.setStyle(s.characterStyle);
    this.device.set(s.showTouchControls);
    this.ui.touch = this.device.touch;
    this.touch.setVisible(this.state === 'playing' && this.device.touch);
  }

  // ---------------------------------------------------------------- the loop
  private frame(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.elapsed += dt;
    this.adapt(dt);
    const sim = this.sim;
    const playing = this.state === 'playing';
    if (playing) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= FIXED_DT && n++ < 6) { this.acc -= FIXED_DT; this.tick(); }
      if (n >= 6) this.acc = 0;
    } else {
      this.input.poll();
      if (this.state === 'paused' && this.input.pressed('pause')) this.setPaused(false);
    }
    const alpha = playing ? this.acc / FIXED_DT : 1;
    setDrawAlpha(alpha);
    const b = sim.body;
    this.at.set(b.x, b.y, b.z);
    if (this.at.distanceToSquared(this.before) < 1.5) this.at.lerpVectors(this.before, this.at, alpha);
    const live = this.state === 'paused' ? 0 : dt;
    this.moveCamera(live, now);
    const calm = this.settings.reduceMotion;
    const target = playing ? sim.target() : null;
    this.hero.update(live, this.elapsed, b, this.at, sim.dim === 'underfold');
    this.hero.model.setHurt(playing ? sim.vitality.invulnerable : 0, this.elapsed);
    this.mark.set(sim.world, this.at.x, this.at.y, this.at.z);
    this.view.update(live, this.elapsed, {
      focus: this.at, camera: this.camera.position, got: sim.save.got, reached: sim.save.checkpoint,
      near: target?.kind === 'portal' ? target.id : null, sight: sim.sight.strength, calm,
    });
    if (this.stale && !sim.world.moving && this.view.portalNear(this.at.x)) this.takePictures();
    this.drawFoes(live, calm);
    this.drawHud(live, target?.label ?? null);
    this.audio.setBattle(playing && sim.fighting);
    if (this.post) this.post.render(this.elapsed, calm); else this.renderer.render(this.scene, this.camera);
  }

  private tick(): void {
    const sim = this.sim, i = this.input;
    i.poll();
    if (i.pressed('pause')) { this.setPaused(true); return; }
    this.before.set(sim.body.x, sim.body.y, sim.body.z);
    rememberStep(sim.foesHere.map((f) => f.enemy), sim.bolts.live);
    const events = sim.step(FIXED_DT, {
      x: i.moveX, y: i.moveY, jump: i.pressed('jump'), jumpHeld: i.held('jump'), attack: i.pressed('attack') || i.held('attack'),
      interact: i.pressed('interact'), timeShift: i.pressed('timeShift'), sight: i.pressed('ability'),
    });
    for (const e of events) this.react(e);
  }

  /** Sound, light and words for what just happened. */
  private react(e: SimEvent): void {
    const { audio, sim, ui } = this;
    const b = sim.body;
    switch (e.type) {
      case 'move':
        if (e.move === 'jump' || e.move === 'kick') audio.play('jump');
        else if (e.move === 'land') audio.play('land');
        else if (e.move === 'dash') audio.play('skillPulse');
        else if (e.move === 'glide') audio.play('wispReturn');
        else if (e.move === 'lane') audio.play('switch');
        else if (e.move === 'grab') audio.play('land');
        break;
      case 'swing': {
        const w = WEAPONS.aaron;
        this.hero.model.swing();
        this.fx.swing(b.x, b.y, b.facing, w.basic.range, w.color);
        const arc = (this.fx as unknown as { arc: THREE.Mesh }).arc;
        arc.position.z = b.z + 0.35;
        audio.play('swing');
        break;
      }
      case 'enemy':
        if (e.event.type === 'telegraph') audio.play('enemyTelegraph');
        else if (e.event.type === 'attack') audio.play(e.event.enemy.cfg.attack.shape === 'bolt' ? 'droneShot' : 'enemyLunge');
        break;
      case 'hit': audio.play('enemyHit'); break;
      case 'beaten': audio.play('enemyDefeat'); this.save(); break;
      case 'hurt': audio.play('playerHurt'); this.shake = this.settings.reduceMotion ? 0 : 0.14; break;
      case 'respawn': audio.play('dormant'); this.arrive(); break;
      case 'era': { audio.play(sim.world.era === 'past' ? 'shiftPast' : 'shiftPresent'); const p = this.onScreen(); this.shiftFx.play(p.x, p.y, sim.world.era === 'past'); break; }
      case 'fragment': { audio.play('shiftPast'); const p = this.onScreen(); this.shiftFx.play(p.x, p.y, true); ui.toast('The broken street remembers being whole', 'info'); break; }
      case 'broke': audio.play('crystalBreak'); break;
      case 'sightOn': { audio.play('echoOn'); const p = this.onScreen(); this.echoFx.open(p.x, p.y); break; }
      case 'sightOff': audio.play('echoOff'); break;
      case 'deny': audio.play('deny'); if (e.text) ui.toast(e.text, 'warn'); break;
      case 'fold': audio.play(e.closed ? 'door' : 'stone'); this.shake = this.settings.reduceMotion ? 0 : 0.08; this.stale = true; this.save(); break;
      case 'foldedAway': audio.play('phantomSplit'); ui.toast(`${e.count} ${e.count === 1 ? 'enemy' : 'enemies'} folded away`, 'success'); break;
      case 'portal': {
        audio.play('fieldOn');
        const p = this.onScreen();
        this.iris.style.setProperty('--px', `${p.x}px`);
        this.iris.style.setProperty('--py', `${p.y}px`);
        this.iris.classList.remove('out');
        this.iris.classList.add('on');
        break;
      }
      case 'crossed':
        audio.play('awaken');
        audio.setEra(e.dim === 'underfold'); // the same music, opened up: the other world sounds different at once
        this.shiftFx.setEra(false);
        this.arrive();
        ui.hideLore(false); // words about the world left behind
        ui.toast(e.dim === 'underfold' ? 'The Underfold: futures that never happened' : 'Aetheria', 'info');
        this.save();
        requestAnimationFrame(() => requestAnimationFrame(() => { this.iris.classList.add('out'); this.iris.classList.remove('on'); }));
        break;
      case 'seed': audio.play('grow'); ui.toast('It takes root here. Somewhere else it is already a tree.', 'success'); this.stale = true; this.save(); break;
      case 'pickup': audio.play('collect'); this.save(); break;
      case 'checkpoint': audio.play('checkpoint'); this.save(); break;
      case 'power': audio.play('recruit'); ui.toast(`Learned: ${POWER_NAME[e.power]}`, 'success'); break;
      case 'hint': ui.showHint(this.device.touch && e.touch ? e.touch : e.text, 8); break;
      case 'done':
        audio.play('solve');
        this.save();
        ui.showLore('TEST ROOM', 'You reached the light', 'That is the whole room. Pause and pick “Go to part” to try any piece again.', 'relic', 12);
        break;
    }
  }

  private save(): void { void this.store.write(this.sim.save); }

  /** The player is somewhere new at once: no camera flight, no trail across the world. */
  private arrive(): void {
    const b = this.sim.body;
    this.before.set(b.x, b.y, b.z);
    this.at.copy(this.before);
    this.groundY = b.y;
    this.lead = 1.8 * b.facing;
    this.look.set(b.x + this.lead, b.y + 1.5, b.z * 0.3);
    this.hero.forget();
    this.audio.setEra(this.sim.dim === 'underfold');
    this.container.classList.toggle('proto-under', this.sim.dim === 'underfold');
    this.stale = true;
  }

  private takePictures(): void {
    this.stale = false;
    const hide = [...this.hero.parts, this.mark.root, ...this.foeMarks.map((m) => m.root), ...this.sim.foes.flatMap((f) => this.enemyViews.root(f.enemy.uid) ?? [])];
    this.view.snapshot(hide);
  }

  /** Higher and a little farther than in the levels, so that all three paths can be read. */
  private moveCamera(dt: number, now: number): void {
    const b = this.sim.body, k = (r: number) => 1 - Math.exp(-r * dt * this.settings.cameraSensitivity);
    const g = b.move.grounded || b.mode === 'hang' || b.mode === 'climb';
    if (this.state === 'menu') this.at.x += Math.sin(now / 9000) * 1.5;
    this.lead += (b.facing * 1.9 + b.move.vx * 0.12 - this.lead) * k(2.2);
    if (g || this.at.y < this.groundY - 1.5 || this.at.y > this.groundY + 2.6) this.groundY += (this.at.y - this.groundY) * k(g ? 6 : 3.4);
    const y = Math.max(this.groundY, -1.5);
    this.look.x += (this.at.x + this.lead - this.look.x) * k(6);
    this.look.y += (y + 1.5 - this.look.y) * k(4.5);
    this.look.z += (this.at.z * 0.3 - this.look.z) * k(5);
    this.eye.set(this.look.x - this.lead * 0.15, this.look.y + 2.75, 12.6 + this.look.z * 0.7);
    this.camera.position.copy(this.eye);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 0.5);
    }
    this.camera.lookAt(this.look);
  }

  private drawFoes(dt: number, calm: boolean): void {
    const here = this.sim.foesHere;
    this.enemyViews.sync(here.map((f) => f.enemy), this.elapsed, calm, this.sim.sight.strength);
    here.forEach((f, i) => {
      const root = this.enemyViews.root(f.enemy.uid);
      if (root) root.position.z = f.z;
      const m = (this.foeMarks[i] ??= new GroundMark(this.scene, false));
      m.set(this.sim.world, f.enemy.x, f.enemy.y + 0.8, f.z);
    });
    for (let i = here.length; i < this.foeMarks.length; i++) this.foeMarks[i].root.visible = false;
    const live = this.sim.bolts.live;
    this.fx.showBolts(live);
    if (this.bolts.length < live.length) this.bolts = this.scene.children.filter((o) => o.name === 'bolt');
    live.forEach((o, i) => { if (this.bolts[i]) this.bolts[i].position.z = this.sim.boltZ.get(o.id) ?? 0; });
    this.fx.update(dt, this.elapsed);
  }

  private drawHud(dt: number, label: string | null): void {
    const { ui, sim } = this;
    ui.update(dt);
    this.hud.update(dt);
    if (this.state === 'menu') return;
    ui.showInteract(label);
    ui.setObjective(sim.save.done ? 'The room is finished' : OBJECTIVES[sim.part]);
    const under = sim.dim === 'underfold';
    const era = ui.root.querySelector<HTMLElement>('.core-era')!;
    if (!under) ui.setTimeCore(sim.world.era === 'past', sim.time.readiness, true);
    else {
      // the same button, but here it only wakes fragments: the ring drains while one is whole
      const id = sim.world.fragmentNear(sim.body.x);
      const left = Math.max(...sim.world.whole.values());
      ui.setTimeCore(left > 0, left > 0 ? left / 9 : sim.time.readiness, id !== null || left > 0);
      const text = left > 0 ? 'WHOLE' : id ? 'MEND' : 'NO PAST';
      if (era.textContent !== text) era.textContent = text;
    }
    ui.setAbility(sim.sight.phase, sim.sight.meter);
    if (under && sim.sight.phase !== 'recharging') { const l = ui.root.querySelector<HTMLElement>('.echo-label')!; if (l.textContent !== 'WHAT IF') l.textContent = 'WHAT IF'; }
    this.touch.setAbilityState(sim.sight.phase, 'Echo Sight', '#a9b8ff', !under || sim.world.fragmentNear(sim.body.x) !== null);
    this.touch.setAttackReady(sim.attack.readiness);
    this.hud.setVitality(sim.vitality.hp, sim.vitality.invulnerable > 0);
    this.echoFx.setStrength(under ? sim.sight.strength * 0.45 : sim.sight.strength);
    this.post?.setEcho(under ? sim.sight.strength * 0.3 : sim.sight.strength);
    this.post?.setEraBlend(under ? 0.5 : this.view.blend);
    const all = PICKUPS.filter((p) => !p.secret).length, secret = sim.save.got.includes('leaf') ? 1 : 0;
    ui.setCollectibles({ memories: [0, 0], relics: [0, 0], logs: [0, 0], rubies: [0, 0], shards: [sim.save.got.length - secret, all], secrets: [secret, 1] });
  }

  private onScreen(): { x: number; y: number } {
    const v = this.at.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * this.container.clientWidth, y: ((1 - v.y) / 2) * this.container.clientHeight };
  }

  private resize(): void {
    const w = this.container.clientWidth || window.innerWidth, h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.post?.setSize(w, h, this.pixelRatio);
    const a = w / h;
    this.camera.aspect = a;
    this.camera.fov = a < 1 ? 58 : a < 1.5 ? 48 : 42;
    this.camera.updateProjectionMatrix();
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
    else if (step === 'foliage') this.view.env.thinFoliage();
    else { this.pixelRatio = Math.min(this.pixelRatio, step === 'sharpness' ? 1.25 : 1); this.renderer.setPixelRatio(this.pixelRatio); }
  }

  /** For the browser test: reads, and `jumpTo` for screenshots. */
  private expose(): void {
    const { sim } = this;
    (window as unknown as { __timefold: unknown }).__timefold = {
      state: () => this.state,
      body: () => ({ x: sim.body.x, y: sim.body.y, z: sim.body.z, lane: sim.body.lane, mode: sim.body.mode, grounded: sim.body.move.grounded, vx: sim.body.move.vx }),
      flat: (x: number) => sim.world.toWorld(x),
      segment: () => segmentAt(sim.body.x),
      dim: () => sim.dim,
      era: () => sim.world.era,
      sight: () => sim.sight.active,
      whole: () => Math.max(...sim.world.whole.values()),
      folds: () => Object.fromEntries([...sim.world.folds].map(([k, f]) => [k, f.p])),
      powers: () => [...sim.powers],
      save: () => structuredClone(sim.save),
      stored: () => createDefaultStorage().read('proto-movement'),
      slot1: () => createDefaultStorage().read('slot1'),
      falls: () => sim.falls,
      hp: () => sim.vitality.hp,
      heal: () => sim.vitality.reset(),
      foes: () => sim.foesHere.map((f) => ({ id: f.def.enemy, x: f.enemy.x, z: f.z, lane: f.lane, hp: f.enemy.health.hp, state: f.enemy.state })),
      bolts: () => [...sim.boltZ.values()],
      target: () => sim.target()?.kind ?? null,
      part: (i: number) => this.goToPart(i),
      jumpTo: (x: number, y: number, lane = 1) => { sim.body.x = sim.world.toWorld(x); sim.body.y = y + 0.8; sim.body.lane = lane; sim.body.z = [-2.4, 0, 2.4][lane]; sim.body.move.vx = sim.body.move.vy = 0; this.arrive(); },
      programs: () => this.renderer.info.programs?.length ?? 0,
      draws: () => ({ calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles }),
      audio: (): AudioState => this.audio.state(),
      scene: () => this.scene,
    };
  }
}
