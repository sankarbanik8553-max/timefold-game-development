/**
 * Keeps the game smooth, and the picture calm. What the picture consists of (effects, shadows,
 * leaves) is decided behind the loading screen and never changes while he runs: a shadow or a colour
 * that goes in the middle of a level looks like a fault. During play only the fineness of the picture
 * follows the device, in steps too small to see. If it was slow, the NEXT level starts one step lighter;
 * if it was smooth for a while, one step richer. A step that turned out too heavy is not tried again.
 * Remembered on the device.
 */
export const COMFORT_STEPS = ['effects', 'shadows', 'sharpness', 'foliage', 'sharpness2'] as const;
export type ComfortStep = (typeof COMFORT_STEPS)[number];

/** Below this many frames a second running no longer looks smooth. */
export const SMOOTH_FPS = 48;
/** At least this many, for this long (seconds of play), earns a richer picture. */
export const GOOD_FPS = 57;
export const PROOF = 25;
/** Fineness of the picture during play: the smallest share, and one step. */
export const FINEST_LOSS = 0.72;
export const FINE_STEP = 0.07;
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
  private lighter = false;

  constructor(public level = 0, floor = 0, /** Share of the full fineness, 1 at best. */ public fine = 1) { this.floor = Math.min(floor, level); }

  get smoothed(): number { return this.fps; }

  /** Feed one frame. True when the picture should be drawn a little less finely from now on (`fine`). */
  frame(dt: number, watching: boolean): boolean {
    if (dt <= 0) return false;
    this.fps += (1 / dt - this.fps) * Math.min(1, dt * 3);
    if (!watching) { this.slow = 0; this.rest = Math.max(this.rest, SETTLE); return false; }
    if (this.rest > 0) { this.rest -= dt; return false; }
    if (this.fps >= GOOD_FPS) this.good += dt;
    if (this.good >= PROOF && !this.asked && (this.level > this.floor || this.fine < 1)) this.asked = this.proven = true;
    this.slow = this.fps < SMOOTH_FPS ? this.slow + dt : Math.max(0, this.slow - dt);
    if (this.slow < PATIENCE) return false;
    this.slow = 0;
    this.rest = SETTLE;
    this.asked = true; // it was slow in this level: no richer picture next time
    if (this.fine > FINEST_LOSS) { this.fine = Math.max(FINEST_LOSS, this.fine - FINE_STEP); return true; }
    if (!this.lighter) { this.lighter = true; this.heavier(); }
    return false;
  }

  /** This picture is too heavy here: one step lighter, for good. Null when nothing is left to take. */
  heavier(): ComfortStep | null {
    if (this.level >= COMFORT_STEPS.length) return null;
    const step = COMFORT_STEPS[this.level++];
    this.floor = this.level;
    return step;
  }

  /** What the next level starts with after this one went well. */
  richer(): [level: number, floor: number, fine: number] {
    return this.fine < 1 ? [this.level, this.floor, Math.min(1, this.fine + FINE_STEP)] : [this.level - 1, this.floor, 1];
  }
}

const KEY = 'timefold.comfort';
/** What was remembered for this quality: [level, floor, fine]. */
export function loadComfort(quality: string, first = 0): [number, number, number] {
  try {
    const [q, n, f, s] = (localStorage.getItem(KEY) ?? '').split(':');
    if (q !== quality || !/^\d$/.test(n)) return [first, 0, 1];
    const level = Math.min(COMFORT_STEPS.length, Number(n));
    return [level, Math.min(level, Number(f) || 0), Math.min(1, Math.max(FINEST_LOSS, Number(s) || 1))];
  } catch {
    return [first, 0, 1];
  }
}
export function saveComfort(quality: string, level: number, floor: number, fine = 1): void {
  try { localStorage.setItem(KEY, `${quality}:${Math.max(0, level)}:${floor}:${fine.toFixed(2)}`); } catch { /* private mode: worked out again next time */ }
}
