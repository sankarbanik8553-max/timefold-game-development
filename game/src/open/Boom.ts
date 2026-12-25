/** How the camera keeps its distance: calm in, calmer out, and no jump for a tree that only passes by. */
const LANES = [-1, 0, 1] as const;
/** Half the width looked at, at full length: a trunk or a pillar covers one lane, a wall covers more. */
const SPREAD = 1.25;
const CLOSEST = 0.55, SKIN = 0.45;

/** Is there something at `d` metres behind him, `side` metres off the line? */
export type Probe = (d: number, side: number) => boolean;

/** Metres free behind him. The middle one of three lanes decides, so one thin thing in the way changes nothing. */
export function freeLength(want: number, hit: Probe): number {
  const free = LANES.map((lane) => {
    let was = 0.4;
    for (let d = 0.6; d < want + 0.2; d += 0.3) {
      const at = Math.min(d, want), blocked = (o: number) => hit(o, (lane * SPREAD * o) / want);
      if (blocked(at)) {
        // to the nearest few centimetres: a coarse step here is a jump on the screen
        let lo = was, hi = at;
        for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (blocked(m)) hi = m; else lo = m; }
        return Math.max(CLOSEST, lo - SKIN);
      }
      was = at;
    }
    return want;
  });
  return free.sort((a, b) => a - b)[1];
}

export class Boom {
  length: number;
  private speed = 0;
  private hold = 0;
  constructor(length = 5.4) { this.length = length; }
  /** At once, without a move: he is somewhere new. */
  set(length: number): void { this.length = length; this.speed = 0; this.hold = 0; }

  update(dt: number, target: number): number {
    if (dt <= 0) return this.length;
    // out again only after the way has been clear for a moment, or it would pump beside a row of stones
    if (target < this.length + 0.1) this.hold = 0.45;
    else if (this.hold > 0) { this.hold -= dt; target = Math.min(target, this.length); }
    const time = target < this.length ? 0.21 : 0.6, w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const off = this.length - target, t = (this.speed + w * off) * dt;
    this.speed = (this.speed - w * t) * e;
    this.length = Math.max(CLOSEST, target + (off + t) * e);
    return this.length;
  }
}
