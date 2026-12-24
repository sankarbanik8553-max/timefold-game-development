import { AttackSystem } from '../combat/AttackSystem';
import { PlayerVitality } from '../combat/DamageSystem';
import { WEAPONS, type BasicAttack } from '../combat/WeaponManager';
import type { EnemyEvent } from '../enemies/EnemyAI';
import { EchoSight } from '../time/EchoSight';
import { aimFold, makeBlink, makeFold, FOLD_HOLD, type Fold, type FoldTarget } from './fold';
import { faceHero, makeFoe, stepFoes, strikes, wayTo, type Foe, type FoeContext } from './foes';
import {
  ARENA, BRIDGE_ISLE, COLUMN, FALL_Y, FINDS, GARDEN, GATE, GOALS, SKY_FLOOR, SKY_LIGHTS, UNDER_GOAL,
  around, clamp, groundAt, onStone, pushOut, steepness, terrain, setAge, type GoalId, type V3, type World,
} from './land';
import { PLACES, newOpenSave, type OpenSave } from './save';

export const BODY_R = 0.35, BODY_H = 1.6;
const WALK = 4.2, RUN = 7.6, FLY = 10, BOOST = 18, GRAVITY = -26, JUMP = 9.6, DASH_V = 17, DASH_T = 0.2;
export const COST = { fold: 30, dash: 18, block: 14 } as const;
/** One heart of the levels is this many points here. */
const HEART = 22;
const PERFECT = 0.25;

export type WeaponId = 'blade' | 'spear';
export interface OpenWeapon { name: string; basic: BasicAttack; /** Half the angle it sweeps. */ arc: number }
export const OPEN_WEAPONS: Record<WeaponId, OpenWeapon> = {
  blade: { name: 'Chrono Blade', basic: { ...WEAPONS.aaron.basic, range: 2.1 }, arc: 1.25 },
  spear: { name: 'Time Spear', basic: { ...WEAPONS.aaron.basic, windup: 0.16, active: 0.12, recover: 0.4, range: 3.6, damage: 2 }, arc: 0.3 },
};

export interface OpenInput {
  /** Stick, −1…1: right and forward as the camera sees them. */
  x: number; y: number;
  /** Where the camera looks (unit) and from where. */
  look: V3; eye: V3;
  run: boolean; jump: boolean; jumpHeld: boolean; down: boolean; dash: boolean; boost: boolean; guard: boolean;
  attack: boolean; fold: boolean; timeShift: boolean; sight: boolean; use: boolean; lock: boolean;
  weapon: WeaponId | null;
}
export const NO_INPUT: OpenInput = {
  x: 0, y: 0, look: { x: 0, y: 0, z: -1 }, eye: { x: 0, y: 3, z: 50 }, run: false, jump: false, jumpHeld: false, down: false, dash: false, boost: false,
  guard: false, attack: false, fold: false, timeShift: false, sight: false, use: false, lock: false, weapon: null,
};

export type OpenEvent =
  | { type: 'lit'; id: string }
  | { type: 'jump' | 'land' | 'dash' | 'takeOff' | 'swing' | 'perfect' | 'blocked' | 'respawn' | 'era' | 'sightOn' | 'sightOff' | 'skyOpen' | 'gateOpen' | 'done' }
  | { type: 'enemy'; event: EnemyEvent } | { type: 'hit'; foe: Foe; shell: boolean } | { type: 'beaten'; foe: Foe }
  | { type: 'hurt'; amount: number } | { type: 'deny'; text: string }
  | { type: 'fold'; quick: boolean } | { type: 'foldClosed' } | { type: 'unfold' } | { type: 'foldedAway'; count: number } | { type: 'seam' }
  | { type: 'goal'; id: string } | { type: 'light'; id: string } | { type: 'found'; id: string } | { type: 'crossed'; world: World }
  | { type: 'wave'; n: number } | { type: 'checkpoint'; id: string };

export interface UseTarget { kind: string; label: string }
interface Wave { at: number; kinds: string[] }
const WAVES: Wave[] = [{ at: 0, kinds: ['shadowling', 'shadowling', 'shadowling', 'thornCrawler'] }, { at: 1, kinds: ['shadowling', 'echoWisp', 'shadowling', 'crystalStalker', 'shadowling'] }];
const STRAYS = [['shadowling', 22, -18], ['shadowling', 25, -21], ['thornCrawler', 26, 3]] as const;

/** OPEN TEST PLACE as rules: the hero, the folds, the enemies, the goals and the sky. The view only shows this. */
export class OpenSim {
  /** Does he carry weapons here? */
  readonly armed: boolean = true;
  /** Has he found the Time Spear yet? */
  readonly spear: boolean = true;
  world: World = 'aetheria';
  /** Feet. */
  pos: V3 = { x: 0, y: 0, z: 0 };
  vel: V3 = { x: 0, y: 0, z: 0 };
  /** Where he faces on the ground (unit). */
  fx = 0; fz = -1;
  mode: 'walk' | 'fly' = 'walk';
  grounded = true;
  energy = 100;
  dashLeft = 0;
  guarding = false;
  era: 'present' | 'past' = 'present';
  fold: Fold | null = null;
  aim: FoldTarget | null = null;
  lock: Foe | null = null;
  weapon: WeaponId = 'blade';
  readonly sight = new EchoSight();
  readonly vitality = new PlayerVitality(200);
  readonly attack = new AttackSystem();
  foes: Foe[] = [];
  save: OpenSave = newOpenSave();
  wave = -1;
  time = 0;
  falls = 0;
  private struck = new Set<Foe>();
  private coyote = 0;
  private buffer = 0;
  private airDash = true;
  private guardFor = 0;
  private lunge = 0;
  private eraWait = 0;
  private rest = 0;
  private safe: V3 = { x: 0, y: 0, z: 0 };
  private safeWait = 0;
  private aimWait = 0;
  private crossedSeam = false;
  private denyWait = 0;

  constructor(save: OpenSave = newOpenSave()) { this.sight.unlocked = true; this.load(save); }

  /** A hook for levels: may this power be used yet? A text says why not. */
  locked(_power: 'timeShift' | 'fold' | 'sight'): string | null { return null; }
  /** Enemies that are here from the start. */
  protected strays(): readonly (readonly [string, number, number])[] { return STRAYS; }
  /** Would a stone that stands only in the other age appear around the hero? */
  private wouldTrap(): boolean {
    const to = this.era === 'past' ? 'present' : 'past', p = this.pos;
    return around(this.world, p.x, p.z).some((s) => s.era === to && p.y + 1.5 > s.y0 && p.y + 0.3 < s.y1
      && (s.hx !== undefined ? Math.abs(p.x - s.x) < s.hx + BODY_R && Math.abs(p.z - s.z) < s.hz! + BODY_R : Math.hypot(p.x - s.x, p.z - s.z) < s.r + BODY_R));
  }

  load(save: OpenSave): void { this.save = save; this.placeAt(save.checkpoint); }

  get skyOpen(): boolean { return this.save.goals.length === GOALS.length; }
  get gateOpen(): boolean { return this.save.lights.length === SKY_LIGHTS.length; }
  get fighting(): boolean { return this.foes.some((f) => !f.away && f.enemy.alive && !['idle', 'patrol'].includes(f.enemy.state)); }

  /** Stand at a waystone, whole again. */
  placeAt(id: string): void {
    const p = PLACES.find((c) => c.id === id) ?? PLACES[0];
    this.world = p.world;
    this.pos = { x: p.x, y: groundAt(p.world, p.x, p.z, p.y + 1), z: p.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.fx = p.fx; this.fz = p.fz;
    this.safe = { ...this.pos };
    this.mode = 'walk'; this.grounded = true; this.dashLeft = 0; this.energy = 100;
    this.fold = null; this.lock = null; this.aim = null; this.setEra('present');
    this.vitality.reset(); this.sight.reset(); this.attack.reset();
    this.wave = -1;
    this.foes = this.world === 'aetheria' ? this.strays().map(([k, x, z]) => makeFoe(k, x, z, groundAt('aetheria', x, z), 'stray')) : [];
  }

  private context(): FoeContext { return { world: this.world, hero: this.pos, alive: this.vitality.alive, fold: this.fold, sight: this.sight.active, era: this.era }; }

  step(dt: number, inp: OpenInput): OpenEvent[] {
    const ev: OpenEvent[] = [];
    this.time += dt;
    this.vitality.tick(dt);
    this.eraWait = Math.max(0, this.eraWait - dt);
    this.denyWait = Math.max(0, this.denyWait - dt);
    if (inp.weapon && (inp.weapon !== 'spear' || this.spear)) this.weapon = inp.weapon;
    this.powers(dt, inp, ev);
    this.stepFold(dt, inp, ev);
    this.stepLock(inp);
    this.fight(dt, inp, ev);
    const was = { ...this.pos };
    if (this.mode === 'fly') this.fly(dt, inp, ev); else this.walk(dt, inp, ev);
    this.cross(was, ev);
    this.rest += dt;
    const spend = this.guarding || this.dashLeft > 0;
    if (!spend && !(this.mode === 'fly' && inp.boost)) this.energy = Math.min(100, this.energy + dt * (this.rest > 0.5 ? 26 : 8));
    this.enemies(dt, ev);
    this.places(inp, ev);
    return ev;
  }

  private spend(n: number): boolean {
    if (this.energy < n) return false;
    this.energy -= n; this.rest = 0;
    return true;
  }
  protected deny(text: string, ev: OpenEvent[]): void { if (this.denyWait <= 0) { this.denyWait = 0.6; ev.push({ type: 'deny', text }); } }

  // ---------------------------------------------------------------- powers
  private powers(dt: number, inp: OpenInput, ev: OpenEvent[]): void {
    const shut = (inp.sight && this.locked('sight')) || (inp.timeShift && this.locked('timeShift')) || (inp.fold && this.locked('fold'));
    if (shut) { this.deny(shut, ev); return; }
    if (inp.sight) {
      const on = this.sight.active, r = this.sight.toggle();
      if (r.ok) ev.push({ type: on ? 'sightOff' : 'sightOn' }); else this.deny(r.reason ?? '', ev);
    }
    const saw = this.sight.active;
    this.sight.update(dt);
    if (saw && !this.sight.active) ev.push({ type: 'sightOff' });
    if (inp.timeShift && this.eraWait <= 0) {
      if (this.world === 'underfold') this.deny('Nothing here ever had a past', ev);
      else if (this.wouldTrap()) this.deny('Something stands here in the other age. Step aside first', ev);
      else { this.setEra(this.era === 'past' ? 'present' : 'past'); this.eraWait = 0.7; ev.push({ type: 'era' }); }
    }
  }

  private setEra(e: 'past' | 'present'): void { this.era = e; setAge(e); }

  private stepFold(dt: number, inp: OpenInput, ev: OpenEvent[]): void {
    if (this.locked('fold')) { this.aim = null; return; }
    if (this.fold) {
      const f = this.fold, was = f.closed;
      if (!f.update(dt)) return this.endFold();
      if (!was && f.closed) {
        ev.push({ type: 'foldClosed' });
        if (f.quick) {
          const s = f.b + 0.05 - f.s(this.pos);
          this.pos.x += f.dx * s; this.pos.z += f.dz * s; this.pos.y += f.dy;
          pushOut(this.world, this.pos, BODY_R, BODY_H);
          if (this.lock) { const w = wayTo(null, this.pos, this.lock.pos); this.turnTo(w.x, w.z); } else this.turnTo(-f.dx, -f.dz);
          ev.push({ type: 'seam' });
          f.open();
        }
      }
      const away = Math.abs(f.s(this.pos) - (f.side(this.pos) === 'far' ? f.b : f.a));
      if (f.dir > 0 && f.closed && ((this.crossedSeam && away > 4.5) || f.held > FOLD_HOLD || (inp.fold && f.held > 0.15) || this.mode === 'fly')) { f.open(); ev.push({ type: 'unfold' }); }
      this.aim = null;
      return;
    }
    if (this.mode === 'fly') { this.aim = null; if (inp.fold) this.deny('Land first, then fold', ev); return; }
    this.aimWait -= dt;
    if (this.aimWait <= 0 || inp.fold) {
      this.aimWait = 0.07;
      this.aim = aimFold(this.world, inp.eye, inp.look, this.pos);
    }
    if (!inp.fold) return;
    const near = this.lock && !this.lock.away ? wayTo(null, this.pos, this.lock.pos) : null;
    const close = near && Math.hypot(near.x, near.z) < 12;
    if (!this.grounded) return this.deny('Fold from firm ground', ev);
    if (!close && !this.aim) return this.deny('Look at a farther place to fold it here', ev);
    if (this.energy < COST.fold) return this.deny('Not enough energy to fold', ev);
    const f = close ? makeBlink(this.world, this.pos, this.lock!.pos) : makeFold(this.world, this.pos, this.aim!);
    if (!f) return this.deny('The land will not fold there', ev);
    this.spend(COST.fold);
    this.fold = f;
    this.crossedSeam = false;
    this.aim = null;
    ev.push({ type: 'fold', quick: f.quick });
    let count = 0;
    for (const e of this.foes) if (e.enemy.alive && f.side(e.pos) === 'strip') { e.away = true; count++; }
    if (count && !f.quick) ev.push({ type: 'foldedAway', count });
  }

  /** The land lies flat again: whoever was rolled up with it is dizzy. */
  private endFold(): void {
    for (const f of this.foes) {
      if (!f.away) continue;
      f.away = false;
      f.enemy.knock(1, 0);
      f.enemy.delayAttack(1.6);
    }
    this.fold = null;
  }

  // ---------------------------------------------------------------- fighting
  private turnTo(x: number, z: number): void { const l = Math.hypot(x, z); if (l > 0.01) { this.fx = x / l; this.fz = z / l; } }

  private stepLock(inp: OpenInput): void {
    const l = this.lock;
    if (l && (!l.enemy.alive || !this.foes.includes(l) || Math.hypot(l.pos.x - this.pos.x, l.pos.z - this.pos.z) > 26)) this.lock = null;
    if (!inp.lock) return;
    const was = this.lock;
    const list = this.foes.filter((f) => f.enemy.alive && !f.away).map((f) => {
      const w = wayTo(this.fold, this.pos, f.pos), d = Math.hypot(w.x, w.z);
      const front = d > 0.01 ? (w.x * inp.look.x + w.z * inp.look.z) / d / (Math.hypot(inp.look.x, inp.look.z) || 1) : 1;
      return { f, d, rank: d * (1.6 - front) };
    }).filter((o) => o.d < 20).sort((a, b) => a.rank - b.rank);
    // again: the next one, and after the last none
    if (!was) this.lock = list[0]?.f ?? null;
    else { const i = list.findIndex((o) => o.f === was); this.lock = list[i + 1]?.f ?? null; }
  }

  private nearest(reach: number): Foe | null {
    let best: Foe | null = null, bd = reach;
    for (const f of this.foes) {
      if (!f.enemy.alive || f.away) continue;
      const w = wayTo(this.fold, this.pos, f.pos), d = Math.hypot(w.x, w.z) - f.enemy.cfg.halfWidth;
      if (d < bd && Math.abs(w.y) < 2.5) { bd = d; best = f; }
    }
    return best;
  }

  private fight(dt: number, inp: OpenInput, ev: OpenEvent[]): void {
    const w = OPEN_WEAPONS[this.weapon];
    const can = this.armed && this.mode === 'walk' && !(this.fold?.quick);
    const wasGuard = this.guarding;
    this.guarding = can && inp.guard && this.energy > 1 && this.dashLeft <= 0;
    this.guardFor = this.guarding ? (wasGuard ? this.guardFor + dt : 0) : 0;
    if (this.guarding) { this.energy = Math.max(0, this.energy - dt * 7); this.rest = 0; }
    this.attack.update(dt);
    if (can && inp.attack && !this.guarding && this.attack.start(w.basic, 1)) {
      this.struck.clear();
      // the blow goes to whom you mean: the locked one, or the nearest within a step
      const t = this.lock && !this.lock.away ? this.lock : this.nearest(w.basic.range + 1.8);
      if (t) {
        const p = wayTo(this.fold, this.pos, t.pos), d = Math.hypot(p.x, p.z);
        if (d < w.basic.range + 6) this.turnTo(p.x, p.z);
        this.lunge = d < w.basic.range + 2.4 ? clamp((d - 1.15) / 0.18, 0, 11) : 0;
      } else this.lunge = 0;
      ev.push({ type: 'swing' });
    }
    if (this.attack.phase !== 'active') return;
    for (const f of this.foes) {
      const e = f.enemy;
      if (f.away || this.struck.has(f) || !e.vulnerable) continue;
      const p = wayTo(this.fold, this.pos, f.pos), d = Math.hypot(p.x, p.z);
      if (d - e.cfg.halfWidth > w.basic.range || p.y > 2 || p.y + e.hover + e.cfg.height < -0.4) continue;
      const cos = d > 0.01 ? (p.x * this.fx + p.z * this.fz) / d : 1;
      if (cos < Math.cos(w.arc) && d > 1) continue;
      this.struck.add(f);
      if (!e.fsm || e.state !== 'attack') faceHero(f, { x: -p.x, y: 0, z: -p.z });
      e.facing = 1;
      if (e.shielded) { ev.push({ type: 'hit', foe: f, shell: true }); continue; }
      if (e.hit(w.basic.damage, 1) > 0) {
        e.delayAttack(WEAPONS.aaron.specialEffect.delayAttack ?? 0);
        ev.push({ type: 'hit', foe: f, shell: false });
        if (!e.alive) ev.push({ type: 'beaten', foe: f });
      }
    }
  }

  private enemies(dt: number, ev: OpenEvent[]): void {
    const c = this.context(), list: EnemyEvent[] = [];
    stepFoes(this.foes, dt, c, list);
    for (const event of list) ev.push({ type: 'enemy', event });
    for (const f of this.foes) {
      if (!strikes(f, c) || this.dashLeft > 0) continue;
      f.enemy.landed = true;
      const w = wayTo(this.fold, this.pos, f.pos), d = Math.hypot(w.x, w.z) || 1;
      const front = (w.x * this.fx + w.z * this.fz) / d > 0.1;
      if (this.guarding && front) {
        if (this.guardFor < PERFECT) { f.enemy.knock(-1, 5); f.enemy.delayAttack(1.8); ev.push({ type: 'perfect' }); continue; }
        this.energy = Math.max(0, this.energy - COST.block);
        ev.push({ type: 'blocked' });
        continue;
      }
      const dealt = this.vitality.hurt(f.enemy.cfg.attack.damage * HEART);
      if (!dealt) continue;
      this.vel.x -= (w.x / d) * 5; this.vel.z -= (w.z / d) * 5;
      ev.push({ type: 'hurt', amount: dealt });
      if (!this.vitality.alive) return this.fall(ev, true);
    }
    this.foes = this.foes.filter((f) => !f.enemy.finished);
  }

  // ---------------------------------------------------------------- moving
  private wish(inp: OpenInput): V3 {
    const l = Math.hypot(inp.look.x, inp.look.z) || 1, lx = inp.look.x / l, lz = inp.look.z / l;
    const m = Math.min(1, Math.hypot(inp.x, inp.y)) / (Math.hypot(inp.x, inp.y) || 1);
    return { x: (lx * inp.y - lz * inp.x) * m, y: 0, z: (lz * inp.y + lx * inp.x) * m };
  }

  private walk(dt: number, inp: OpenInput, ev: OpenEvent[]): void {
    const v = this.vel, p = this.pos, w = this.wish(inp), size = Math.hypot(w.x, w.z);
    const busy = this.attack.phase === 'windup' || this.attack.phase === 'active';
    if (this.fold?.quick) { v.x = v.z = 0; }
    else if (this.dashLeft > 0) {
      this.dashLeft -= dt;
      // the push ends with the dash; it does not carry him on through the air
      if (this.dashLeft <= 0) { const l = Math.hypot(v.x, v.z); if (l > RUN) { v.x *= RUN / l; v.z *= RUN / l; } }
    }
    else {
      const top = this.guarding ? 2 : busy ? 1.5 : inp.run ? RUN : WALK;
      const k = 1 - Math.exp(-(this.grounded ? 14 : 4) * dt);
      v.x += (w.x * top - v.x) * k; v.z += (w.z * top - v.z) * k;
      if (busy && this.lunge > 0) { v.x = this.fx * this.lunge; v.z = this.fz * this.lunge; }
      if (size > 0.15 && !busy) {
        if (this.lock && this.guarding) { const t = wayTo(this.fold, p, this.lock.pos); this.turnTo(t.x, t.z); }
        else this.turnTo(w.x, w.z);
      }
    }
    if (inp.dash && this.dashLeft <= 0 && !this.fold?.quick && (this.grounded || this.airDash)) {
      if (this.spend(COST.dash)) {
        const dx = size > 0.15 ? w.x / size : this.fx, dz = size > 0.15 ? w.z / size : this.fz;
        v.x = dx * DASH_V; v.z = dz * DASH_V; v.y = Math.max(0, v.y * 0.2);
        this.turnTo(dx, dz);
        this.dashLeft = DASH_T; this.airDash = this.grounded;
        ev.push({ type: 'dash' });
      } else this.deny('Not enough energy to dash', ev);
    }
    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    this.buffer = inp.jump ? 0.13 : this.buffer - dt;
    const high = this.world === 'underfold' || p.y > SKY_FLOOR + 5;
    if (this.buffer > 0 && this.coyote > 0 && !this.fold?.quick) {
      v.y = JUMP; this.buffer = this.coyote = 0; this.grounded = false;
      ev.push({ type: 'jump' });
    } else if (high && !this.grounded && (inp.jump || v.y < -5 || (inp.jumpHeld && v.y < 3))) return this.takeOff(ev);
    if (this.dashLeft <= 0) v.y += GRAVITY * dt * (v.y > 0 && !inp.jumpHeld ? 1.7 : 1);
    // coming down from the sky the scarf carries him: no hard fall
    if (this.feather) v.y = Math.max(v.y, -5);

    // in the column of light gravity is folded away
    if (this.world === 'aetheria' && this.skyOpen && Math.hypot(p.x - COLUMN.x, p.z - COLUMN.z) < COLUMN.r && p.y < 20) { v.y = 9; this.takeOff(ev); return; }

    const was = { x: p.x, z: p.z }, y0 = p.y;
    p.x += v.x * dt; p.z += v.z * dt;
    if (this.fold?.step(was, p)) { this.crossedSeam = true; ev.push({ type: 'seam' }); }
    pushOut(this.world, p, BODY_R, BODY_H);
    const base = this.crossedSeam && Math.abs(p.y - y0) > 0.01 ? p.y : y0;
    let g = groundAt(this.world, p.x, p.z, base);
    // too steep to walk up: slide along the foot of it
    if (this.world === 'aetheria' && g > base + 0.02 && g - base > Math.max(0.03, Math.hypot(p.x - was.x, p.z - was.z) * 1.25) && steepness(p.x, p.z) > 1.15 && Math.hypot(p.x - was.x, p.z - was.z) < 2) {
      p.x = was.x; p.z = was.z; g = groundAt(this.world, p.x, p.z, base);
    }
    p.y += v.y * dt;
    if (p.y <= g || (this.grounded && v.y <= 0 && p.y - g < 0.4)) {
      if (!this.grounded && v.y < -4) ev.push({ type: 'land' });
      p.y = g; v.y = Math.max(0, v.y);
      // rock this steep holds no foot: he slides down it and cannot jump off it
      const sx = (terrain(p.x + 0.15, p.z) - terrain(p.x - 0.15, p.z)) / 0.3, sz = (terrain(p.x, p.z + 0.15) - terrain(p.x, p.z - 0.15)) / 0.3, slope = Math.hypot(sx, sz);
      if (this.world === 'aetheria' && slope > 1.5 && Math.abs(g - terrain(p.x, p.z)) < 0.02 && !onStone(this.world, p.x, p.z, g)) {
        p.x -= (sx / slope) * 5 * dt; p.z -= (sz / slope) * 5 * dt;
        p.y = groundAt(this.world, p.x, p.z, p.y); v.y = -5;
        this.grounded = false;
      } else if (v.y === 0) { this.grounded = true; this.airDash = true; this.feather = false; }
    } else this.grounded = false;
    this.safeWait -= dt;
    if (this.grounded && this.safeWait <= 0 && !this.fold && !around(this.world, p.x, p.z).some((s) => (s.era || s.fleeting) && Math.abs(p.y - s.y1) < 0.05) && (this.world !== 'aetheria' || steepness(p.x, p.z) < 0.8 || p.y > 9)) { this.safe = { ...p }; this.safeWait = 0.6; }
    if (p.y < FALL_Y) this.fall(ev, false);
  }
  private feather = false;

  private takeOff(ev: OpenEvent[]): void {
    this.mode = 'fly'; this.grounded = false; this.vel.y = Math.max(this.vel.y, 5);
    this.guarding = false; this.dashLeft = 0;
    ev.push({ type: 'takeOff' });
  }

  private fly(dt: number, inp: OpenInput, ev: OpenEvent[]): void {
    const v = this.vel, p = this.pos;
    const boost = inp.boost && this.energy > 1 && (Math.abs(inp.x) + Math.abs(inp.y) > 0.1 || inp.jumpHeld);
    if (boost) { this.energy = Math.max(0, this.energy - dt * 13); this.rest = 0; }
    const top = boost ? BOOST : FLY, w = this.wish(inp);
    // forward goes where you look, so any direction in the air is one thumb
    const rise = clamp(inp.look.y * 1.5 * inp.y, -1, 1) + (inp.jumpHeld ? 0.85 : 0) - (inp.down ? 0.85 : 0);
    const lift = this.world === 'aetheria' && this.skyOpen && p.y < 30 && Math.hypot(p.x - COLUMN.x, p.z - COLUMN.z) < COLUMN.r + 1;
    const k = 1 - Math.exp(-3.6 * dt);
    v.x += (w.x * top - v.x) * k; v.z += (w.z * top - v.z) * k; v.y += (clamp(rise, -1, 1) * top - v.y) * k;
    if (lift) v.y = Math.max(v.y, 11);
    if (Math.hypot(v.x, v.z) > 1.2) this.turnTo(v.x, v.z);
    const y0 = p.y, g0 = groundAt(this.world, p.x, p.z, p.y);
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    // the open sky ends softly
    const r = Math.hypot(p.x, p.z + (this.world === 'underfold' ? 140 : 25)), far = this.world === 'underfold' ? 84 : 92;
    if (r > far) { const s = far / r; p.x *= s; p.z = (p.z + (this.world === 'underfold' ? 140 : 25)) * s - (this.world === 'underfold' ? 140 : 25); }
    p.y = Math.min(p.y, 78);
    if (this.world === 'underfold' && p.y < 36) { p.y = 36; v.y = Math.max(0, v.y); }
    // heads under islands, feet on top of them
    for (const s of around(this.world, p.x, p.z)) {
      const inside = s.hx !== undefined ? Math.abs(p.x - s.x) < s.hx && Math.abs(p.z - s.z) < s.hz! : Math.hypot(p.x - s.x, p.z - s.z) < s.r;
      if (inside && y0 + BODY_H <= s.y0 + 0.4 && p.y + BODY_H > s.y0) { p.y = s.y0 - BODY_H; v.y = Math.min(0, v.y); }
    }
    pushOut(this.world, p, BODY_R, BODY_H, 0.6);
    const g = Math.max(groundAt(this.world, p.x, p.z, Math.max(p.y, y0)), -1e9);
    if (p.y <= g + 0.02 && v.y <= 0.5) {
      p.y = g; v.y = 0; this.mode = 'walk'; this.grounded = true; ev.push({ type: 'land' });
      return;
    }
    if (g0 > -1e9 && this.world === 'aetheria' && p.y < SKY_FLOOR && !lift && v.y < 4) { this.mode = 'walk'; this.feather = true; this.grounded = false; }
  }

  /** The gate: the same spot in the other world. */
  private cross(was: V3, ev: OpenEvent[]): void {
    const p = this.pos;
    if ((was.z - GATE.z) * (p.z - GATE.z) > 0 || Math.abs(p.z - was.z) > 3 || was.z === p.z) return;
    if (Math.hypot(p.x - GATE.x, p.y + 0.8 - GATE.y) > GATE.r) return;
    if (!this.gateOpen) { p.z = was.z; this.vel.z = 0; this.deny('The gate is still closed: wake the three lights of the sky', ev); return; }
    this.world = this.world === 'aetheria' ? 'underfold' : 'aetheria';
    this.setEra('present');
    this.fold = null; this.lock = null;
    this.foes = [];
    ev.push({ type: 'crossed', world: this.world });
  }

  private fall(ev: OpenEvent[], down: boolean): void {
    this.falls++;
    if (!down) {
      this.vitality.hp = Math.max(1, this.vitality.hp - 20);
      this.fold = null;
      for (const f of this.foes) f.away = false;
      this.pos = { ...this.safe }; this.vel = { x: 0, y: 0, z: 0 };
      this.grounded = true; this.dashLeft = 0;
    } else this.placeAt(this.save.checkpoint);
    ev.push({ type: 'respawn' });
  }

  // ---------------------------------------------------------------- goals and finds
  /** What the Use button would do here. */
  target(): UseTarget | null {
    if (this.world !== 'aetheria') return null;
    const at = (x: number, z: number, y: number) => Math.hypot(this.pos.x - x, this.pos.z - z) < 2.8 && Math.abs(this.pos.y - y) < 2;
    if (!this.save.goals.includes('bridge') && at(BRIDGE_ISLE.x, BRIDGE_ISLE.z, 0)) return { kind: 'bridge', label: 'Wake the light' };
    if (!this.save.goals.includes('garden') && at(GARDEN.x + 0.5, GARDEN.z, GARDEN.top)) return { kind: 'garden', label: this.era === 'past' ? 'Wake the light' : 'Touch the sleeping light' };
    return null;
  }

  protected goal(id: GoalId, ev: OpenEvent[]): void {
    if (this.save.goals.includes(id)) return;
    this.save.goals.push(id);
    ev.push({ type: 'goal', id });
    if (this.skyOpen) ev.push({ type: 'skyOpen' });
  }

  protected places(inp: OpenInput, ev: OpenEvent[]): void {
    const p = this.pos;
    if (inp.use) {
      const t = this.target();
      if (t?.kind === 'garden' && this.era !== 'past') this.deny('It sleeps now. Long ago it shone: try Time Shift', ev);
      else if (t) this.goal(t.kind as GoalId, ev);
    }
    if (this.world === 'aetheria') {
      this.ring(ev);
      for (const l of SKY_LIGHTS) if (!this.save.lights.includes(l.id) && Math.hypot(p.x - l.x, p.y + 0.8 - l.y, p.z - l.z) < 2.6) {
        this.save.lights.push(l.id);
        ev.push({ type: 'light', id: l.id });
        if (this.gateOpen) ev.push({ type: 'gateOpen' });
      }
    } else if (!this.save.done && Math.hypot(p.x - UNDER_GOAL.x, p.y + 0.8 - UNDER_GOAL.y, p.z - UNDER_GOAL.z) < 3) { this.save.done = true; ev.push({ type: 'done' }); }
    this.findAndRest(ev);
  }

  /** Things to pick up, and waystones. */
  protected findAndRest(ev: OpenEvent[]): void {
    const p = this.pos;
    for (const f of FINDS) {
      if (f.world !== this.world || this.save.got.includes(f.id) || (f.hidden && !this.sight.active) || (f.era && f.era !== this.era)) continue;
      if (Math.hypot(p.x - f.x, p.y + 0.8 - f.y, p.z - f.z) < 1.5) { this.save.got.push(f.id); ev.push({ type: 'found', id: f.id }); }
    }
    if (this.grounded && !this.fold) for (const c of PLACES) if (c.world === this.world && c.id !== this.save.checkpoint && Math.hypot(p.x - c.x, p.z - c.z) < 3 && Math.abs(p.y - c.y) < 2) {
      this.save.checkpoint = c.id;
      ev.push({ type: 'checkpoint', id: c.id });
    }
  }

  /** The ring of stones: two waves, from all sides at once. */
  private ring(ev: OpenEvent[]): void {
    if (this.save.goals.includes('ring')) return;
    const inside = Math.hypot(this.pos.x - ARENA.x, this.pos.z - ARENA.z);
    const left = this.foes.filter((f) => f.group === 'ring' && f.enemy.alive).length;
    if (this.wave < 0 ? inside < 7.5 : left === 0) {
      this.wave++;
      const w = WAVES[this.wave];
      if (!w) return this.goal('ring', ev);
      w.kinds.forEach((k, i) => {
        const a = (i / w.kinds.length) * Math.PI * 2 + this.wave, x = ARENA.x + Math.cos(a) * 9.5, z = ARENA.z + Math.sin(a) * 9.5;
        const f = makeFoe(k, x, z, groundAt('aetheria', x, z), 'ring');
        f.slot = a;
        this.foes.push(f);
      });
      ev.push({ type: 'wave', n: this.wave + 1 });
    }
  }
}
