import type { Button } from './OpenInput';
import { groundAt, setAge, type Era, type V3 } from './land';
import type { OpenSim } from './OpenSim';

/** What to do next: always one thing, at one place, and (when it is a power) with which button. */
export interface Goal {
  text: string;
  at: V3 | null;
  /** The button that solves it. It pulses once he stands near and has had time to think. */
  press?: Button;
  /** Said with it. `{timeShift}` and the like become the button's name or its key. */
  help?: string;
}
export interface Step { name: string; done(sim: OpenSim): boolean }
/** A row of small lights along the right way. `past` measures the ground of long ago; `y` hangs them at one height. */
export interface SparkRun { from: readonly [number, number]; to: readonly [number, number]; n: number; past?: boolean; y?: number }

/** Why he is here, where it ends, and the steps between. Every level has one. */
export interface Brief {
  /** One sentence, shown while the camera flies in from the end of the level. */
  why: string;
  end: V3;
  steps: readonly Step[];
  sparks: readonly SparkRun[];
  /** Seconds beside a task before its button is shown. */
  patience: number;
}

export const SPARK_REACH = 1.5;
/** So far from a task its button is not yet spoken of. */
const NEAR = 13;
/** No nearer for this long: he may be lost, so the trail of light shows the way again. */
const LOST = 9;
const TRAIL = 6;

export function placeSparks(runs: readonly SparkRun[]): V3[] {
  const out: V3[] = [];
  const height = (x: number, z: number, e: Era) => { setAge(e); return groundAt('aetheria', x, z); };
  for (const r of runs) for (let i = 0; i < r.n; i++) {
    const t = r.n > 1 ? i / (r.n - 1) : 0.5, x = r.from[0] + (r.to[0] - r.from[0]) * t, z = r.from[1] + (r.to[1] - r.from[1]) * t;
    out.push({ x, y: r.y ?? height(x, z, r.past ? 'past' : 'present') + 0.9, z });
  }
  setAge('present');
  return out;
}

export type GuideEvent = { type: 'step'; name: string } | { type: 'spark'; at: V3; row: number };

/** Keeps the player pointed at the next thing. Only reads the rules; it never changes them. */
export class Guide {
  readonly sparks: V3[];
  readonly taken = new Set<number>();
  /** Steps done, counted from the first. */
  at = 0;
  goal: Goal = { text: '', at: null };
  /** Metres to the goal, or null when it has no place. */
  far: number | null = null;
  trail = 0;
  helping = false;
  private best = 0;
  private closest = Infinity;
  private idle = 0;
  private beside = 0;
  private row = 0;
  private rowLeft = 0;

  constructor(readonly brief: Brief, private read: (sim: OpenSim) => Goal) { this.sparks = placeSparks(brief.sparks); }

  private count(sim: OpenSim): number {
    const s = this.brief.steps;
    if (sim.save.done) return s.length;
    let n = 0;
    while (n < s.length && s[n].done(sim)) n++;
    return n;
  }

  /** A new start, or a save: what is done already is not celebrated again. */
  begin(sim: OpenSim, taken: readonly number[] = []): void {
    this.taken.clear();
    for (const i of taken) if (this.sparks[i]) this.taken.add(i);
    this.at = this.best = this.count(sim);
    this.goal = { text: '', at: null };
    this.look(sim);
  }

  private look(sim: OpenSim): void {
    const g = this.read(sim), p = sim.pos;
    this.far = g.at ? Math.hypot(g.at.x - p.x, g.at.y - p.y, g.at.z - p.z) : null;
    if (g.text !== this.goal.text) { this.closest = this.far ?? Infinity; this.idle = 0; this.beside = 0; this.trail = TRAIL; }
    this.goal = g;
  }

  update(dt: number, sim: OpenSim): GuideEvent[] {
    const out: GuideEvent[] = [], p = sim.pos;
    this.look(sim);
    this.at = this.count(sim);
    if (this.at > this.best) { out.push({ type: 'step', name: this.brief.steps[this.at - 1].name }); this.best = this.at; }
    this.trail = Math.max(0, this.trail - dt);
    if (this.far !== null && !sim.fighting) {
      if (this.far < this.closest - 1.5) { this.closest = this.far; this.idle = 0; }
      else if ((this.idle += dt) > LOST) { this.idle = 0; this.closest = this.far; this.trail = TRAIL; }
    }
    const near = this.goal.at === null || this.far! < NEAR;
    this.beside = near && !sim.save.done ? this.beside + dt : 0;
    this.helping = Boolean(this.goal.press) && near && this.beside >= this.brief.patience && !sim.save.done;
    this.rowLeft -= dt;
    if (sim.world === 'aetheria') this.sparks.forEach((s, i) => {
      if (this.taken.has(i) || Math.abs(p.x - s.x) > SPARK_REACH || Math.hypot(p.x - s.x, p.y + 0.9 - s.y, p.z - s.z) > SPARK_REACH) return;
      this.taken.add(i);
      this.row = this.rowLeft > 0 ? this.row + 1 : 0;
      this.rowLeft = 1.6;
      out.push({ type: 'spark', at: s, row: this.row });
    });
    return out;
  }

  /** The words of the help, with the button's name on a phone or its key at a desk. */
  help(name: (b: Button) => string): string { return this.helping ? (this.goal.help ?? '').replace(/\{(\w+)\}/g, (_, b) => name(b as Button)) : ''; }
}
