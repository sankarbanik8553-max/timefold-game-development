import type { SaveStorage } from '../save/SaveSystem';
import { CHECKPOINTS, FOLDS, PICKUPS, PORTALS } from './course';

/** The test room keeps its own save. The game's save ('slot1') is never written from here. */
export const PROTO_SLOT = 'proto-movement';

export interface ProtoSave { v: 1; checkpoint: string; folds: string[]; flags: string[]; got: string[]; beaten: number[]; done: boolean }

export const newSave = (): ProtoSave => ({ v: 1, checkpoint: 'c0', folds: [], flags: [], got: [], beaten: [], done: false });

/** Every place a run can be taken up again: the waystones, and both sides of every portal. */
export const placeIds = (): string[] => [...CHECKPOINTS.map((c) => c.id), ...PORTALS.flatMap((p) => [`${p.id}:aetheria`, `${p.id}:underfold`])];

/** Only what this version knows survives; anything broken falls back to a fresh start. */
export function sanitizeProto(raw: unknown): ProtoSave {
  const o = raw as Partial<ProtoSave> | null;
  if (!o || typeof o !== 'object' || o.v !== 1 || !placeIds().includes(String(o.checkpoint))) return newSave();
  const list = (v: unknown, ok: readonly string[]) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => ok.includes(x)))] : []);
  return {
    v: 1, checkpoint: String(o.checkpoint),
    folds: list(o.folds, FOLDS.filter((f) => !f.hold).map((f) => f.id)),
    flags: list(o.flags, ['seed']), got: list(o.got, PICKUPS.map((p) => p.id)),
    beaten: Array.isArray(o.beaten) ? o.beaten.filter((x): x is number => Number.isInteger(x) && x >= 0) : [],
    done: o.done === true,
  };
}

export class ProtoStore {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private storage: SaveStorage) {}
  async load(): Promise<ProtoSave> {
    try { return sanitizeProto(await this.storage.read(PROTO_SLOT)); } catch { return newSave(); }
  }
  /** Writes one after another, so two quick saves never mix. */
  write(s: ProtoSave): Promise<unknown> {
    const copy = structuredClone(s);
    this.pending = this.pending.then(() => this.storage.write(PROTO_SLOT, copy)).catch((e) => console.warn('[test room] save failed', e));
    return this.pending;
  }
}
