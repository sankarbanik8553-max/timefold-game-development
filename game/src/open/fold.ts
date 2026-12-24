import { ANCHORS, clamp, groundAt, rayHit, type V3, type World } from './land';

/** Seconds a fold takes to close, and how long the land stays folded by itself. */
export const FOLD_TIME = 1.1, FOLD_HOLD = 14;
export const FOLD_MIN = 9, FOLD_MAX = 72;
export type Side = 'near' | 'strip' | 'far';

export interface FoldTarget { x: number; y: number; z: number; far: number; name: string | null }

/**
 * One fold of the land. Everything keeps its place on the flat map. The fold is a strip across
 * it, from `a` to `b` metres along `d` from `o`. While it is closed, stepping over the seam at `a`
 * comes out at `b`: one shift of `len` metres and `dy` up. The strip itself hangs overhead.
 */
export class Fold {
  /** 0 flat … 1 closed. */
  k = 0;
  dir: 1 | -1 = 1;
  held = 0;
  constructor(
    readonly world: World, readonly ox: number, readonly oz: number, readonly dx: number, readonly dz: number,
    readonly a: number, readonly b: number, readonly y0: number, readonly dy: number, readonly quick = false,
  ) {}

  get len(): number { return this.b - this.a; }
  get closed(): boolean { return this.k >= 1; }
  s(p: { x: number; z: number }): number { return (p.x - this.ox) * this.dx + (p.z - this.oz) * this.dz; }
  side(p: { x: number; z: number }): Side { const s = this.s(p); return s < this.a ? 'near' : s >= this.b ? 'far' : 'strip'; }

  /** True while there is still a fold. */
  update(dt: number): boolean {
    const time = this.quick ? 0.26 : FOLD_TIME;
    this.k = clamp(this.k + (this.dir * dt) / time, 0, 1);
    if (this.closed) this.held += dt;
    return this.dir > 0 || this.k > 0;
  }
  open(): void { this.dir = -1; }

  /** A body went from `was` to `p`. Carries it over the seam, or stops it where the land is moving. Returns the side it came out on. */
  step(was: { x: number; z: number }, p: V3): Side | null {
    const s0 = this.s(was), s1 = this.s(p);
    if (s0 < this.a && s1 >= this.a) {
      if (this.closed && this.dir > 0) {
        const to = groundAt(this.world, p.x + this.dx * this.len, p.z + this.dz * this.len, p.y + this.dy + 0.2);
        if (to <= p.y + this.dy + 0.75) { this.shift(p, 1); return 'far'; }
      }
      this.back(p, this.a - 0.02);
    } else if (s0 >= this.b && s1 < this.b) {
      if (this.closed && this.dir > 0) { this.shift(p, -1); return 'near'; }
      this.back(p, this.b + 0.02);
    }
    return null;
  }
  shift(p: V3, way: 1 | -1): void { p.x += this.dx * this.len * way; p.z += this.dz * this.len * way; p.y += this.dy * way; }
  private back(p: V3, s: number): void { const d = s - this.s(p); p.x += this.dx * d; p.z += this.dz * d; }

  /** The way from one body to another as the folded land shows it. */
  between(from: V3, to: V3, out: V3): V3 {
    out.x = to.x - from.x; out.y = to.y - from.y; out.z = to.z - from.z;
    if (!this.closed) return out;
    const f = this.side(from), t = this.side(to);
    if (f === 'near' && t === 'far') this.shift(out, -1);
    else if (f === 'far' && t === 'near') this.shift(out, 1);
    return out;
  }

  /** Which place on the flat map is seen at `p` by someone standing on `side`. */
  seenAt(p: V3, side: Side, out: V3): V3 {
    out.x = p.x; out.y = p.y; out.z = p.z;
    if (!this.closed) return out;
    const s = this.s(p);
    if (side === 'near' && s >= this.a) this.shift(out, 1);
    else if (side === 'far' && s < this.b) this.shift(out, -1);
    return out;
  }
}

/** Walk along the ground from `x,z` while it stays even, at most `max` metres. */
function even(w: World, x: number, z: number, y: number, dx: number, dz: number, max: number): number {
  let h = y, s = 0;
  for (let t = 0.25; t <= max; t += 0.25) {
    const g = groundAt(w, x + dx * t, z + dz * t, h);
    if (Math.abs(g - h) > 0.3) break;
    h = g; s = t;
  }
  return s;
}

/** What place is being looked at? `eye` and `look` come from the camera, `feet` is where the hero stands. */
export function aimFold(w: World, eye: V3, look: V3, feet: V3): FoldTarget | null {
  let best: FoldTarget | null = null, tight = 0.075;
  for (const p of ANCHORS) {
    if (p.world !== w) continue;
    const far = Math.hypot(p.x - feet.x, p.z - feet.z);
    if (far < FOLD_MIN || far > FOLD_MAX) continue;
    const vx = p.x - eye.x, vy = p.y + 0.4 - eye.y, vz = p.z - eye.z, l = Math.hypot(vx, vy, vz);
    const off = Math.acos(clamp((vx * look.x + vy * look.y + vz * look.z) / l, -1, 1));
    if (off < tight) { tight = off; best = { x: p.x, y: p.y, z: p.z, far, name: p.name }; }
  }
  if (best) return best;
  const hit = rayHit(w, eye, look, FOLD_MAX + 12);
  if (!hit) return null;
  // looking at a cliff means the place on top of it
  const cap = hit.y + 13; // not an island that hangs above it
  let { x, z } = hit, y = groundAt(w, x, z, hit.y + 1);
  if (y < hit.y - 0.6) y = groundAt(w, x, z, cap);
  const l = Math.hypot(look.x, look.z) || 1, dx = look.x / l, dz = look.z / l;
  if (y > hit.y + 0.6 || Math.abs(groundAt(w, x + dx * 0.8, z + dz * 0.8, y + 3) - y) > 0.8) {
    let found = false;
    for (let t = 0.5; t <= 6 && !found; t += 0.5) {
      const g = groundAt(w, hit.x + dx * t, hit.z + dz * t, cap), g2 = groundAt(w, hit.x + dx * (t + 1), hit.z + dz * (t + 1), cap);
      if (Math.abs(g - g2) < 0.4 && g > -4 && Math.hypot(hit.x + dx * (t + 0.6) - feet.x, hit.z + dz * (t + 0.6) - feet.z) >= FOLD_MIN) { x = hit.x + dx * (t + 0.6); z = hit.z + dz * (t + 0.6); found = true; }
    }
    if (!found) return null;
    y = groundAt(w, x, z, cap);
  }
  const far = Math.hypot(x - feet.x, z - feet.z);
  if (y < -4 || far < FOLD_MIN || far > FOLD_MAX || Math.hypot(x, z) > 84 && w === 'aetheria') return null;
  return { x, y, z, far, name: null };
}

/** Fold the land so that `to` joins on just in front of `feet`. */
export function makeFold(w: World, feet: V3, to: { x: number; y: number; z: number }): Fold | null {
  const far = Math.hypot(to.x - feet.x, to.z - feet.z);
  if (far < FOLD_MIN - 0.5) return null;
  const dx = (to.x - feet.x) / far, dz = (to.z - feet.z) / far;
  const a = Math.max(0.5, even(w, feet.x, feet.z, feet.y, dx, dz, 3.2));
  const b = far - even(w, to.x, to.z, to.y, -dx, -dz, 1.4);
  if (b - a < 5) return null;
  const y0 = groundAt(w, feet.x + dx * (a - 0.05), feet.z + dz * (a - 0.05), feet.y + 0.6);
  const y1 = groundAt(w, feet.x + dx * (b + 0.05), feet.z + dz * (b + 0.05), to.y + 0.6);
  return new Fold(w, feet.x, feet.z, dx, dz, a, b, y0, y1 - y0);
}

/** Fold yourself behind something close: the same fold, small and quick. */
export function makeBlink(w: World, feet: V3, to: { x: number; z: number }): Fold | null {
  const far = Math.hypot(to.x - feet.x, to.z - feet.z) || 0.1;
  const dx = (to.x - feet.x) / far, dz = (to.z - feet.z) / far, a = 0.3, b = far + 1.7;
  const y1 = groundAt(w, feet.x + dx * b, feet.z + dz * b, feet.y + 1);
  if (Math.abs(y1 - feet.y) > 1.6) return null;
  return new Fold(w, feet.x, feet.z, dx, dz, a, b, feet.y, y1 - feet.y, true);
}
