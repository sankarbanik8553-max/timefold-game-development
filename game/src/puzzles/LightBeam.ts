/**
 * Light beams (Chapter 3, Crystal Canyons): pure ray tracing on the gameplay plane.
 *
 * A Chronari emitter sends a beam along one of four directions. It runs until it meets
 *  - a turner (a prism the player can rotate, or a fixed mirror): it leaves in that
 *    turner's direction,
 *  - a receiver: it is absorbed there,
 *  - something solid (rock, a closed door, crystal that exists in this age), or
 *  - nothing: it fades out at MAX_RANGE.
 * No rendering and no physics engine here, so puzzles can be checked in unit tests.
 */
export type Dir = 'right' | 'left' | 'up' | 'down';

export interface Point { x: number; y: number }
export interface SolidRect { x: number; y: number; w: number; h: number }
export interface Turner extends Point { id: string; dir: Dir }
export interface Target extends Point { id: string }

export const DIR_VEC: Record<Dir, Point> = {
  right: { x: 1, y: 0 }, left: { x: -1, y: 0 }, up: { x: 0, y: 1 }, down: { x: 0, y: -1 },
};
/** How close to a prism's or receiver's centre the beam has to pass. */
export const CATCH_RADIUS = 0.3;
export const MAX_RANGE = 40;
/** A beam never turns more often than this (also ends loops between two prisms). */
export const MAX_TURNS = 12;

export interface BeamTrace {
  /** Corner points, starting at the emitter. */
  points: Point[];
  /** Turners it passed, in order. */
  via: string[];
  /** Receiver it ended in, if any. */
  hit: string | null;
}

/** Distance along `dir` from `o` to the box, or null when the beam misses it. */
function toRect(o: Point, dir: Dir, r: SolidRect): number | null {
  const v = DIR_VEC[dir];
  const along = v.x !== 0;
  const off = along ? Math.abs(o.y - r.y) : Math.abs(o.x - r.x);
  if (off >= (along ? r.h : r.w) / 2) return null;
  const half = (along ? r.w : r.h) / 2;
  const mid = along ? (r.x - o.x) * v.x : (r.y - o.y) * v.y;
  if (mid + half <= 0) return null; // behind
  return Math.max(0, mid - half);
}

/** Distance along `dir` from `o` to a point target, or null when the beam misses it. */
function toPoint(o: Point, dir: Dir, p: Point): number | null {
  const v = DIR_VEC[dir];
  const dist = (p.x - o.x) * v.x + (p.y - o.y) * v.y;
  const off = v.x !== 0 ? Math.abs(p.y - o.y) : Math.abs(p.x - o.x);
  return dist > 1e-6 && off <= CATCH_RADIUS ? dist : null;
}

export function traceBeam(
  origin: Point, start: Dir, turners: readonly Turner[], targets: readonly Target[], solids: readonly SolidRect[],
): BeamTrace {
  const points: Point[] = [{ x: origin.x, y: origin.y }];
  const via: string[] = [];
  let o: Point = points[0];
  let dir = start;
  for (let n = 0; n <= MAX_TURNS; n++) {
    let best = MAX_RANGE;
    let turner: Turner | null = null;
    let target: Target | null = null;
    for (const s of solids) {
      const d = toRect(o, dir, s);
      if (d !== null && d < best) best = d;
    }
    for (const t of turners) {
      const d = toPoint(o, dir, t);
      if (d !== null && d < best) { best = d; turner = t; target = null; }
    }
    for (const t of targets) {
      const d = toPoint(o, dir, t);
      if (d !== null && d < best) { best = d; target = t; turner = null; }
    }
    const v = DIR_VEC[dir];
    const end = turner ?? target ?? { x: o.x + v.x * best, y: o.y + v.y * best };
    points.push({ x: end.x, y: end.y });
    if (target) return { points, via, hit: target.id };
    if (!turner || n === MAX_TURNS) return { points, via, hit: null };
    via.push(turner.id);
    o = { x: turner.x, y: turner.y };
    dir = turner.dir;
  }
  return { points, via, hit: null };
}

/** The four-way direction from one point to another (null when they are not in line). */
export function dirBetween(a: Point, b: Point): Dir | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dy) <= CATCH_RADIUS && Math.abs(dx) > CATCH_RADIUS) return dx > 0 ? 'right' : 'left';
  if (Math.abs(dx) <= CATCH_RADIUS && Math.abs(dy) > CATCH_RADIUS) return dy > 0 ? 'up' : 'down';
  return null;
}
