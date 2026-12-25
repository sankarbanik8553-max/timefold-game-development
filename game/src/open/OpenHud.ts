import { paintedIcon } from '../ui/icons';
import { portraitHTML } from '../ui/portraits';
import type { Fold } from './fold';
import type { Goal, Guide } from './guide';
import { BRIDGE_ISLE, GARDEN, GATE, GOALS, HALF_SIZE, ISLES, LAND, PAVED, SKY_LIGHTS, SOLIDS, UNDER_GOAL, noise, pathMask, terrain, type World } from './land';
import { KEY_NAME, type Button, type OpenInput } from './OpenInput';
import { OPEN_WEAPONS, type OpenSim, type WeaponId } from './OpenSim';
import { PLACES } from './save';

const LINE = {
  attack: '<path d="M38 6l4 4-22 24-6 1 1-6z"/><path d="M10 28l10 10M13 35l-7 7"/>',
  spear: '<path d="M8 40L30 18"/><path d="M28 12l12-6-6 12-7 3z"/>',
  run: '<circle cx="29" cy="8" r="4"/><path d="M14 18l9-4 6 5-5 10 7 6-3 10M24 29l-5 7-11 1M29 19l4 5 7-1"/>',
  jump: '<circle cx="24" cy="9" r="4"/><path d="M12 12l8 7h8l8-7M20 19v10l-6 9M28 19v10l4 9M16 44h16"/>',
  dash: '<path d="M20 10l14 14-14 14M8 10l14 14L8 38"/><path d="M34 24h8"/>',
  up: '<path d="M24 40V10M12 22l12-12 12 12"/>',
  down: '<path d="M24 8v30M12 26l12 12 12-12"/>',
  guard: '<path d="M24 5l15 6v12c0 10-7 16-15 20C16 39 9 33 9 23V11z"/>',
  bag: '<path d="M12 18h24v22a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3zM18 18v-6a6 6 0 0 1 12 0v6M18 28h12v7H18z"/>',
  gear: '<circle cx="24" cy="24" r="7"/><path d="M24 6v7M24 35v7M6 24h7M35 24h7M11 11l5 5M32 32l5 5M37 11l-5 5M16 32l-5 5"/>',
  lock: '<circle cx="24" cy="24" r="13"/><path d="M24 4v10M24 34v10M4 24h10M34 24h10"/><circle cx="24" cy="24" r="2"/>',
  fold: '<path d="M5 14l12 7v18L5 32zM43 14l-12 7v18l12-7zM17 21h14M17 39h14"/><path d="M24 4v10M20 10l4 4 4-4"/>',
} as const;
const line = (n: keyof typeof LINE) => `<svg viewBox="0 0 48 48" aria-hidden="true">${LINE[n]}</svg>`;
const NAME: Record<Button, string> = { attack: 'Attack', jump: 'Jump', guard: 'Guard', dash: 'Dash', timeShift: 'Time Shift', sight: 'Echo Sight', fold: 'Fold', use: 'Use', lock: 'Lock on', run: 'Run' };
const ICON: Record<Button, string> = {
  attack: line('attack'), jump: line('jump'), guard: line('guard'), dash: line('dash'), fold: line('fold'), lock: line('lock'), run: line('run'),
  timeShift: paintedIcon('time-shift'), sight: paintedIcon('echo-sight'), use: paintedIcon('interact'),
};
const PLACE_NAME: Record<string, string> = { start: 'Start', plaza: 'Plaza', bridge: 'Broken bridge', isle: 'Bridge light', ring: 'Ring of stones', cliff: 'Below the cliff', garden: 'High garden', sky: 'Sky island', gate: 'Sky gate', under: 'The Underfold' };
/** A level names its own places. */
export const nameLevelPlaces = (n: Record<string, string>): void => { Object.assign(PLACE_NAME, n); };
export const placeName = (id: string): string => PLACE_NAME[id] ?? id;

export interface HudHandlers { onPause(): void; onTravel(id: string): void; onSheet(open: boolean): void; onSound(): void }
export interface HudFrame { yaw: number; touch: boolean; story?: boolean; goal: Goal; guide: Guide }

/** OPEN TEST PLACE: the approved control layout. Clear glass, small words, nothing in the middle of the picture. */
export class OpenHud {
  readonly root = document.createElement('div');
  private map: HTMLCanvasElement;
  private big: HTMLCanvasElement;
  private base: Record<World, HTMLCanvasElement>;
  private el = <T extends HTMLElement>(q: string) => this.root.querySelector<T>(q)!;
  private btn = {} as Record<Button, HTMLButtonElement>;
  private goalText: HTMLElement; private goalFar: HTMLElement;
  private stepNo: HTMLElement; private stepBar: HTMLElement; private helpText: HTMLElement; private lights: HTMLElement;
  private wayEl: HTMLElement; private wayFar: HTMLElement;
  private want: Button | null = null;
  private hp: HTMLElement; private hpText: HTMLElement; private energy: HTMLElement;
  private note: HTMLElement;
  private noteLeft = 0; private noteRank = 0;
  private hurt: HTMLElement;
  private sheet: 'map' | 'bag' | null = null;
  private z = 1;
  private wait = 0;
  private flying: boolean | null = null;
  private armed = true;

  constructor(parent: HTMLElement, private input: OpenInput, private h: HudHandlers) {
    const r = this.root;
    r.className = 'ohud hidden';
    const b = (n: Button) => `<button class="ob ob-${n}" data-b="${n}" aria-label="${NAME[n]}">${ICON[n]}<u class="ob-cd"></u><i>${NAME[n]}</i><kbd>${KEY_NAME[n]}</kbd></button>`;
    const w = (id: WeaponId, icon: string, key: string) => `<button class="ow" data-w="${id}">${icon}<i>${OPEN_WEAPONS[id].name}</i><kbd>${key}</kbd></button>`;
    r.innerHTML = `
      <div class="o-look"></div><div class="o-zone"></div>
      <div class="o-dot"></div><div class="o-hurt"></div>
      <button class="o-map" aria-label="Map"><canvas width="208" height="208"></canvas><i>Map</i></button>
      <div class="o-lights"><u>◆</u> <span></span></div>
      <div class="o-goal"><div><em></em><span></span> <b></b></div><strong></strong><p></p></div>
      <div class="o-way"><svg viewBox="0 0 48 48" aria-hidden="true"><path class="gem" d="M24 5l13 19-13 19-13-19z"/><path class="tip" d="M31 11l14 13-14 13"/></svg><b></b></div>
      <div class="o-note" role="status"></div>
      <div class="o-top"><button data-c="bag">${line('bag')}<i>Equipment</i></button><button data-c="pause">${line('gear')}<i>Settings</i></button></div>
      <div class="o-weapons">${w('blade', line('attack'), '1')}${w('spear', line('spear'), '2')}</div>
      <div class="o-stick"><div></div><i>Move any way</i></div>
      <div class="o-btns">${(['attack', 'jump', 'guard', 'dash', 'timeShift', 'sight', 'fold', 'use', 'lock', 'run'] as const).map(b).join('')}</div>
      <div class="o-life"><div class="o-face">${portraitHTML('aaron')}</div><div><span>Aaron <b></b></span><div class="o-bar"><u></u></div><div class="o-bar o-energy"><u></u></div></div></div>
      <div class="o-sheet hidden"><div class="panel modal o-panel"></div></div>`;
    parent.appendChild(r);
    this.map = this.el('.o-map canvas');
    this.big = document.createElement('canvas');
    this.big.width = this.big.height = 560;
    this.goalText = this.el('.o-goal span'); this.goalFar = this.el('.o-goal b');
    this.stepNo = this.el('.o-goal em'); this.stepBar = this.el('.o-goal p'); this.helpText = this.el('.o-goal strong'); this.lights = this.el('.o-lights span');
    this.wayEl = this.el('.o-way'); this.wayFar = this.el('.o-way b');
    this.hp = this.el('.o-life .o-bar u'); this.energy = this.el('.o-energy u'); this.hpText = this.el('.o-life b');
    this.note = this.el('.o-note'); this.hurt = this.el('.o-hurt');
    this.base = { aetheria: groundPicture(), underfold: terracePicture() };

    for (const e of r.querySelectorAll<HTMLButtonElement>('[data-b]')) {
      const n = e.dataset.b as Button;
      this.btn[n] = e;
      e.addEventListener('pointerdown', (p) => {
        p.preventDefault();
        e.setPointerCapture(p.pointerId);
        e.classList.add('on');
        if (n === 'run') { this.input.runLocked = !this.input.runLocked; return; }
        this.input.press(n, `touch${p.pointerId}`);
        if (n === 'attack' || n === 'guard') this.input.beginDrag(p);
      });
      e.addEventListener('pointermove', (p) => this.input.drag(p));
      for (const t of ['pointerup', 'pointercancel'] as const) e.addEventListener(t, (p) => { e.classList.remove('on'); this.input.release(n, `touch${p.pointerId}`); this.input.endDrag(p); });
    }
    for (const e of r.querySelectorAll<HTMLButtonElement>('[data-w]')) e.addEventListener('pointerdown', () => { this.input.weapon = e.dataset.w as WeaponId; });
    this.el('[data-c="bag"]').addEventListener('click', () => this.toggle('bag'));
    this.el('[data-c="pause"]').addEventListener('click', () => h.onPause());
    this.el('.o-map').addEventListener('click', () => this.toggle('map'));
    const stick = this.el('.o-stick'), knob = this.el('.o-stick div');
    input.bindTouch(this.el('.o-zone'), (x, y, on, ox, oy) => {
      stick.classList.toggle('on', on);
      stick.style.left = on ? `${ox / this.z - 62}px` : '';
      stick.style.top = on ? `${oy / this.z - 62}px` : '';
      stick.style.bottom = on ? 'auto' : '';
      knob.style.transform = `translate(${x / this.z}px, ${y / this.z}px)`;
    }, this.el('.o-look'));
    const fit = () => { this.z = Math.min(1.7, Math.max(0.78, Math.min(innerWidth / 960, innerHeight / 432))); r.style.setProperty('--oz', String(this.z)); };
    window.addEventListener('resize', fit);
    fit();
  }

  show(v: boolean): void { this.root.classList.toggle('hidden', !v); }
  get open(): 'map' | 'bag' | null { return this.sheet; }

  /** A few words above the hero's bar. `rank` 1 may not be pushed away by a lesser one. */
  say(text: string, seconds = 5, tone: 'info' | 'good' | 'warn' = 'info', rank = 0): void {
    if (this.noteLeft > 0.4 && rank < this.noteRank) return;
    this.note.textContent = text;
    this.note.dataset.tone = tone;
    this.noteLeft = seconds; this.noteRank = rank;
    this.note.classList.add('on');
  }
  /** A gem over the next task; off to the side, an arrow at the edge that points there. Drawn every frame. */
  way(at: { x: number; y: number; off: boolean; turn: number; far: number } | null): void {
    const e = this.wayEl;
    e.classList.toggle('on', at !== null);
    if (!at) return;
    e.classList.toggle('off', at.off);
    e.style.transform = `translate(${(at.x / this.z).toFixed(1)}px, ${(at.y / this.z).toFixed(1)}px)`;
    e.style.setProperty('--turn', `${at.turn.toFixed(2)}rad`);
    text(this.wayFar, `${Math.round(at.far)} m`);
  }
  hush(): void { this.noteLeft = 0; this.note.classList.remove('on'); }
  flashHurt(): void { this.hurt.classList.remove('on'); void this.hurt.offsetWidth; this.hurt.classList.add('on'); }

  // ---------------------------------------------------------------- map and equipment
  toggle(which: 'map' | 'bag' | null): void {
    if (which === 'bag' && !this.armed) return;
    const next = this.sheet === which ? null : which;
    if (next === this.sheet) return;
    this.h.onSound();
    this.sheet = next;
    this.el('.o-sheet').classList.toggle('hidden', !next);
    this.wait = 0;
    this.h.onSheet(next !== null);
  }

  fill(sim: OpenSim, touch: boolean): void {
    const box = this.el('.o-panel');
    const key = (b: Button) => (touch ? '' : ` <kbd>${KEY_NAME[b]}</kbd>`);
    if (this.sheet === 'bag') {
      const card = (id: WeaponId) => {
        const o = OPEN_WEAPONS[id], t = o.basic.windup + o.basic.active + o.basic.recover;
        return `<button class="o-card ${sim.weapon === id ? 'on' : ''}" data-e="${id}">${line(id === 'blade' ? 'attack' : 'spear')}<div><b>${o.name}</b>
          <span>Damage ${o.basic.damage} · Reach ${o.basic.range.toFixed(1)} m · ${(1 / t).toFixed(1)} blows a second</span><span>${id === 'blade' ? 'A wide sweep: hits everyone in front' : 'A long thrust: one line, twice the damage'}</span></div><em>${sim.weapon === id ? 'In hand' : 'Take'}</em></button>`;
      };
      const power = (b: Button, text: string) => `<li>${ICON[b]}<div><b>${NAME[b]}${key(b)}</b><span>${text}</span></div></li>`;
      box.innerHTML = `<h2>Equipment</h2><div class="o-cols"><div>${card('blade')}${card('spear')}</div>
        <ul>${power('fold', 'Look at a far place: the land folds and brings it here. Near a locked enemy: fold behind it.')}${power('timeShift', 'See and touch the same place long ago.')}${power('sight', 'Shows what is hidden, for a few seconds.')}</ul></div>
        <button class="btn btn-primary" data-x="close">Back</button>`;
      for (const e of box.querySelectorAll<HTMLButtonElement>('[data-e]')) e.addEventListener('click', () => { sim.weapon = e.dataset.e as WeaponId; this.h.onSound(); this.fill(sim, touch); });
    } else if (this.sheet === 'map') {
      box.innerHTML = `<h2>${sim.world === 'aetheria' ? 'Map' : 'Map of the Underfold'}</h2><div class="o-cols o-mapcols"><div class="o-big"></div><div><p>Go straight to a place</p><div class="o-places">${PLACES.map((p) => `<button class="btn" data-p="${p.id}">${placeName(p.id)}</button>`).join('')}</div>
        <p class="o-key"><span style="color:#ffc25a">◆</span> goal <span style="color:#ff6b7a">●</span> enemy <span style="color:#c9a2ff">○</span> gate</p></div></div><button class="btn btn-primary" data-x="close">Back</button>`;
      box.querySelector('.o-big')!.appendChild(this.big);
      for (const e of box.querySelectorAll<HTMLButtonElement>('[data-p]')) e.addEventListener('click', () => { this.toggle(null); this.h.onTravel(e.dataset.p!); });
    }
    box.querySelector('[data-x="close"]')?.addEventListener('click', () => this.toggle(null));
  }

  // ---------------------------------------------------------------- every frame
  update(dt: number, sim: OpenSim, f: HudFrame): void {
    if (this.noteLeft > 0 && (this.noteLeft -= dt) <= 0) this.note.classList.remove('on');
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.09;
    this.root.classList.toggle('keys', !f.touch);
    // what he does not have yet is not on the screen
    this.armed = sim.armed;
    for (const b of ['attack', 'guard', 'lock'] as const) this.btn[b].classList.toggle('gone', !sim.armed);
    for (const e of ['.o-weapons', '[data-c="bag"]']) this.el(e).classList.toggle('gone', !sim.armed);
    this.el('[data-w="spear"]').classList.toggle('gone', !sim.spear);
    for (const b of ['timeShift', 'fold', 'sight'] as const) this.btn[b].classList.toggle('gone', sim.locked(b) !== null);
    const fly = sim.mode === 'fly';
    if (fly !== this.flying) {
      this.flying = fly;
      const swap = (b: Button, icon: 'up' | 'down' | 'jump' | 'guard' | 'dash', name: string) => { this.btn[b].querySelector('svg')!.innerHTML = LINE[icon]; this.btn[b].querySelector('i')!.textContent = name; this.btn[b].setAttribute('aria-label', name); };
      swap('jump', fly ? 'up' : 'jump', fly ? 'Up' : 'Jump');
      swap('guard', fly ? 'down' : 'guard', fly ? 'Down' : 'Guard');
      swap('dash', 'dash', fly ? 'Boost' : 'Dash');
      for (const b of ['attack', 'fold'] as const) this.btn[b].classList.toggle('off', fly);
    }
    text(this.goalText, f.goal.text);
    const { guide } = f, n = guide.brief.steps.length;
    text(this.stepNo, guide.at < n ? `${guide.at + 1}/${n}` : '✓');
    if (this.stepBar.childElementCount !== n) this.stepBar.innerHTML = '<u></u>'.repeat(n);
    [...this.stepBar.children].forEach((u, i) => { u.className = i < guide.at ? 'did' : i === guide.at ? 'now' : ''; });
    text(this.helpText, guide.help((b) => (f.touch ? NAME[b] : `${NAME[b]} (${KEY_NAME[b]})`)));
    text(this.lights, `${guide.taken.size}/${guide.sparks.length}`);
    const want = guide.helping ? guide.goal.press! : null;
    if (want !== this.want) { if (this.want) this.btn[this.want].classList.remove('want'); if (want) this.btn[want].classList.add('want'); this.want = want; }
    text(this.goalFar, f.goal.at ? `${Math.round(Math.hypot(f.goal.at.x - sim.pos.x, f.goal.at.y - sim.pos.y, f.goal.at.z - sim.pos.z))} m` : '');
    const v = sim.vitality;
    text(this.hpText, `${Math.ceil(v.hp)} / ${v.max}`);
    this.hp.style.width = `${(v.hp / v.max) * 100}%`;
    this.hp.classList.toggle('low', v.hp < v.max * 0.3);
    this.energy.style.width = `${sim.energy}%`;
    const use = sim.target();
    this.btn.use.classList.toggle('off', !use);
    this.btn.use.classList.toggle('call', Boolean(use));
    this.btn.fold.classList.toggle('call', Boolean(sim.aim) || Boolean(sim.fold));
    this.btn.lock.classList.toggle('call', Boolean(sim.lock));
    this.btn.run.classList.toggle('call', this.input.runLocked);
    this.btn.timeShift.classList.toggle('call', sim.era === 'past');
    this.btn.timeShift.classList.toggle('off', sim.world === 'underfold');
    this.btn.sight.classList.toggle('call', sim.sight.active);
    this.btn.sight.style.setProperty('--cd', String(sim.sight.phase === 'ready' ? 1 : sim.sight.meter));
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-w]')) e.classList.toggle('on', e.dataset.w === sim.weapon);
    this.draw(this.map, sim, f, 40);
    if (this.sheet === 'map') this.draw(this.big, sim, f, 0);
  }

  /** `span` metres around the hero, or the whole land for 0. North is up. */
  private draw(c: HTMLCanvasElement, sim: OpenSim, f: HudFrame, span: number): void {
    const g = c.getContext('2d')!, S = c.width, half = S / 2, base = this.base[sim.world];
    const cx = span ? sim.pos.x : 0, cz = span ? sim.pos.z : sim.world === 'aetheria' ? -14 : -148, reach = span || (sim.world === 'aetheria' ? 104 : 60);
    const k = half / reach, off = sim.world === 'aetheria' ? 0 : -140;
    g.clearRect(0, 0, S, S);
    g.save();
    if (span) { g.beginPath(); g.arc(half, half, half - 3, 0, 7); g.clip(); }
    g.fillStyle = sim.world === 'aetheria' ? '#0a1a30cc' : '#3b2a6acc';
    g.fillRect(0, 0, S, S);
    g.globalAlpha = 0.85;
    g.drawImage(base, half + (-HALF_SIZE - cx) * k, half + (-HALF_SIZE + off - cz) * k, HALF_SIZE * 2 * k, HALF_SIZE * 2 * k);
    g.globalAlpha = 1;
    const px = S / 208 * (span ? 1 : 0.62);
    const put = (x: number, z: number, keep: boolean): [number, number] => {
      let dx = (x - cx) * k, dz = (z - cz) * k;
      const l = Math.hypot(dx, dz), max = half - 12;
      if (keep && l > max) { dx *= max / l; dz *= max / l; }
      return [half + dx, half + dz];
    };
    const dot = (at: [number, number], r: number, color: string, ring = false) => { g.beginPath(); g.arc(at[0], at[1], r * px, 0, 7); if (ring) { g.strokeStyle = color; g.lineWidth = 4 * px; g.stroke(); } else { g.fillStyle = color; g.fill(); } };
    const gem = (at: [number, number], r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.moveTo(at[0], at[1] - r * px); g.lineTo(at[0] + r * px * 0.8, at[1]); g.lineTo(at[0], at[1] + r * px); g.lineTo(at[0] - r * px * 0.8, at[1]); g.fill(); };
    if (sim.world === 'aetheria') {
      if (sim.skyOpen) for (const i of ISLES) dot(put(i.x, i.z, false), 8, '#d8f0ff88');
      if (f.story) { if (f.goal.at) gem(put(f.goal.at.x, f.goal.at.z, true), 11, '#ffc25a'); }
      else for (const o of GOALS) if (!sim.save.goals.includes(o.id)) gem(put(o.x, o.z, true), 11, '#ffc25a');
      if (sim.skyOpen) for (const l of SKY_LIGHTS) if (!sim.save.lights.includes(l.id)) gem(put(l.x, l.z, true), 10, '#ffc25a');
    } else if (!sim.save.done) gem(put(UNDER_GOAL.x, UNDER_GOAL.z, true), 11, '#ffc25a');
    if (sim.skyOpen || sim.world === 'underfold') dot(put(GATE.x, GATE.z, true), 7, '#c9a2ff', true);
    for (const e of sim.foes) if (!e.away && e.enemy.alive) { const p = put(e.pos.x, e.pos.z, false); if (Math.hypot(p[0] - half, p[1] - half) < half) dot(p, 6, '#ff5b6b'); }
    this.foldLine(g, sim.fold, put);
    // where the camera looks, and Aaron
    const me = put(sim.pos.x, sim.pos.z, false), a = -f.yaw - Math.PI / 2;
    g.fillStyle = '#7fe9f544'; g.beginPath(); g.moveTo(me[0], me[1]); g.arc(me[0], me[1], 74 * px, a - 0.5, a + 0.5); g.fill();
    g.translate(me[0], me[1]); g.rotate(Math.atan2(sim.fx, -sim.fz));
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -15 * px); g.lineTo(11 * px, 13 * px); g.lineTo(0, 7 * px); g.lineTo(-11 * px, 13 * px); g.fill();
    g.restore();
    if (span) { g.strokeStyle = '#7fe9f5'; g.lineWidth = 3; g.beginPath(); g.arc(half, half, half - 2, 0, 7); g.stroke(); }
  }
  private foldLine(g: CanvasRenderingContext2D, f: Fold | null, put: (x: number, z: number, keep: boolean) => [number, number]): void {
    if (!f || f.quick) return;
    g.strokeStyle = '#7ef6ff'; g.lineWidth = 4; g.setLineDash([8, 6]); g.beginPath();
    g.moveTo(...put(f.ox + f.dx * f.a, f.oz + f.dz * f.a, false)); g.lineTo(...put(f.ox + f.dx * f.b, f.oz + f.dz * f.b, false)); g.stroke(); g.setLineDash([]);
  }
}

const text = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };

function groundPicture(): HTMLCanvasElement {
  const n = HALF_SIZE * 2, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!, d = g.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i - HALF_SIZE + 0.5, z = j - HALF_SIZE + 0.5, y = terrain(x, z), o = (j * n + i) * 4, r = Math.hypot(x, z);
    const slope = (terrain(x + 1, z) - terrain(x - 1, z)) * 14 + (terrain(x, z + 1) - terrain(x, z - 1)) * 10;
    let col = y < -2 ? [16, 28, 52] : [58 + y * 4, 104 + y * 4, 78 + y * 3];
    if (y > -1 && (pathMask(x, z) > 0.4 || PAVED.some((p) => Math.hypot(x - p.x, z - p.z) < p.r) || LAND === 'open-place' && (Math.hypot(x - BRIDGE_ISLE.x, z - BRIDGE_ISLE.z) < 3 || Math.hypot(x - GARDEN.x, z - GARDEN.z) < 6))) col = [178, 164, 134];
    const s = -slope + noise(x * 0.4, z * 0.4) * 12;
    d.data[o] = col[0] + s; d.data[o + 1] = col[1] + s; d.data[o + 2] = col[2] + s; d.data[o + 3] = r > 88 ? Math.max(0, 255 - (r - 88) * 32) : 255;
  }
  g.putImageData(d, 0, 0);
  g.fillStyle = '#d8cba8';
  for (const s of SOLIDS) if (s.look === 'bridge' && s.era !== 'past') g.fillRect(s.x + HALF_SIZE - s.hx! - 0.08, s.z + HALF_SIZE - s.hz!, s.hx! * 2 + 0.16, s.hz! * 2);
  return c;
}
function terracePicture(): HTMLCanvasElement {
  const n = HALF_SIZE * 2, c = document.createElement('canvas');
  c.width = c.height = n * 2;
  const g = c.getContext('2d')!;
  g.scale(2, 2);
  for (const s of SOLIDS) if (s.world === 'underfold') { g.fillStyle = '#ffe9d2'; g.fillRect(s.x - s.hx! + HALF_SIZE, s.z - s.hz! + HALF_SIZE + 140, s.hx! * 2 - 0.1, s.hz! * 2 - 0.1); }
  return c;
}
