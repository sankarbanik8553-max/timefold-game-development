/**
 * Keeps the game smooth. Weak phones start with the light picture; when the frame rate still stays
 * low it is made cheaper one step at a time, and when it has been smooth for a while the NEXT level
 * starts one step richer. Nothing gets richer in the middle of a level (that would be a hitch), and
 * a step that turned out too heavy is not tried again. Remembered on the device.
 */
export const COMFORT_STEPS = ['effects', 'shadows', 'sharpness', 'foliage', 'sharpness2'] as const;
export type ComfortStep = (typeof COMFORT_STEPS)[number];

/** Below this many frames a second running no longer looks smooth. */
export const SMOOTH_FPS = 48;
/** At least this many, for this long (seconds of play), earns a richer picture. */
export const GOOD_FPS = 57;
export const PROOF = 25;
/** How long it must stay slow before a step is taken, and the pause after one (seconds). */
const PATIENCE = 1.5;
const SETTLE = 1;

/** Where a device starts that has not been measured yet: smooth first, richer once it is earned. */
export function firstComfort(quality: string, touch: boolean): number {
  return quality === 'low' ? COMFORT_STEPS.length : quality === 'medium' && touch ? 1 : 0;
}

export class Comfort {
  private slow = 0;
  private rest = 2; // the first moments of a level are never typical
  private fps = 60;
  private good = 0;
  private asked = false;
  /** Set once per level when the device has shown it can carry one step more. */
  proven = false;
  /** The richest level this device can carry: a step taken because it was slow is never undone. */
  floor: number;

  constructor(public level = 0, floor = 0) { this.floor = Math.min(floor, level); }

  get smoothed(): number { return this.fps; }

  /** Feed one frame; returns the step to take now, if any. */
  frame(dt: number, watching: boolean): ComfortStep | null {
    if (dt <= 0) return null;
    this.fps += (1 / dt - this.fps) * Math.min(1, dt * 3);
    if (!watching) { this.slow = 0; this.rest = Math.max(this.rest, SETTLE); return null; }
    if (this.rest > 0) { this.rest -= dt; return null; }
    if (this.fps >= GOOD_FPS) this.good += dt;
    if (this.good >= PROOF && !this.asked && this.level > this.floor) this.asked = this.proven = true;
    this.slow = this.fps < SMOOTH_FPS ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow < PATIENCE || this.level >= COMFORT_STEPS.length) return null;
    this.slow = 0;
    this.rest = SETTLE;
    this.asked = true; // it was slow in this level: no richer picture next time
    const step = COMFORT_STEPS[this.level++];
    this.floor = this.level;
    return step;
  }
}

const KEY = 'timefold.comfort';
/** What was remembered for this quality: [level, floor]. */
export function loadComfort(quality: string, first = 0): [number, number] {
  try {
    const [q, n, f] = (localStorage.getItem(KEY) ?? '').split(':');
    if (q !== quality || !/^\d$/.test(n)) return [first, 0];
    const level = Math.min(COMFORT_STEPS.length, Number(n));
    return [level, Math.min(level, Number(f) || 0)];
  } catch {
    return [first, 0];
  }
}
export function saveComfort(quality: string, level: number, floor: number): void {
  try { localStorage.setItem(KEY, `${quality}:${Math.max(0, level)}:${floor}`); } catch { /* private mode: worked out again next time */ }
}
