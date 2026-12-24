import type { SaveStorage } from '../save/SaveSystem';
import { FINDS, GOALS, PLACES, SKY_LIGHTS, type GoalId } from './land';

/** The open test place keeps its own save. The game's save and the test room's are never written from here. */
export const OPEN_SLOT = 'open-place';

export { PLACES, type Place } from './land';

export interface OpenSave { v: 1; checkpoint: string; goals: GoalId[]; lights: string[]; got: string[]; done: boolean }
export const newOpenSave = (): OpenSave => ({ v: 1, checkpoint: 'start', goals: [], lights: [], got: [], done: false });

/** Only what this version knows survives; anything broken falls back to a fresh start. */
export function sanitizeOpen(raw: unknown): OpenSave {
  const o = raw as Partial<OpenSave> | null;
  if (!o || typeof o !== 'object' || o.v !== 1 || !PLACES.some((p) => p.id === o.checkpoint)) return newOpenSave();
  const list = <T extends string>(v: unknown, ok: readonly T[]): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => ok.includes(x)))] : []);
  return {
    v: 1, checkpoint: o.checkpoint!, goals: list(o.goals, GOALS.map((g) => g.id)), lights: list(o.lights, SKY_LIGHTS.map((l) => l.id)),
    got: list(o.got, FINDS.map((f) => f.id)), done: o.done === true,
  };
}

export class OpenStore {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private storage: SaveStorage) {}
  async load(): Promise<OpenSave> {
    try { return sanitizeOpen(await this.storage.read(OPEN_SLOT)); } catch { return newOpenSave(); }
  }
  write(s: OpenSave): Promise<unknown> {
    const copy = structuredClone(s);
    this.pending = this.pending.then(() => this.storage.write(OPEN_SLOT, copy)).catch((e) => console.warn('[open place] save failed', e));
    return this.pending;
  }
}
