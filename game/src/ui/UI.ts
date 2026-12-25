import { BLADE_LIGHTS, type LevelReward } from '../progression/levelRewards';
import { FUTURE_HEROES, futureHeroText } from '../config/futureHeroes';
import { JourneyMap, type JourneyInfo } from './JourneyMap';
import { MISSIONS, type MissionOutcome } from '../progression/missions';
import { goToLobby, openedFromLobby } from '../platform/native';
import { wordingFor } from './device';
import { skillsOf } from '../combat/CombatSkills';
import { UPGRADES, type UpgradeId } from '../combat/CombatUpgrades';
import { WEAPONS } from '../combat/WeaponManager';
import { CHARACTERS, CHARACTER_ORDER, type CharacterId } from '../config/characters';
import { ABILITIES } from '../config/abilities';
import type { Settings } from '../save/SaveData';
import { paintedIcon, setPaintedIcon, ABILITY_ICON, type PaintedIcon } from './icons';
import { portraitHTML } from './portraits';
import type { ChapterProgress, LevelProgress } from '../progression/Progression';
import { chapterForLevel, LEVEL_ORDER, stageNumber } from '../config/levels';
import type { LoreEntry } from '../levels/LevelData';

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};

/**
 * Generated UI art in public/ui (ElevenLabs image generation, M4): resolved
 * against the page so the relative itch.io base ('./') keeps working.
 */
const uiArt = (file: string): string => new URL(`ui/${file}`, document.baseURI).href;
/** Painted banner per chapter; chapters without art fall back to the plain card. */
const CHAPTER_ART: Record<number, string> = { 1: 'chapter1-forest.jpg', 2: 'chapter2-ruins.jpg', 3: 'chapter3-canyons.jpg', 4: 'chapter4-city.jpg', 5: 'chapter5-caverns.jpg', 6: 'chapter6-peaks.jpg' };

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

export type AbilityPhase = 'locked' | 'ready' | 'active' | 'recharging';

/** HUD ability box per character: label shown when ready / active, and colour identity (spec §7). */
const ABILITY_HUD: Record<CharacterId, { ready: string; active: string; color: string; name: string }> = {
  aaron: { ready: 'ECHO', active: 'SEEING', color: '#a9b8ff', name: 'Echo Sight' },
  aerin: { ready: 'GROW', active: 'GROW', color: '#7dff8a', name: 'Nature Manipulation' },
  kael: { ready: 'FIELD', active: 'HOLD', color: '#b07bff', name: 'Temporal Control' },
  nyra: { ready: 'SPARK', active: 'SPARK', color: '#ffa53a', name: 'Technology Manipulation' },
};

const learnedSkills = (id: CharacterId, reached: number): string => skillsOf(id).filter((k) => k.unlockLevel <= reached).map((k) => k.name).join(' · ');

export interface CharacterSelectInfo {
  unlocked: CharacterId[];
  /** Companions lent for a preview session (shown with a "Trial" tag). */
  lent: CharacterId[];
  active: CharacterId;
  atCheckpoint: boolean;
  switchesLeft: number;
  maxSwitches: number;
  /** Future heroes already recruited in the lobby. */
  recruited: readonly string[];
  /** Weapons, learned skills and upgrades (levels with fights only). */
  combat?: { reached: number; upgrades: UpgradeId[] };
}

export interface MenuMode {
  preview: boolean;
  /** Label + action for the button that opens the other level. */
  altLabel: string;
  onAlt: () => void;
}

export interface MenuHandlers {
  onNewGame(): void;
  onContinue(): void;
  onChapters(): void;
  onSettingsChange(s: Settings): void;
  onUiSound(): void;
}

export interface PauseHandlers {
  onResume(): void;
  onRestartCheckpoint(): void;
  onMainMenu(): void;
}

/** All DOM UI. Game code talks to it through small, intention-named methods. */
export class UI {
  readonly root: HTMLDivElement;
  // HUD
  private hud: HTMLDivElement;
  private portrait: HTMLDivElement;
  private eraLabel: HTMLDivElement;
  private coreRing: SVGCircleElement;
  private coreBox: HTMLDivElement;
  private objectiveText: HTMLDivElement;
  private switchesText: HTMLDivElement;
  private hint: HTMLDivElement;
  private toastBox: HTMLDivElement;
  private interact: HTMLDivElement;
  private interactLabel: HTMLSpanElement;
  private echoBox: HTMLDivElement;
  private echoRing: SVGCircleElement;
  private echoLabel: HTMLDivElement;
  private collectText: HTMLDivElement;
  private pastText: HTMLDivElement;
  private lore: HTMLDivElement;
  private loreTimer = 0;
  /** On touch screens the hint and lore card share the top centre: hints wait for the card. */
  private pendingHint: { text: string; seconds: number } | null = null;
  /** The player is using touch: button names instead of keys (see device.ts). */
  touch = false;
  // Overlays
  private menu: HTMLDivElement;
  private pause: HTMLDivElement;
  private settingsPanel: HTMLDivElement;
  private credits: HTMLDivElement;
  private charSelect: HTMLDivElement;
  private complete: HTMLDivElement;
  private chapters: HTMLDivElement;
  /** The world map after a level. */
  readonly journey: JourneyMap;
  /** HUD tag beside the character name, e.g. "Ch.2" (set per level by the game). */
  chapterLabel = 'Ch.1';
  private hintTimer = 0;
  private settingsReturn: HTMLElement | null = null;
  private abilityChar: CharacterId = 'aaron';
  private charKeys: ((e: KeyboardEvent) => void) | null = null;

  constructor(parent: HTMLElement, private settings: Settings, private menuH: MenuHandlers, private pauseH: PauseHandlers) {
    this.root = h('div', 'ui-root');
    this.root.style.setProperty('--ui-frame', `url("${uiArt('panel-frame.jpg')}")`);
    parent.appendChild(this.root);
    this.journey = new JourneyMap(parent, uiArt);

    // ---------- HUD
    this.hud = h('div', 'hud hidden');
    const aaron = CHARACTERS.aaron;
    this.hud.innerHTML = `
      <div class="hud-char panel">
        <div class="hud-portrait" style="--c:${hex(aaron.color)}">${portraitHTML('aaron')}</div>
        <div class="hud-char-info">
          <div class="hud-name">${aaron.name} <span class="hud-lv">Ch.1</span></div>
          <div class="hud-title">${aaron.title}</div>
          <div class="hud-abilities">${aaron.abilities.map((a) => `<span class="chip ${ABILITIES[a].implemented ? '' : 'chip-off'}" data-ab="${a}">${ABILITIES[a].name}</span>`).join('')}</div>
        </div>
      </div>
      <div class="hud-core panel" title="Time Core">
        <svg viewBox="0 0 44 44" class="core-svg"><circle cx="22" cy="22" r="18" class="core-bg"/><circle cx="22" cy="22" r="18" class="core-fg"/></svg>
        <div class="core-icon">${paintedIcon('time-shift')}</div>
        <div class="core-era">PRESENT</div>
      </div>
      <div class="hud-echo panel hidden" title="Echo Sight (Q)">
        <svg viewBox="0 0 44 44" class="core-svg"><circle cx="22" cy="22" r="18" class="core-bg"/><circle cx="22" cy="22" r="18" class="core-fg"/></svg>
        <div class="core-icon">${paintedIcon('echo-sight')}</div>
        <div class="echo-label">ECHO</div>
      </div>
      <div class="hud-objective panel">
        <div class="hud-obj-label">${paintedIcon('objective', 'sm')} OBJECTIVE</div>
        <div class="hud-obj-text">—</div>
        <div class="hud-switches">Character switches: 3 / 3</div>
        <div class="hud-collect"></div>
        <div class="hud-past hidden"></div>
      </div>`;
    this.root.appendChild(this.hud);
    this.portrait = this.hud.querySelector('.hud-portrait')!;
    this.coreBox = this.hud.querySelector('.hud-core')!;
    this.coreRing = this.hud.querySelector('.core-fg')!;
    this.eraLabel = this.hud.querySelector('.core-era')!;
    this.objectiveText = this.hud.querySelector('.hud-obj-text')!;
    this.switchesText = this.hud.querySelector('.hud-switches')!;
    this.collectText = this.hud.querySelector('.hud-collect')!;
    this.pastText = this.hud.querySelector('.hud-past')!;
    this.echoBox = this.hud.querySelector('.hud-echo')!;
    this.echoRing = this.echoBox.querySelector('.core-fg')!;
    this.echoLabel = this.echoBox.querySelector('.echo-label')!;

    this.hint = h('div', 'hint panel ornate thin hidden');
    this.root.appendChild(this.hint);
    this.toastBox = h('div', 'toasts');
    this.root.appendChild(this.toastBox);
    this.interact = h('div', 'interact-prompt hidden', `<kbd>E</kbd> ${paintedIcon('interact')} <span class="ia-label">Interact</span>`);
    this.interactLabel = this.interact.querySelector('.ia-label')!;
    this.root.appendChild(this.interact);
    this.lore = h('div', 'lore-card panel ornate hidden');
    this.lore.addEventListener('click', () => this.hideLore());
    this.root.appendChild(this.lore);

    // ---------- Main menu
    this.menu = h('div', 'overlay menu');
    this.menu.innerHTML = `
      <div class="menu-bg"></div>
      <div class="menu-inner">
        <div class="logo">
          <h1><img src="./ui/loading/timefold-logo.webp" alt="TIMEFOLD, Beyond the Time" width="900" height="276" /></h1>
        </div>
        <nav class="menu-buttons">
          <button data-m="new" class="btn btn-primary">New Game</button>
          <button data-m="continue" class="btn">Continue</button>
          <button data-m="chapters" class="btn">Chapters</button>
          <button data-m="settings" class="btn">Settings</button>
          <button data-m="credits" class="btn">Credits</button>
          ${openedFromLobby() ? '<button data-m="lobby" class="btn">Back to Lobby</button>' : ''}
        </nav>
        <nav class="menu-alt"></nav>
        <div class="menu-foot">${LEVEL_ORDER.reduce((n, c) => n + c.built.length, 0)} levels playable · more in development</div>
      </div>`;
    this.root.appendChild(this.menu);
    this.menu.querySelector('[data-m="new"]')!.addEventListener('click', () => { this.menuH.onUiSound(); this.menuH.onNewGame(); });
    this.menu.querySelector('[data-m="continue"]')!.addEventListener('click', () => { this.menuH.onUiSound(); this.menuH.onContinue(); });
    this.menu.querySelector('[data-m="chapters"]')!.addEventListener('click', () => { this.menuH.onUiSound(); this.menuH.onChapters(); });
    this.menu.querySelector('[data-m="settings"]')!.addEventListener('click', () => { this.menuH.onUiSound(); this.openSettings(this.menu); });
    this.menu.querySelector('[data-m="credits"]')!.addEventListener('click', () => { this.menuH.onUiSound(); this.show(this.credits); });
    this.menu.querySelector('[data-m="lobby"]')?.addEventListener('click', () => { this.menuH.onUiSound(); goToLobby(); });

    // ---------- Pause
    this.pause = h('div', 'overlay dim hidden');
    this.pause.innerHTML = `
      <div class="panel modal">
        <h2>Paused</h2>
        <button data-p="resume" class="btn btn-primary">Resume</button>
        <button data-p="restart" class="btn">Restart from Checkpoint</button>
        <button data-p="settings" class="btn">Settings</button>
        <button data-p="menu" class="btn">Main Menu</button>
      </div>`;
    this.root.appendChild(this.pause);
    this.pause.querySelector('[data-p="resume"]')!.addEventListener('click', () => this.pauseH.onResume());
    this.pause.querySelector('[data-p="restart"]')!.addEventListener('click', () => this.pauseH.onRestartCheckpoint());
    this.pause.querySelector('[data-p="settings"]')!.addEventListener('click', () => this.openSettings(this.pause));
    this.pause.querySelector('[data-p="menu"]')!.addEventListener('click', () => this.pauseH.onMainMenu());

    // ---------- Settings
    this.settingsPanel = h('div', 'overlay dim hidden');
    this.settingsPanel.innerHTML = `
      <div class="panel modal settings">
        <h2>Settings</h2>
        <label>Music Volume <input type="range" min="0" max="1" step="0.05" data-s="musicVolume"></label>
        <label>Sound Volume <input type="range" min="0" max="1" step="0.05" data-s="sfxVolume"></label>
        <label>Graphics
          <select data-s="graphics"><option value="auto">Auto</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
        </label>
        <label>Camera Sensitivity <input type="range" min="0.5" max="1.5" step="0.05" data-s="cameraSensitivity"></label>
        <label>Touch Controls
          <select data-s="showTouchControls"><option value="auto">Auto</option><option value="on">Always</option><option value="off">Off</option></select>
        </label>
        <label>Characters
          <select data-s="characterStyle"><option value="sculpted">Sculpted</option><option value="classic">Classic box</option></select>
        </label>
        <label class="row">Past Self (the echo of your best run) <input type="checkbox" data-s="pastSelf"></label>
        <label class="row">Reduce Motion (accessibility) <input type="checkbox" data-s="reduceMotion"></label>
        <div class="controls-ref">
          <b>Keyboard</b> A/D or ←/→ move · Space jump · T or Shift Time Shift · E interact · Q ability · F or J strike (hold: heavy skill) · R or K combat skill · G or L guard · C characters · Esc pause<br>
          <b>Controller</b> Stick/D-pad move · A jump · RB/RT Time Shift · X interact · Y ability · B strike (hold: heavy skill) · D-pad up combat skill · LT guard · LB characters · Start pause<br>
          <b>Touch</b> left side move · ⤒ jump · ⟳ Time Shift · hand button interact · blade button strike (hold: heavy skill) · spark button combat skill · shield button guard · eye button ability · people button characters
        </div>
        <div class="note">Graphics changes apply when the level is next loaded.</div>
        <button class="btn btn-primary" data-s="close">Done</button>
      </div>`;
    this.root.appendChild(this.settingsPanel);
    this.bindSettings();

    // ---------- Credits
    this.credits = h('div', 'overlay dim hidden');
    this.credits.innerHTML = `
      <div class="panel modal">
        <h2>Credits</h2>
        <p>TIMEFOLD — The World That Changes</p>
        <p class="muted">Game concept, story &amp; design direction: the TIMEFOLD creator.<br>
        Built with Three.js, Rapier physics, Vite and TypeScript.<br>
        All current models, textures (including the Chronari glyphs and mural), sounds and music are procedurally generated placeholders made for this project.</p>
        <button class="btn btn-primary" data-c="close">Back</button>
      </div>`;
    this.root.appendChild(this.credits);
    this.credits.querySelector('[data-c="close"]')!.addEventListener('click', () => this.hide(this.credits));

    // ---------- Character select (switching arrives in Milestone 3)
    this.charSelect = h('div', 'overlay dim hidden');
    this.root.appendChild(this.charSelect);

    // ---------- Level complete
    this.complete = h('div', 'overlay dim hidden');
    this.root.appendChild(this.complete);

    // ---------- Chapters (level select)
    this.chapters = h('div', 'overlay dim hidden');
    this.root.appendChild(this.chapters);
  }

  // ---------------------------------------------------------------- HUD API
  showHud(v: boolean): void {
    this.hud.classList.toggle('hidden', !v);
  }
  /** Show the painted portrait of the active character in the HUD. */
  setPortrait(id: CharacterId): void {
    this.portrait.innerHTML = portraitHTML(id);
    this.portrait.style.setProperty('--c', hex(CHARACTERS[id].color));
  }
  /** Active character in the HUD: portrait, name, title, ability chips and ability box colour. */
  setCharacter(id: CharacterId, trial = false): void {
    const c = CHARACTERS[id];
    this.setPortrait(id);
    this.hud.querySelector('.hud-name')!.innerHTML = `${c.name} <span class="hud-lv">${trial ? 'Trial' : this.chapterLabel}</span>`;
    this.hud.querySelector('.hud-title')!.textContent = c.title;
    this.hud.querySelector('.hud-abilities')!.innerHTML = c.abilities
      .map((a) => `<span class="chip ${ABILITIES[a].implemented ? '' : 'chip-off'}" data-ab="${a}">${ABILITIES[a].name}</span>`)
      .join('');
    this.abilityChar = id;
    const look = ABILITY_HUD[id];
    this.echoBox.style.setProperty('--ab', look.color);
    this.echoBox.title = `${look.name} (Q)`;
    setPaintedIcon(this.echoBox.querySelector('.core-icon'), ABILITY_ICON[c.abilities[c.abilities.length - 1]] ?? 'echo-sight');
    this.coreBox.classList.toggle('foreign', id !== 'aaron');
  }
  setObjective(text: string): void {
    if (this.objectiveText.textContent === text) return;
    this.objectiveText.textContent = text;
    this.objectiveText.classList.remove('flash');
    void this.objectiveText.offsetWidth;
    this.objectiveText.classList.add('flash');
  }
  setSwitches(left: number, max: number): void {
    this.switchesText.textContent = `Character switches: ${left} / ${max}`;
  }
  /** The age is about to turn by itself: the core flickers faster and faster (0 to 1). */
  setEraWarning(k: number): void {
    const el = this.eraLabel.parentElement!;
    el.classList.toggle('about-to-turn', k > 0);
    if (k > 0) el.style.setProperty('--beat', `${(0.42 - 0.26 * k).toFixed(2)}s`);
  }
  setTimeCore(past: boolean, readiness: number, enabled: boolean): void {
    const circ = 2 * Math.PI * 18;
    this.coreRing.style.strokeDasharray = `${circ}`;
    this.coreRing.style.strokeDashoffset = `${circ * (1 - readiness)}`;
    this.coreBox.classList.toggle('past', past);
    this.coreBox.classList.toggle('disabled', !enabled);
    this.eraLabel.textContent = past ? 'PAST' : 'PRESENT';
  }
  /** A hint waits for an open story card; an `urgent` one (a fight) closes the card instead. */
  showHint(text: string, seconds = 7, urgent = false): void {
    if (!this.lore.classList.contains('hidden')) {
      if (!urgent) {
        this.pendingHint = { text, seconds };
        return;
      }
      this.hideLore(false);
    }
    this.hint.textContent = wordingFor(text, this.touch);
    this.hint.classList.remove('hidden');
    this.hintTimer = seconds;
  }
  /** The hint on screen right now ('' when none, or when a story card has the place). */
  get hintText(): string {
    return this.hint.classList.contains('hidden') ? '' : this.hint.textContent ?? '';
  }
  /** Nothing is being read: a new hint would not push another away. */
  get quiet(): boolean {
    return this.hint.classList.contains('hidden') && this.lore.classList.contains('hidden');
  }
  /** Show the interact prompt with a context label, or hide it with null. */
  showInteract(label: string | null): void {
    this.interact.classList.toggle('hidden', !label);
    if (label && this.interactLabel.textContent !== label) this.interactLabel.textContent = label;
  }
  /** Active character's ability meter (Echo Sight for Aaron). phase 'locked' hides it. */
  setAbility(phase: AbilityPhase, meter: number): void {
    this.setEcho(phase, meter);
  }
  /** Echo Sight HUD meter. phase 'locked' hides it. */
  setEcho(phase: AbilityPhase, meter: number): void {
    this.echoBox.classList.toggle('hidden', phase === 'locked');
    this.echoBox.classList.toggle('active', phase === 'active');
    this.echoBox.classList.toggle('recharging', phase === 'recharging');
    const circ = 2 * Math.PI * 18;
    this.echoRing.style.strokeDasharray = `${circ}`;
    this.echoRing.style.strokeDashoffset = `${circ * (1 - meter)}`;
    const look = ABILITY_HUD[this.abilityChar];
    const label = phase === 'active' ? look.active : phase === 'recharging' ? 'WAIT' : look.ready;
    if (this.echoLabel.textContent !== label) this.echoLabel.textContent = label;
    const chip = this.hud.querySelector<HTMLElement>('[data-ab="echoSight"]');
    chip?.classList.toggle('chip-off', phase === 'locked');
  }
  /** Brief highlight when Echo Sight is first awakened. */
  flashEchoAwaken(): void {
    this.echoBox.classList.remove('awaken');
    void this.echoBox.offsetWidth;
    this.echoBox.classList.add('awaken');
  }
  /** Per-level finds in the objective panel; kinds the level does not have are left out. */
  setCollectibles(c: Record<'memories' | 'relics' | 'logs' | 'shards' | 'rubies' | 'secrets', [number, number]>): void {
    const names: [keyof typeof c, string, PaintedIcon][] = [
      ['memories', 'Memories', 'memory'], ['relics', 'Relics', 'relic'], ['logs', 'Logs', 'log'],
      ['shards', 'Shards', 'shard'], ['rubies', 'Rubies', 'ruby'], ['secrets', 'Hidden', 'secret'],
    ];
    const shown = names.filter(([k]) => c[k][1] > 0);
    const key = shown.map(([k]) => `${k}${c[k][0]}/${c[k][1]}`).join();
    if (this.collectText.dataset.key === key) return; // called every frame; rebuild only on change
    this.collectText.dataset.key = key;
    this.collectText.innerHTML = shown
      .map(([k, n, ic]) => `<span class="find" title="${n}">${paintedIcon(ic, 'sm')}<span class="find-label">${n}</span> ${c[k][0]}/${c[k][1]}</span>`)
      .join('<span class="find-sep"> · </span>');
  }
  /** Non-blocking lore card (mural, memory fragment, relic). Tap/click to dismiss. */
  showLore(kind: string, title: string, text: string, tone: 'echo' | 'relic' = 'echo', seconds = 10): void {
    this.lore.innerHTML = '';
    const k = h('div', `lore-kind ${tone === 'relic' ? 'relic' : ''}`);
    k.textContent = kind;
    const t = h('div', 'lore-title');
    t.textContent = title;
    const p = h('div', 'lore-text');
    p.textContent = text;
    const c = h('div', 'lore-close');
    c.textContent = 'tap to close';
    this.lore.append(k, t, p, c);
    this.lore.classList.remove('hidden');
    this.loreTimer = seconds;
    this.hint.classList.add('hidden');
  }
  /** Close the lore card; `flush` shows any hint that was waiting for it. */
  hideLore(flush = true): void {
    if (!flush) {
      this.pendingHint = null;
      this.hint.classList.add('hidden');
      this.hintTimer = 0;
    }
    const wasOpen = !this.lore.classList.contains('hidden');
    this.lore.classList.add('hidden');
    this.loreTimer = 0;
    if (wasOpen && this.pendingHint) {
      const h2 = this.pendingHint;
      this.pendingHint = null;
      this.showHint(h2.text, h2.seconds);
    }
  }
  toast(text: string, tone: 'info' | 'success' | 'warn' = 'info'): void {
    const t = h('div', `toast ${tone}`, '');
    t.textContent = text;
    this.toastBox.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2700);
    while (this.toastBox.children.length > 3) this.toastBox.firstChild?.remove();
  }
  update(dt: number): void {
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hint.classList.add('hidden');
    }
    if (this.loreTimer > 0) {
      this.loreTimer -= dt;
      if (this.loreTimer <= 0) this.hideLore();
    }
  }

  // ---------------------------------------------------------------- Overlays
  showMenu(v: boolean, canContinue = false): void {
    this.menu.classList.toggle('hidden', !v);
    (this.menu.querySelector('[data-m="continue"]') as HTMLButtonElement).disabled = !canContinue;
  }
  /** Main menu for the level that is loaded (campaign slice or a preview level). */
  configureMenu(mode: MenuMode): void {
    const start = this.menu.querySelector<HTMLButtonElement>('[data-m="new"]')!;
    const cont = this.menu.querySelector<HTMLButtonElement>('[data-m="continue"]')!;
    start.textContent = mode.preview ? 'Start the Trials' : 'New Game';
    cont.classList.toggle('hidden', mode.preview);
    this.menu.querySelector('[data-m="chapters"]')!.classList.toggle('hidden', mode.preview);
    const alt = this.menu.querySelector('.menu-alt')!;
    alt.innerHTML = '';
    const b = h('button', `btn btn-alt ${mode.preview ? '' : 'btn-trials'}`);
    b.dataset.m = 'alt';
    b.textContent = mode.altLabel;
    b.addEventListener('click', () => { this.menuH.onUiSound(); mode.onAlt(); });
    alt.appendChild(b);
    if (mode.preview) {
      const note = h('p', 'menu-note');
      note.textContent = 'Preview: Aerin, Kael and Nyra are lent for this session. Nothing here is saved and your campaign progress is untouched.';
      alt.appendChild(note);
    }
  }
  showPause(v: boolean): void {
    this.pause.classList.toggle('hidden', !v);
    if (!v) this.hide(this.settingsPanel);
    this.syncModal();
  }
  isOverlayOpen(): boolean {
    return [this.pause, this.settingsPanel, this.charSelect, this.complete, this.credits, this.chapters].some((o) => !o.classList.contains('hidden'));
  }
  /** Android Back: press the close button of the panel on top. False if no such panel is open. */
  closeTopPanel(): boolean {
    if (this.journey.open) {
      this.journey.finish();
      return true;
    }
    for (const panel of [this.settingsPanel, this.credits, this.chapters, this.charSelect, this.complete]) {
      if (panel.classList.contains('hidden')) continue;
      const close = panel.querySelector<HTMLButtonElement>('[data-s="close"], [data-c="close"], [data-x="close"], [data-x="go"]');
      close?.click();
      return close !== null;
    }
    return false;
  }
  isCharSelectOpen(): boolean {
    return !this.charSelect.classList.contains('hidden');
  }

  /**
   * Character select (spec §8): cards for all four characters. Unlocked ones can
   * be picked at a waystone (click, tap or keys 1-4); locked ones show where they
   * join. `onPick` returns null on success, or the reason the switch is refused.
   */
  showCharacterSelect(info: CharacterSelectInfo, onPick: (id: CharacterId) => string | null, onClose: () => void): void {
    const msg = info.atCheckpoint
      ? `${this.touch ? 'Tap a hero to switch' : 'Click a hero to switch, or press 1 to 4'}. Going back to Aaron is always free.`
      : 'Switching is only possible at a waystone (checkpoint). Walk back to one and ' + (this.touch ? 'tap the characters button again.' : 'press C again.');
    this.charSelect.innerHTML = `
      <div class="modal char-select">
        <header class="char-head">
          <h2>Choose your hero</h2>
          <div class="char-left" role="img" aria-label="Switches left in this level: ${info.switchesLeft} of ${info.maxSwitches}">
            <span>Switches left</span>${Array.from({ length: info.maxSwitches }, (_, i) => `<i class="${i < info.switchesLeft ? 'on' : ''}"></i>`).join('')}
          </div>
          <button class="btn char-close" data-x="close" aria-label="Close">${this.touch ? '' : '<kbd>Esc</kbd> '}Close</button>
        </header>
        <div class="char-body">
        <div class="char-grid">
          ${CHARACTER_ORDER.map((id, n) => {
            const c = CHARACTERS[id];
            const locked = !info.unlocked.includes(id);
            const active = id === info.active;
            const state = locked ? `Joins in Level ${stageNumber(c.unlockLevel)}` : active ? 'Playing now' : info.atCheckpoint ? 'Switch' : 'Ready';
            return `<button class="char-card ${locked ? 'locked' : ''} ${active ? 'active' : ''} ${info.atCheckpoint ? 'open' : ''}" data-id="${id}" style="--c:${hex(c.color)};--n:${n}" ${locked ? 'aria-disabled="true"' : ''}>
              <span class="char-art">${portraitHTML(id)}<img class="char-hero" src="ui/heroes/${id}.webp" alt="" draggable="false" decoding="async" onerror="this.remove()"></span>
              ${this.touch ? '' : `<span class="char-key">${n + 1}</span>`}
              ${locked ? `<span class="char-lock">${paintedIcon('lock')}</span>` : info.lent.includes(id) ? '<span class="char-tag">Trial</span>' : ''}
              <span class="char-info">
                <span class="char-name">${c.name}</span>
                <span class="char-title">${c.title}</span>
                <span class="char-ab">${c.abilities.map((a) => `<span>${paintedIcon(ABILITY_ICON[a])}${ABILITIES[a].name}</span>`).join('')}</span>
                ${info.combat ? `<span class="char-weapon"><b>${WEAPONS[id].name}</b><span>${learnedSkills(id, info.combat.reached) || 'No combat skills yet'}</span></span>` : ''}
                <span class="char-unlock">${state}</span>
              </span>
            </button>`;
          }).join('')}
        </div>
        <section class="char-more" aria-label="More heroes, coming soon">
          <h3>More heroes <small>coming soon</small></h3>
          ${FUTURE_HEROES.map((h) => {
            const mine = info.recruited.includes(h.id);
            return `<button class="char-row" data-hero="${h.id}" style="--c:${h.color}">
              <img src="ui/heroes/${h.id}-face.webp" alt="" draggable="false" decoding="async" onerror="this.remove()">
              <span class="char-row-name"><b>${h.name}</b><span>${h.title}</span></span>
              <span class="char-price">${mine ? 'Yours' : h.rubies === null ? 'Story' : `${h.rubies}${paintedIcon('ruby')}`}</span>
            </button>`;
          }).join('')}
        </section>
        </div>
        <footer class="char-foot">
          <p class="char-msg" role="status">${msg}</p>
          ${info.combat?.upgrades.length ? `<p class="muted char-upgrades">Upgrades for every weapon: ${info.combat.upgrades.map((u) => UPGRADES[u].name).join(' · ')}</p>` : ''}
        </footer>
      </div>`;
    this.show(this.charSelect);
    const close = () => {
      this.hideCharacterSelect();
      onClose();
    };
    const pick = (id: CharacterId) => {
      const reason = onPick(id);
      if (reason === null) {
        close();
        return;
      }
      const m = this.charSelect.querySelector('.char-msg')!;
      m.textContent = reason;
      m.classList.remove('flash-warn');
      void (m as HTMLElement).offsetWidth;
      m.classList.add('flash-warn');
    };
    this.charSelect.querySelectorAll<HTMLButtonElement>('.char-card').forEach((b) => {
      b.addEventListener('click', () => pick(b.dataset.id as CharacterId));
    });
    this.charSelect.querySelectorAll<HTMLButtonElement>('.char-row').forEach((b) => {
      b.addEventListener('click', () => {
        this.menuH.onUiSound();
        const h = FUTURE_HEROES.find((x) => x.id === b.dataset.hero)!;
        this.charSelect.querySelector('.char-msg')!.textContent = futureHeroText(h, info.recruited.includes(h.id));
        this.charSelect.querySelectorAll('.char-row').forEach((x) => x.classList.toggle('on', x === b));
      });
    });
    this.charSelect.querySelector('[data-x="close"]')!.addEventListener('click', close);
    this.charKeys = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      // Esc / C close through the game's input (so the same press never also pauses)
      if (n >= 0) {
        e.preventDefault();
        pick(CHARACTER_ORDER[n]);
      }
    };
    window.addEventListener('keydown', this.charKeys);
    this.charSelect.querySelector<HTMLButtonElement>('.char-card.active')?.focus({ preventScroll: true });
  }
  hideCharacterSelect(): void {
    this.hide(this.charSelect);
    if (this.charKeys) window.removeEventListener('keydown', this.charKeys);
    this.charKeys = null;
  }

  /** Seconds ahead (+) or behind (-) the Past Self; null hides the line. */
  setPastSelf(lead: number | null): void {
    const el = this.pastText;
    const text = lead === null ? '' : `Past Self · ${Math.abs(lead).toFixed(1)} s ${lead >= 0 ? 'behind you' : 'ahead'}`;
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.toggle('hidden', lead === null);
    el.classList.toggle('losing', lead !== null && lead < 0);
  }

  showLevelComplete(
    levelName: string,
    seconds: number,
    shifts: number,
    extra: {
      echoUses: number; memories: [number, number]; relics: [number, number];
      logs?: [number, number]; shards?: [number, number]; rubies?: [number, number]; secrets?: [number, number];
      switches?: number; preview?: boolean;
      number?: number; chapter?: string; outro?: string; chapterEnding?: LoreEntry;
      nextLabel?: string; onNext?: () => void;
      missions?: MissionOutcome; reward?: LevelReward; onAgain?: () => void;
    },
    onContinue: () => void,
  ): void {
    const mm = Math.floor(seconds / 60);
    const ss = Math.floor(seconds % 60).toString().padStart(2, '0');
    const finds: [string, [number, number] | undefined][] = [
      ['Memory Fragments', extra.memories], ['Relics', extra.relics], ['Data Logs', extra.logs],
      ['Time Shards', extra.shards], ['Rubies', extra.rubies], ['Hidden Places', extra.secrets],
    ];
    const findIcon: Record<string, PaintedIcon> = {
      'Memory Fragments': 'memory', Relics: 'relic', 'Data Logs': 'log', 'Time Shards': 'shard', Rubies: 'ruby', 'Hidden Places': 'secret',
    };
    const findHtml = finds
      .filter(([, v]) => v && v[1] > 0)
      .map(([n, v]) => `<div>${paintedIcon(findIcon[n], 'find-ico')}<b>${v![0]}/${v![1]}</b><span>${n}</span></div>`)
      .join('');
    const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
    const m = extra.missions;
    const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
    const starHtml = m ? `
        <ul class="stars">${MISSIONS.map((x) => `
          <li class="${m.stars.includes(x.id) ? 'got' : ''}${m.fresh.includes(x.id) ? ' fresh' : ''}" data-star="${x.id}">
            <img src="${uiArt('star.webp')}" alt="${m.stars.includes(x.id) ? 'Earned' : 'Not earned'}" draggable="false"><b>${x.name}</b><span>${x.text}</span>
          </li>`).join('')}</ul>
        <p class="best">${m.newBest
          ? m.previousBest === null
            ? 'Your Past Self now remembers this run. Play again to race it.'
            : `New best time! ${(m.previousBest - m.best!).toFixed(1)} s faster than your Past Self.`
          : m.best !== null ? `Your Past Self's time: ${clock(m.best)}` : 'Play from the start to record your Past Self.'}</p>` : '';
    const r = extra.reward;
    const goal = r?.next ?? null;
    const from = goal ? BLADE_LIGHTS[BLADE_LIGHTS.indexOf(goal) - 1]?.shards ?? 0 : 0;
    const rewardHtml = r ? `
        <div class="reward" role="status">
          <span class="reward-sum">${paintedIcon('shard')}<b>+${r.total}</b> Time Shards</span>
          <span class="reward-lines">${r.lines.map((l) => `<span>${l.text} <b>+${l.shards}</b></span>`).join('')}</span>
          <span class="reward-goal" style="--c:${(r.won ?? goal)?.color ?? '#ffd27a'}">${r.won
            ? `<b class="reward-won">New: ${r.won.name} for every weapon!</b>`
            : goal ? `<i style="--k:${(r.after - from) / (goal.shards - from)}"></i><span>${goal.name} ${r.after}/${goal.shards}</span>` : `<span>All weapon lights earned · ${r.after}</span>`}</span>
        </div>` : '';
    const ending = extra.chapterEnding;
    const title = extra.preview ? 'Trials Complete' : ending && chapterForLevel(extra.number ?? 0)?.levels.at(-1) === extra.number ? 'Chapter Complete' : 'Level Complete';
    const sub = extra.number ? `Level ${extra.number} · ${levelName}` : levelName;
    const chapterNo = extra.number ? chapterForLevel(extra.number)?.id : undefined;
    const art = chapterNo && CHAPTER_ART[chapterNo] ? uiArt(CHAPTER_ART[chapterNo]) : '';
    this.complete.innerHTML = `
      <div class="panel modal complete ornate">
        ${art ? `<div class="complete-art" style="background-image:url('${art}')"></div>` : ''}
        <img class="complete-seal${art ? ' on-art' : ''}" src="${uiArt('seal-complete.png')}" alt="" draggable="false">
        <h2>${title}</h2>
        <p class="complete-name">${esc(sub)}</p>
        ${extra.chapter ? `<p class="muted complete-chapter">Chapter · ${esc(extra.chapter)}</p>` : ''}
        <div class="complete-cols"><div>
        ${starHtml}
        <div class="stats">
          <div><b>${mm}:${ss}</b><span>Time</span></div>
          <div><b>${shifts}</b><span>Time Shifts</span></div>
          <div><b>${extra.echoUses}</b><span>Echo Sight</span></div>
          ${extra.switches !== undefined ? `<div><b>${extra.switches}</b><span>Switches</span></div>` : ''}
        </div>
        <div class="stats finds">${findHtml}</div>
        </div><div class="complete-words">
        ${ending ? `<div class="chapter-ending"><div class="lore-kind">${esc(ending.title)}</div><p>${esc(ending.text)}</p></div>` : ''}
        <p class="muted">${extra.preview
          ? `Trials complete. Aerin, Kael and Nyra return to their own times. In the story they join in Levels ${stageNumber(3)}, ${stageNumber(6)} and ${stageNumber(10)}.`
          : esc(extra.outro ?? (extra.onNext ? 'The way ahead is open.' : 'The next chapter is still being built — your progress is saved.'))}</p>
        </div></div>
        ${rewardHtml}
        <div class="complete-actions">
          ${extra.onNext ? `<button class="btn btn-primary" data-x="next">${esc(extra.nextLabel ?? 'Next Level')}</button>` : ''}
          ${extra.onAgain ? '<button class="btn" data-x="again" aria-label="Race your Past Self">Race<span class="long"> your Past Self</span></button>' : ''}
          <button class="btn ${extra.onNext ? '' : 'btn-primary'}" data-x="go" aria-label="Return to Menu"><span class="long">Return to </span>Menu</button>
        </div>
      </div>`;
    this.show(this.complete);
    this.complete.querySelector('[data-x="go"]')!.addEventListener('click', () => {
      this.hide(this.complete);
      onContinue();
    });
    this.complete.querySelector('[data-x="again"]')?.addEventListener('click', () => {
      this.menuH.onUiSound();
      extra.onAgain!();
    });
    this.complete.querySelector('[data-x="next"]')?.addEventListener('click', () => {
      this.menuH.onUiSound();
      extra.onNext!();
    });
  }

  /** Show the road from the finished level to the next one. */
  playJourney(info: Omit<JourneyInfo, 'art'>): Promise<void> {
    const chapter = info.to !== null ? chapterForLevel(info.to)?.id : undefined;
    const art = chapter ? CHAPTER_ART[chapter] : undefined;
    return this.journey.play({ ...info, art: art && uiArt(art) });
  }

  /**
   * Level select across all eight chapters (spec §11). Built levels can be
   * played once unlocked; the rest are listed honestly as in development.
   */
  showChapters(chapters: ChapterProgress[], onPlay: (level: number) => void): void {
    const lvl = (l: ChapterProgress['levels'][number]) => {
      const p = l as LevelProgress;
      const total = Object.values(p.found).reduce((a, [f, t]) => [a[0] + f, a[1] + t], [0, 0]);
      const state = p.completed ? 'Completed' : p.unlocked ? 'Unlocked' : `Complete Level ${p.number - 1} first`;
      return `<button class="lvl-card ${p.completed ? 'done' : ''} ${p.unlocked ? '' : 'locked'}" data-lv="${p.number}" ${p.unlocked ? '' : 'aria-disabled="true"'}>
        <span class="lvl-n">${p.number}</span>
        <span class="lvl-name">${p.name}</span>
        <span class="lvl-state">${p.unlocked ? '' : paintedIcon('lock', 'sm')} ${state}</span>
        <span class="lvl-finds">Finds ${total[0]}/${total[1]} · Hidden ${p.secrets[0]}/${p.secrets[1]}</span>
      </button>`;
    };
    // what is not built yet is one honest card for each chapter, not a wall of empty ones
    const ahead = (levels: ChapterProgress['levels']) => {
      const off = levels.filter((l) => !l.built).map((l) => l.number);
      return off.length ? `<div class="lvl-card off"><span class="lvl-n">${off[0]}${off.length > 1 ? `–${off[off.length - 1]}` : ''}</span><span class="lvl-name">In development</span></div>` : '';
    };
    const last = Math.max(...chapters.flatMap((c) => c.levels.filter((l) => l.built).map((l) => l.number)));
    this.chapters.innerHTML = `
      <div class="panel modal wide chapters ornate">
        <h2>Chapters</h2>
        <div class="chapter-list">
          ${chapters.map((c) => `
            <section class="chapter ${c.built ? '' : 'unbuilt'} ${CHAPTER_ART[c.id] ? 'has-art' : ''}"${CHAPTER_ART[c.id] ? ` style="--ch-art:url('${uiArt(CHAPTER_ART[c.id])}')"` : ''}>
              <h3><span class="ch-n">Chapter ${c.id}</span> ${c.name}${c.completed ? ' <span class="ch-done">✓</span>' : ''}</h3>
              <div class="lvl-row">${c.levels.filter((l) => l.built).map(lvl).join('')}${ahead(c.levels)}</div>
            </section>`).join('')}
        </div>
        <p class="muted chapters-msg" role="status">Levels 1–${last} are playable. The later ones are shown so you can see the whole journey; they are not built yet.</p>
        <button class="btn btn-primary" data-x="close">Back</button>
      </div>`;
    this.show(this.chapters);
    this.chapters.querySelector('[data-x="close"]')!.addEventListener('click', () => this.hide(this.chapters));
    this.chapters.querySelectorAll<HTMLButtonElement>('.lvl-card[data-lv]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-disabled') === 'true') {
          const m = this.chapters.querySelector('.chapters-msg')!;
          m.textContent = `Level ${b.dataset.lv} unlocks when you complete Level ${Number(b.dataset.lv) - 1}.`;
          return;
        }
        this.menuH.onUiSound();
        this.hide(this.chapters);
        onPlay(Number(b.dataset.lv));
      });
    });
  }

  private openSettings(returnTo: HTMLElement): void {
    this.settingsReturn = returnTo;
    this.syncSettingsInputs();
    this.show(this.settingsPanel);
  }

  private syncSettingsInputs(): void {
    this.settingsPanel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-s]').forEach((el) => {
      const key = el.dataset.s as keyof Settings;
      if (!(key in this.settings)) return;
      const v = this.settings[key];
      if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(v);
      else el.value = String(v);
    });
  }

  private bindSettings(): void {
    this.settingsPanel.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-s]').forEach((el) => {
      const key = el.dataset.s!;
      if (key === 'close') {
        el.addEventListener('click', () => {
          this.hide(this.settingsPanel);
          if (this.settingsReturn) this.show(this.settingsReturn);
        });
        return;
      }
      el.addEventListener('input', () => {
        const s = this.settings as unknown as Record<string, unknown>;
        if (el instanceof HTMLInputElement && el.type === 'checkbox') s[key] = el.checked;
        else if (el instanceof HTMLInputElement && el.type === 'range') s[key] = parseFloat(el.value);
        else s[key] = el.value;
        this.menuH.onSettingsChange(this.settings);
      });
    });
  }

  private show(el: HTMLElement): void {
    el.classList.remove('hidden');
    this.syncModal();
  }
  private hide(el: HTMLElement): void {
    el.classList.add('hidden');
    this.syncModal();
  }
  /** Touch controls step aside while a modal panel is open, so they never cover its text or buttons. */
  private syncModal(): void {
    document.body.classList.toggle('ui-modal-open', this.isOverlayOpen());
  }
}
