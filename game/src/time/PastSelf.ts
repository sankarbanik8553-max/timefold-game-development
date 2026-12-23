import type { CharacterId } from '../config/characters';
import type { Era } from './TimeState';

/**
 * Past Self: the best run of each level is remembered and replayed as an echo that runs beside the player.
 * Engine-independent. A run is a list of samples ten times a second, packed as [x, y, bits] with
 * positions in 1/50 m, so a five-minute level takes about 9,000 small numbers.
 */
export const SAMPLE_STEP = 0.1;
const UNIT = 50;
/** Longer runs are finished normally but not remembered (30 minutes). */
export const MAX_SAMPLES = 18_000;
/** A jump longer than this between two samples is a return to a waystone: the echo appears there instead of sliding. */
const SNAP = 3;
const CHARS: readonly CharacterId[] = ['aaron', 'aerin', 'kael', 'nyra'];

export interface PastRun { v: 1; time: number; data: number[] }
export interface PastPose { x: number; y: number; facing: 1 | -1; era: Era; character: CharacterId; speed: number; grounded: boolean }
export interface RunSample { x: number; y: number; facing: number; era: Era; character: CharacterId; grounded: boolean }

export class RunRecorder {
  private data: number[] = [];
  private next = 0;
  private full = false;

  reset(): void { this.data = []; this.next = 0; this.full = false; }

  update(time: number, s: RunSample): void {
    while (!this.full && time >= this.next) {
      if (this.data.length / 3 >= MAX_SAMPLES) { this.full = true; return; }
      const bits = (s.facing < 0 ? 1 : 0) | (s.era === 'past' ? 2 : 0) | (s.grounded ? 4 : 0) | (Math.max(0, CHARS.indexOf(s.character)) << 3);
      this.data.push(Math.round(s.x * UNIT), Math.round(s.y * UNIT), bits);
      this.next = (this.data.length / 3) * SAMPLE_STEP;
    }
  }

  finish(time: number): PastRun | null {
    return this.full || this.data.length < 6 ? null : { v: 1, time, data: this.data.slice() };
  }
}

/** Saved data is never trusted: anything malformed means "no Past Self". */
export function sanitizeRun(raw: unknown): PastRun | null {
  const r = raw as Partial<PastRun> | null;
  if (!r || typeof r !== 'object' || r.v !== 1 || typeof r.time !== 'number' || !(r.time > 0) || !Number.isFinite(r.time)) return null;
  const d = r.data;
  if (!Array.isArray(d) || d.length < 6 || d.length % 3 !== 0 || d.length / 3 > MAX_SAMPLES || !d.every((n) => Number.isInteger(n))) return null;
  return { v: 1, time: r.time, data: d };
}

export class PastSelf {
  /** The furthest x reached so far, per sample: the levels run left to right, so this is progress. */
  private reach: number[] = [];

  constructor(readonly run: PastRun) {
    let far = -Infinity;
    for (let i = 0; i < run.data.length; i += 3) { far = Math.max(far, run.data[i]); this.reach.push(far); }
  }

  /** Where the past self was at this time; null once it has finished. */
  pose(time: number): PastPose | null {
    const d = this.run.data;
    const f = Math.max(0, time) / SAMPLE_STEP;
    const i = Math.floor(f);
    if (time >= this.run.time || i >= this.reach.length) return null;
    const j = Math.min(i + 1, this.reach.length - 1);
    const ax = d[i * 3] / UNIT, ay = d[i * 3 + 1] / UNIT, bx = d[j * 3] / UNIT, by = d[j * 3 + 1] / UNIT;
    const jump = Math.hypot(bx - ax, by - ay) > SNAP;
    const k = jump ? 0 : f - i;
    const bits = d[i * 3 + 2];
    return {
      x: ax + (bx - ax) * k, y: ay + (by - ay) * k,
      facing: bits & 1 ? -1 : 1, era: bits & 2 ? 'past' : 'present', grounded: (bits & 4) !== 0,
      character: CHARS[(bits >> 3) & 3], speed: jump ? 0 : Math.abs(bx - ax) / SAMPLE_STEP,
    };
  }

  /** Seconds ahead (+) or behind (-) the past self, judged by when it first got as far as `x`. */
  lead(time: number, x: number): number {
    const target = Math.round(x * UNIT);
    let lo = 0, hi = this.reach.length; // first sample that reached x
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.reach[m] >= target) hi = m; else lo = m + 1; }
    return (lo === this.reach.length ? this.run.time : lo * SAMPLE_STEP) - time;
  }
}
