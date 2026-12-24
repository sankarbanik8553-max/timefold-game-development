import type { Era } from '../time/TimeState';
import type { Box3, MoveWorld, Panel } from './moves';
import { FOLDS, FRAGMENTS, PANELS, SOLIDS, type Dim, type SolidDef } from './course';

/** Weight is weaker in a world that never quite happened. */
export const UNDERFOLD_GRAVITY = 0.72;
export const FOLD_TIME = 1.5;

export interface FoldState { target: 0 | 1; p: number; /** Seconds until a fold with `hold` opens again. */ left: number }

/** Land right of k creases-pairs belongs to segment k. */
export const segmentAt = (x: number): number => FOLDS.filter((f) => x >= (f.a + f.b) / 2).length;

/**
 * TEST ROOM ONLY. The land, both worlds of it. A fold is a real fold: the strip between two
 * creases hinges down in two halves, like paper, and everything beyond it is drawn closer by the
 * same distance. Both worlds lie on the same sheet, so a fold made in one is made in the other.
 */
export class FoldWorld implements MoveWorld {
  dim: Dim = 'aetheria';
  era: Era = 'present';
  sight = false;
  flags = new Set<string>();
  readonly folds = new Map<string, FoldState>(FOLDS.map((f) => [f.id, { target: 0, p: 0, left: 0 }]));
  /** Seconds each fragment still stays whole. */
  readonly whole = new Map<string, number>(FRAGMENTS.map((f) => [f.id, 0]));
  boxes: Box3[] = [];
  panels: Panel[] = [];
  private key = '';

  constructor() { this.refresh(); }

  get gravity(): number { return this.dim === 'underfold' ? UNDERFOLD_GRAVITY : 1; }

  /** Angle of a fold's halves, 0 flat to π/2 closed. */
  angle(id: string): number {
    const p = this.folds.get(id)!.p;
    return (p * p * (3 - 2 * p) * Math.PI) / 2;
  }

  /** How far segment `k` has been drawn towards the start. */
  shift(k: number): number {
    let d = 0;
    for (let i = 0; i < k; i++) d -= (FOLDS[i].b - FOLDS[i].a) * (1 - Math.cos(this.angle(FOLDS[i].id)));
    return d;
  }

  /** Where a place on the flat land is now. */
  toWorld(x: number): number { return x + this.shift(segmentAt(x)); }

  segOf(s: { x0: number; x1: number; strip?: string }): number {
    return s.strip ? FOLDS.findIndex((f) => f.id === s.strip) : segmentAt((s.x0 + s.x1) / 2);
  }

  /** Is this piece solid right now, in `dim`? */
  solid(s: SolidDef, dim = this.dim, era = this.era, sight = this.sight): boolean {
    if (s.dim !== dim) return false;
    if (s.era && s.era !== era) return false;
    if (s.strip && this.folds.get(s.strip)!.p > 0) return false;
    const w = s.when;
    if (!w) return true;
    if ('fragment' in w) return (this.whole.get(w.fragment) ?? 0) > 0;
    if ('possible' in w) return sight;
    if ('veil' in w) return !sight;
    return this.flags.has(w.flag);
  }

  get moving(): boolean { return [...this.folds.values()].some((f) => f.p !== f.target); }

  /** Rebuild the list of solids if anything changed. */
  refresh(): void {
    const key = [this.dim, this.era, this.sight, ...this.flags, ...[...this.folds.values()].map((f) => f.p.toFixed(5)), ...[...this.whole.values()].map((v) => v > 0)].join();
    if (key === this.key) return;
    this.key = key;
    const shifts = Array.from({ length: FOLDS.length + 1 }, (_, k) => this.shift(k));
    this.boxes = SOLIDS.filter((s) => this.solid(s)).map((s) => {
      const d = shifts[this.segOf(s)];
      return { id: s.id, x0: s.x0 + d, x1: s.x1 + d, y0: s.y0, y1: s.y1, z0: s.z0, z1: s.z1, climb: s.climb };
    });
    this.panels = this.dim === 'aetheria' ? PANELS.map((p) => { const d = shifts[segmentAt((p.x0 + p.x1) / 2)]; return { ...p, x0: p.x0 + d, x1: p.x1 + d }; }) : [];
  }

  toggleFold(id: string): 0 | 1 {
    const f = this.folds.get(id)!;
    f.target = f.target ? 0 : 1;
    f.left = f.target ? (FOLDS.find((d) => d.id === id)!.hold ?? 0) : 0;
    return f.target;
  }

  /** Put a fold in place at once (loading). */
  setFold(id: string, closed: boolean): void {
    this.folds.set(id, { target: closed ? 1 : 0, p: closed ? 1 : 0, left: 0 });
  }

  /** Returns folds that began to open by themselves, and fragments that fell apart. */
  step(dt: number): { opened: string[]; broke: string[] } {
    const opened: string[] = [], broke: string[] = [];
    for (const [id, f] of this.folds) {
      if (f.p < f.target) f.p = Math.min(1, f.p + dt / FOLD_TIME);
      else if (f.p > f.target) f.p = Math.max(0, f.p - dt / FOLD_TIME);
      else if (f.left > 0 && (f.left -= dt) <= 0) { f.left = 0; f.target = 0; opened.push(id); }
    }
    for (const [id, t] of this.whole) if (t > 0) { this.whole.set(id, Math.max(0, t - dt)); if (t <= dt) broke.push(id); }
    this.refresh();
    return { opened, broke };
  }

  /** The fragment close enough to answer a Time Shift at `x`. */
  fragmentNear(x: number, reach = 8): string | null {
    for (const f of FRAGMENTS) if (x > this.toWorld(f.x0) - reach && x < this.toWorld(f.x1) + reach) return f.id;
    return null;
  }
}
