/**
 * How much of each body clip shows. The shares always add up to one: when they do not, the
 * animation mixer fills the gap with the model's rest pose and the limbs jerk outwards, which
 * is what happened whenever one change of clip interrupted another.
 */
export class ClipBlend<Name extends string> {
  private share = new Map<Name, number>();
  current: Name | null = null;
  private rate = Infinity;

  constructor(names: Iterable<Name>) {
    for (const n of names) this.share.set(n, 0);
  }

  /** Move to `name` over `seconds`. Returns false when it is already the goal. */
  go(name: Name, seconds: number): boolean {
    if (name === this.current || !this.share.has(name)) return false;
    this.rate = seconds > 0 ? 1 / seconds : Infinity;
    if (this.current === null) this.rate = Infinity;
    this.current = name;
    return true;
  }

  step(dt: number): void {
    if (!this.current) return;
    const now = this.share.get(this.current)!;
    const next = Math.min(1, this.rate === Infinity ? 1 : now + dt * this.rate);
    const others = 1 - now;
    for (const [n, v] of this.share) this.share.set(n, n === this.current ? next : others > 0 ? (v / others) * (1 - next) : 0);
  }

  of(name: Name): number {
    return this.share.get(name) ?? 0;
  }
}

/** Walk or run? The change up and the change down lie apart, so a speed near the edge does not flip between them. */
export function gait(speed: number, was: string | null): 'idle' | 'walk' | 'run' {
  if (speed < (was === 'idle' ? 0.35 : 0.2)) return 'idle';
  return speed < (was === 'run' ? 2.5 : 3.3) ? 'walk' : 'run';
}

/** Off the ground for less than this is a kerb or a starting lift, not a jump. */
export const AIR_GRACE = 0.07;
