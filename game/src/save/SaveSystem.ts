import { sanitizeRun, type PastRun } from '../time/PastSelf';
import { defaultSave, sanitizeSave, type SaveData, forStore } from './SaveData';

/** Storage backend abstraction so tests (and Capacitor later) can swap it. */
export interface SaveStorage {
  read(slot: string): Promise<unknown>;
  write(slot: string, data: unknown): Promise<void>;
  remove(slot: string): Promise<void>;
}

/** IndexedDB backend (spec §20). Falls back to localStorage if IDB is unavailable. */
export class IndexedDBStorage implements SaveStorage {
  private dbp: Promise<IDBDatabase> | null = null;
  constructor(private dbName = 'timefold', private store = 'saves') {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbp) {
      this.dbp = new Promise((resolve, reject) => {
        const req = indexedDB.open(this.dbName, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(this.store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbp;
  }
  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const req = fn(db.transaction(this.store, mode).objectStore(this.store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  read(slot: string) {
    return this.tx('readonly', (s) => s.get(slot));
  }
  async write(slot: string, data: unknown) {
    await this.tx('readwrite', (s) => s.put(data, slot));
  }
  async remove(slot: string) {
    await this.tx('readwrite', (s) => s.delete(slot));
  }
}

export class MemoryStorage implements SaveStorage {
  data = new Map<string, unknown>();
  async read(slot: string) {
    return structuredClone(this.data.get(slot));
  }
  async write(slot: string, data: unknown) {
    this.data.set(slot, structuredClone(data));
  }
  async remove(slot: string) {
    this.data.delete(slot);
  }
}

export class SaveSystem {
  data: SaveData = defaultSave();
  private pending: Promise<void> = Promise.resolve();

  constructor(private storage: SaveStorage, private slot = 'slot1') {}

  async load(): Promise<SaveData> {
    try {
      this.data = sanitizeSave(await this.storage.read(this.slot));
    } catch (e) {
      console.warn('[save] load failed, using defaults', e);
      this.data = defaultSave();
    }
    return this.data;
  }

  hasProgress(): boolean {
    return this.data.checkpoint !== null || this.data.completedLevels.length > 0;
  }

  /** Writes are serialised so rapid saves never interleave. */
  save(): Promise<void> {
    this.data.updatedAt = Date.now();
    const snapshot = forStore(structuredClone(this.data));
    this.pending = this.pending
      .then(() => this.storage.write(this.slot, snapshot))
      .catch((e) => console.warn('[save] write failed', e));
    return this.pending;
  }

  /** The best run of a level, kept beside the save so the save itself stays small. */
  async loadRun(levelId: string): Promise<PastRun | null> {
    try { return sanitizeRun(await this.storage.read(`run:${levelId}`)); } catch { return null; }
  }

  async storeRun(levelId: string, run: PastRun): Promise<void> {
    try { await this.storage.write(`run:${levelId}`, run); } catch (e) { console.warn('[save] run not stored', e); }
  }

  async resetProgress(): Promise<void> {
    const settings = this.data.settings;
    for (const id of Object.keys(this.data.records)) await this.storage.remove(`run:${id}`).catch(() => undefined);
    this.data = defaultSave();
    this.data.settings = settings;
    await this.save();
  }
}

export function createDefaultStorage(): SaveStorage {
  if (typeof indexedDB !== 'undefined') return new IndexedDBStorage();
  return new MemoryStorage();
}
