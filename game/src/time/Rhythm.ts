import type { RhythmDef } from '../levels/LevelData';
import type { Era } from './TimeState';

/** The beat of a place where the age changes by itself. Outside it the Present returns. */
export class Rhythm {
  private t = 0;
  private era: Era = 'present';
  private inside = false;

  constructor(readonly def: RhythmDef) {}

  holds(x: number): boolean { return x > this.def.from && x < this.def.to; }

  /** `flip`: the age the world should be in from now on, or null. `warn`: 0, rising to 1 just before it turns. */
  update(dt: number, x: number): { flip: Era | null; warn: number; tick: boolean } {
    if (!this.holds(x)) {
      const left = this.inside;
      this.inside = false;
      this.t = 0;
      this.era = 'present';
      return { flip: left ? 'present' : null, warn: 0, tick: false };
    }
    this.inside = true;
    const before = this.t;
    this.t += dt;
    const { every, warn } = this.def;
    if (this.t >= every) {
      this.t -= every;
      this.era = this.era === 'present' ? 'past' : 'present';
      return { flip: this.era, warn: 0, tick: false };
    }
    const from = every - warn;
    const third = (t: number) => Math.floor(((t - from) / warn) * 3);
    return { flip: null, warn: Math.max(0, (this.t - from) / warn), tick: this.t >= from && third(this.t) !== third(before) };
  }

  /** Something solid would stand inside him: the turn comes a moment later. */
  wait(): void {
    this.era = this.era === 'present' ? 'past' : 'present';
    this.t = this.def.every - 0.15;
    this.inside = true;
  }

  reset(): void { this.t = 0; this.era = 'present'; this.inside = false; }
}
