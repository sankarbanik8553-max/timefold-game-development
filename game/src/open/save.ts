import type { SaveStorage } from '../save/SaveSystem';
import { FINDS, GOALS, SKY_LIGHTS, type GoalId, type World } from './land';

/** The open test place keeps its own save. The game's save and the test room's are never written from here. */
export const OPEN_SLOT = 'open-place';

export interface Place { id: string; world: World; x: number; y: number; z: number; fx: number; fz: number }
export const PLACES: readonly Place[] = [
  { id: 'start', world: 'aetheria', x: 0, y: 0, z: 44, fx: 0, fz: -1 },
  { id: 'plaza', world: 'aetheria', x: 4.2, y: 0, z: 5.6, fx: 0, fz: -1 },
  { id: 'bridge', world: 'aetheria', x: -11.6, y: 0, z: -2, fx: -1, fz: 0 },
  { id: 'isle', world: 'aetheria', x: -42, y: 0, z: -2, fx: -1, fz: 0 },
  { id: 'ring', world: 'aetheria', x: 0, y: 0, z: -31, fx: 0, fz: -1 },
  { id: 'cliff', world: 'aetheria', x: 31, y: 2, z: 4.8, fx: 1, fz: 0.05 },
  { id: 'garden', world: 'aetheria', x: 42, y: 11, z: 6, fx: 1, fz: 0 },
  { id: 'sky', world: 'aetheria', x: 0, y: 27, z: -12, fx: 0, fz: -1 },
  { id: 'gate', world: 'aetheria', x: 0, y: 50, z: -89, fx: 0, fz: -1 },
  { id: 'under', world: 'underfold', x: 0, y: 50, z: -115, fx: 0, fz: -1 },
];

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
