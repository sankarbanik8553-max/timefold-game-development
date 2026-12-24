import { Enemy, type EnemyEvent, type GroundProbe } from '../enemies/EnemyAI';
import { getEnemy } from '../enemies/EnemyRegistry';
import { scaledEnemy } from '../enemies/threat';
import type { Fold } from './fold';
import { groundAt, pushOut, type V3, type World } from './land';

/** Strength of an early level: the test is about fighting on open ground. */
export const THREAT = 5;
/** So many may strike at the same moment; the others circle. */
export const ATTACKERS = 2;
const RING = 3.1;

/**
 * An enemy on open ground. The brain (EnemyAI) knows only one line. Here that line starts at the
 * enemy and points at the hero, and it turns with it: `ax`,`az` is its direction on the land.
 */
export interface Foe {
  enemy: Enemy; pos: V3; ax: number; az: number;
  /** Angle it takes around the hero while others attack. */
  slot: number;
  home: { x: number; z: number };
  group: string;
  /** Rolled up with the land: out of the fight until it lies flat again. */
  away: boolean;
  wander: number;
}

let n = 0;
export function makeFoe(id: string, x: number, z: number, y: number, group: string, threat = THREAT): Foe {
  const cfg = scaledEnemy(getEnemy(id)!, threat);
  // those of the ring came for the hero: they never lose sight of him
  const enemy = new Enemy(group === 'ring' ? { ...cfg, detectRange: 30, detectHeight: 6, loseRange: 60 } : cfg);
  enemy.spawn(0, 0, { minX: -Infinity, maxX: Infinity }, 1, group);
  enemy.bounds = { minX: -Infinity, maxX: Infinity };
  const a = (n++ * 2.4) % 6.283;
  return { enemy, pos: { x, y, z }, ax: Math.cos(a), az: Math.sin(a), slot: a, home: { x, z }, group, away: false, wander: a };
}

const OPEN: GroundProbe = { canStand: () => true, blocked: () => false };
const STEPS_FREE = new Set(['idle', 'patrol']);

export interface FoeContext {
  world: World; hero: V3; alive: boolean; fold: Fold | null; sight: boolean; era: 'past' | 'present';
}

/** Turn the enemy's line to the hero. */
export function faceHero(f: Foe, way: V3): void {
  const d = Math.hypot(way.x, way.z);
  if (d < 0.05) return;
  f.ax = way.x / d; f.az = way.z / d;
}

const way: V3 = { x: 0, y: 0, z: 0 };
export function wayTo(fold: Fold | null, from: V3, to: V3, out: V3 = way): V3 {
  if (fold) return fold.between(from, to, out);
  out.x = to.x - from.x; out.y = to.y - from.y; out.z = to.z - from.z;
  return out;
}

export function stepFoes(foes: Foe[], dt: number, c: FoeContext, out: EnemyEvent[]): void {
  // who may strike: those already striking, then the nearest
  const range = new Map<Foe, number>();
  for (const f of foes) { const w = wayTo(c.fold, f.pos, c.hero); range.set(f, Math.hypot(w.x, w.z)); }
  const busy = foes.filter((f) => !f.away && (f.enemy.state === 'prepareAttack' || f.enemy.state === 'attack'));
  const chosen = new Set(foes.filter((f) => !f.away && f.enemy.state === 'chase').sort((a, b) => range.get(a)! - range.get(b)!).slice(0, Math.max(0, ATTACKERS - busy.length)));

  for (const f of foes) {
    const e = f.enemy, st = e.state;
    if (f.away) continue;
    const w = wayTo(c.fold, f.pos, c.hero), wx = w.x, wz = w.z, wy = w.y, d = Math.max(0.01, Math.hypot(wx, wz));
    const calm = STEPS_FREE.has(st);
    if (calm) {
      // wandering around its home
      const hx = f.home.x - f.pos.x, hz = f.home.z - f.pos.z;
      if (Math.hypot(hx, hz) > 5) f.wander = Math.atan2(hz, hx);
      f.ax = Math.cos(f.wander); f.az = Math.sin(f.wander);
      e.facing = 1;
    } else if (!e.phased && (st === 'detect' || st === 'chase' || st === 'recover' || (st === 'prepareAttack' && e.fsm.elapsed < e.cfg.attack.telegraph * 0.5))) {
      faceHero(f, { x: wx, y: 0, z: wz });
    }
    // seen along its line the hero is ahead; in a set attack the line stays, so a side step dodges it
    if (!e.phased) e.x = 0;
    e.y = f.pos.y;
    const x0 = e.x;
    const ahead = e.phased ? wx * f.ax + wz * f.az : d;
    const events = e.update(dt, {
      player: { x: ahead, y: f.pos.y + wy + 0.8, alive: c.alive }, ground: OPEN, mayAttack: () => chosen.has(f),
      timeScale: 1, dormant: e.cfg.presence === 'present' && c.era === 'past', echoSight: c.sight, era: c.era,
    });
    out.push(...events);
    let mx = f.ax * (e.x - x0), mz = f.az * (e.x - x0);
    e.x = 0;
    if (e.state === 'chase' && !e.phased && !chosen.has(f) && d < 9) {
      // waiting its turn: take a place around the hero instead of standing in line
      const tx = wx + Math.cos(f.slot) * RING, tz = wz + Math.sin(f.slot) * RING, l = Math.hypot(tx, tz);
      const v = Math.min(l, e.cfg.chaseSpeed * 0.85 * dt);
      mx = l > 0.15 ? (tx / l) * v : 0; mz = l > 0.15 ? (tz / l) * v : 0;
      f.slot += dt * 0.25;
    }
    // room for each other
    for (const o of foes) {
      if (o === f || o.away || !o.enemy.alive) continue;
      const ox = f.pos.x - o.pos.x, oz = f.pos.z - o.pos.z, l = Math.hypot(ox, oz), need = e.cfg.halfWidth + o.enemy.cfg.halfWidth + 0.25;
      if (l < need && l > 0.001) { const p = Math.min(need - l, 1.6 * dt); mx += (ox / l) * p; mz += (oz / l) * p; }
    }
    // and never inside the hero
    const need = e.cfg.halfWidth + 0.42, now = Math.hypot(wx - mx, wz - mz);
    if (now < need && Math.abs(wy) < 1.4) { mx -= (wx / d) * (need - now); mz -= (wz / d) * (need - now); }
    if (mx || mz) moveFoe(f, mx, mz, c);
    if (calm && e.state === 'patrol' && e.vx === 0) f.wander += 2.2;
  }
}

function moveFoe(f: Foe, mx: number, mz: number, c: FoeContext): void {
  const was = { x: f.pos.x, z: f.pos.z }, p: V3 = { x: f.pos.x + mx, y: f.pos.y, z: f.pos.z + mz };
  const side = c.fold?.step(was, p) ?? null;
  pushOut(c.world, p, f.enemy.cfg.halfWidth, f.enemy.cfg.height);
  const g = groundAt(c.world, p.x, p.z, p.y);
  // never over an edge or up a cliff
  if (!side && Math.abs(g - f.pos.y) > 0.45) { f.wander += 1.9; f.slot += 0.8; return; }
  p.y = g;
  f.pos = p;
}

/** Does the blow this enemy is striking now reach the hero? */
export function strikes(f: Foe, c: FoeContext): boolean {
  const e = f.enemy;
  if (f.away || e.landed || !e.attackBox()) return false;
  const w = wayTo(c.fold, f.pos, c.hero), a = e.cfg.attack;
  if (w.y > e.hover + e.cfg.height + 0.1 || w.y < -1.7) return false;
  if (a.shape === 'burst') return Math.hypot(w.x, w.z) < a.reach + 0.35;
  const along = w.x * f.ax + w.z * f.az, off = Math.abs(w.x * f.az - w.z * f.ax);
  return along > -0.2 && along < a.reach + 0.35 && off < e.cfg.halfWidth + 0.45;
}
