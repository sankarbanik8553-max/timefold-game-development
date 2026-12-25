/**
 * Read-only view of the TIMEFOLD game's own save, plus its settings.
 *
 * The game (game/, src/save/SaveSystem.ts) keeps one save in IndexedDB:
 * database `timefold`, store `saves`, key `slot1`. When the game is served from this site
 * (`game/`), both share an origin, so the lobby can show real progress and Play Game can
 * continue the real checkpoint. Nothing here invents progress: no record means a new player.
 *
 * The pure helpers below mirror the game's rules (src/progression/Progression.ts
 * `isLevelUnlocked` / `continueTarget`); tests/gameSave.test.ts checks them against the game.
 */

export const GAME_DB = 'timefold';
export const GAME_STORE = 'saves';
export const GAME_SLOT = 'slot1';
export const SAVE_VERSION = 2;
/** Session hand-off the game reads on start (src/levels/campaign.ts AUTOSTART_KEY). */
export const AUTOSTART_KEY = 'timefold:autostart';

import { MISSIONS, type LevelRecord } from '../../data/missions';
import { recruitWithRubies, stateFromSave, type RecruitBlock } from '../../characters/CharacterUnlockSystem';

/** The Ruby on the road of Level 12: the story event that opens the wallet (game/src/levels/data/answeringDark.ts). */
export const FIRST_RUBY = 'ch5-answering-dark:ruby-first';

/** Built campaign levels: number → the game's level id (src/levels/campaign.ts CAMPAIGN_LEVELS). */
export const BUILT_GAME_LEVELS: readonly { number: number; id: string }[] = [
  { number: 1, id: 'ch1-waking-grove' },
  { number: 2, id: 'proto-forest-gate' },
  { number: 3, id: 'ch1-thornwood' },
  { number: 4, id: 'ch1-heartwood' },
  { number: 5, id: 'ch2-drowned-causeway' },
  { number: 6, id: 'ch2-stillwater-vault' },
  { number: 7, id: 'ch3-prism-road' },
  { number: 8, id: 'ch3-stillpoint' },
  { number: 9, id: 'ch4-gear-street' },
  { number: 10, id: 'ch4-workshop' },
  { number: 11, id: 'ch4-wardens-works' },
  { number: 12, id: 'ch5-answering-dark' },
  { number: 13, id: 'ch5-memory-well' },
  { number: 14, id: 'ch5-crystal-cathedral' },
  { number: 15, id: 'ch5-lost-settlement' },
  { number: 16, id: 'ch5-memory-labyrinth' },
  { number: 17, id: 'ch5-shattered-observatory' },
  { number: 18, id: 'ch5-heart-of-echoes' },
  { number: 19, id: 'ch5-guardian-of-the-caverns' },
  { number: 20, id: 'ch6-ascending-frontier' },
  { number: 21, id: 'ch6-frozen-timeline' },
];

export type GraphicsSetting = 'auto' | 'low' | 'medium' | 'high';

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  graphics: GraphicsSetting;
  cameraSensitivity: number;
  showTouchControls: 'auto' | 'on' | 'off';
  reduceMotion: boolean;
  textSpeed: number;
  characterStyle: 'classic' | 'sculpted';
  /** Show the echo of the best run while replaying a level. */
  pastSelf: boolean;
}

export interface GameSaveView {
  /** A save record exists in this browser. */
  exists: boolean;
  completedLevels: number[];
  unlockedCharacters: string[];
  checkpoint: { level: string; id: string } | null;
  timeShards: number;
  /** Rubies left to spend, whether the wallet is open yet, and who was recruited with them. */
  rubies: number;
  wallet: boolean;
  recruited: string[];
  /** Things found in the levels: memories, relics, logs, shards and hidden rooms. */
  discoveries: number;
  /** Ids of earned badges (game/src/progression/achievements.ts). */
  achievements: string[];
  /** Best time and stars per level id. */
  records: Record<string, LevelRecord>;
  settings: GameSettings;
}

export function defaultSettings(): GameSettings {
  return {
    musicVolume: 0.7, sfxVolume: 0.8, graphics: 'auto', cameraSensitivity: 1,
    showTouchControls: 'auto', reduceMotion: false, textSpeed: 1, characterStyle: 'sculpted', pastSelf: true,
  };
}

export const NO_SAVE: GameSaveView = {
  exists: false, completedLevels: [], unlockedCharacters: ['aaron'], checkpoint: null, timeShards: 0, rubies: 0, wallet: false, recruited: [], discoveries: 0, achievements: [], records: {},
  settings: defaultSettings(),
};

const clamp = (v: unknown, min: number, max: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);

export function sanitizeSettings(raw: unknown, fromV1 = false): GameSettings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = defaultSettings();
  return {
    musicVolume: clamp(s.musicVolume, 0, 1, d.musicVolume),
    sfxVolume: clamp(s.sfxVolume, 0, 1, d.sfxVolume),
    graphics: oneOf(s.graphics, ['auto', 'low', 'medium', 'high'] as const, 'auto'),
    cameraSensitivity: clamp(s.cameraSensitivity, 0.5, 1.5, 1),
    showTouchControls: oneOf(s.showTouchControls, ['auto', 'on', 'off'] as const, 'auto'),
    reduceMotion: typeof s.reduceMotion === 'boolean' ? s.reduceMotion : false,
    textSpeed: clamp(s.textSpeed, 0.5, 3, 1),
    characterStyle: !fromV1 && s.characterStyle === 'classic' ? 'classic' : 'sculpted',
    pastSelf: s.pastSelf !== false,
  };
}

function sanitizeRecords(v: unknown): Record<string, LevelRecord> {
  const all = (v && typeof v === 'object' ? v : {}) as Record<string, { best?: unknown; stars?: unknown; route?: unknown } | null>;
  const out: Record<string, LevelRecord> = {};
  for (const { id } of BUILT_GAME_LEVELS) {
    const r = all[id];
    if (!r || typeof r !== 'object') continue;
    const stars = Array.isArray(r.stars) ? r.stars : [];
    out[id] = {
      // times from before the roads grew longer (no `route`, see ROUTE in the game's SaveData) are not shown
      best: r.route === 2 && typeof r.best === 'number' && Number.isFinite(r.best) && r.best > 0 ? r.best : null,
      stars: MISSIONS.map((m) => m.id).filter((s) => stars.includes(s)),
    };
  }
  return out;
}

/** Same validation as the game's sanitizeSave, for the fields the website reads. Never throws. */
export function sanitizeView(raw: unknown): GameSaveView {
  if (!raw || typeof raw !== 'object') return { ...NO_SAVE, settings: defaultSettings() };
  const r = raw as Record<string, unknown>;
  const fromV1 = typeof r.version !== 'number' || r.version < 2;
  const chars = ['aaron', 'aerin', 'kael', 'nyra'];
  const cp = r.checkpoint as Record<string, unknown> | null | undefined;
  return {
    exists: true,
    completedLevels: Array.isArray(r.completedLevels)
      ? [...new Set(r.completedLevels.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 50))].sort((a, b) => a - b)
      : [],
    unlockedCharacters: Array.isArray(r.unlockedCharacters)
      ? [...new Set(['aaron', ...r.unlockedCharacters.filter((c): c is string => chars.includes(c as string))])]
      : ['aaron'],
    checkpoint: cp && typeof cp === 'object' && typeof cp.level === 'string' && typeof cp.id === 'string'
      ? { level: cp.level, id: cp.id } : null,
    timeShards: Number.isInteger(r.timeShards) ? Math.max(0, r.timeShards as number) : 0,
    rubies: Number.isInteger(r.rubies) ? Math.max(0, r.rubies as number) : 0,
    wallet: Boolean(r.collectibles && typeof r.collectibles === 'object' && (r.collectibles as Record<string, unknown>)[FIRST_RUBY] === true),
    recruited: Array.isArray(r.recruited) ? [...new Set(r.recruited.filter((c): c is string => typeof c === 'string'))] : [],
    discoveries: r.collectibles && typeof r.collectibles === 'object' ? Object.values(r.collectibles).filter((x) => x === true).length : 0,
    achievements: Array.isArray(r.achievements) ? [...new Set(r.achievements.filter((a): a is string => typeof a === 'string'))] : [],
    records: sanitizeRecords(r.records),
    settings: sanitizeSettings(r.settings, fromV1),
  };
}

export function isLevelUnlocked(n: number, completed: readonly number[]): boolean {
  return n === 1 || completed.includes(n - 1);
}

export interface PlayTarget {
  level: number;
  /** resume = continue from the saved checkpoint; play = start the level from its beginning. */
  mode: 'resume' | 'play';
}

/** The game's Continue rule: the saved checkpoint's level, else the next unlocked, unfinished built level. */
export function continueTarget(view: GameSaveView): PlayTarget | null {
  if (view.checkpoint) {
    const def = BUILT_GAME_LEVELS.find((d) => d.id === view.checkpoint!.level);
    if (def) return { level: def.number, mode: 'resume' };
  }
  if (view.completedLevels.length === 0) return null;
  const next = BUILT_GAME_LEVELS.find((d) => !view.completedLevels.includes(d.number) && isLevelUnlocked(d.number, view.completedLevels));
  return next ? { level: next.number, mode: 'play' } : null;
}

/** What Play Game starts: Continue when there is something to continue, otherwise Level 1. Never a locked or unbuilt level. */
export function playTarget(view: GameSaveView): PlayTarget & { kind: 'continue' | 'start' | 'replay' } {
  const c = continueTarget(view);
  if (c) return { ...c, kind: 'continue' };
  // Every built level finished: replay the last one from its start.
  if (view.completedLevels.length > 0) return { level: BUILT_GAME_LEVELS[BUILT_GAME_LEVELS.length - 1].number, mode: 'play', kind: 'replay' };
  return { level: 1, mode: 'play', kind: 'start' };
}

/** Can this level be started from the website right now? Built and unlocked by the save. */
export function canPlayLevel(n: number, view: GameSaveView): boolean {
  return BUILT_GAME_LEVELS.some((d) => d.number === n) && isLevelUnlocked(n, view.completedLevels);
}

// ------------------------------------------------------------------ IndexedDB access

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
    // Same version and upgrade as the game, so whichever opens first creates the same store.
    const req = indexedDB.open(GAME_DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(GAME_STORE)) req.result.createObjectStore(GAME_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function rawRead(): Promise<unknown> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction(GAME_STORE, 'readonly').objectStore(GAME_STORE).get(GAME_SLOT);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally { db.close(); }
}

async function rawWrite(data: unknown): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(GAME_STORE, 'readwrite');
      tx.objectStore(GAME_STORE).put(data, GAME_SLOT);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function readGameSave(): Promise<GameSaveView> {
  try {
    return sanitizeView(await rawRead());
  } catch {
    return { ...NO_SAVE, settings: defaultSettings() };
  }
}

/**
 * Changes only the settings of the game's save; progress is copied through untouched.
 * With no save yet, writes the game's own default (empty) save carrying these settings.
 */
export async function writeGameSettings(patch: Partial<GameSettings>): Promise<GameSaveView> {
  const raw = await rawRead();
  const base: Record<string, unknown> = raw && typeof raw === 'object'
    ? { ...(raw as Record<string, unknown>) }
    : {
        version: SAVE_VERSION, completedLevels: [], unlockedCharacters: ['aaron'], checkpoint: null, collectibles: {},
        achievements: [], timeShards: 0, records: {}, storyFlags: {}, levelState: {}, settings: defaultSettings(), updatedAt: 0,
      };
  const fromV1 = typeof base.version !== 'number' || (base.version as number) < 2;
  const settings = sanitizeSettings({ ...sanitizeSettings(base.settings, fromV1), ...patch });
  // A v1 save is migrated by the game on its next load; keep its version so that migration still runs.
  await rawWrite({ ...base, settings, updatedAt: Date.now() });
  return sanitizeView({ ...base, settings });
}

/**
 * Recruit a character with Rubies. The save is read, checked and written in one database
 * transaction, so a double tap or a second tab can never pay twice or go below zero.
 */
export async function recruitInSave(id: string): Promise<{ ok: true; view: GameSaveView } | { ok: false; reason: RecruitBlock }> {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(GAME_STORE, 'readwrite');
      const store = tx.objectStore(GAME_STORE);
      let result: { ok: true; view: GameSaveView } | { ok: false; reason: RecruitBlock };
      const req = store.get(GAME_SLOT);
      req.onsuccess = () => {
        const raw = req.result as Record<string, unknown> | undefined;
        const r = recruitWithRubies(id, stateFromSave(sanitizeView(raw)));
        if (!r.ok) { result = r; return; }
        const next = { ...raw, rubies: r.state.rubies, recruited: r.state.purchased, updatedAt: Date.now() };
        store.put(next, GAME_SLOT);
        result = { ok: true, view: sanitizeView(next) };
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
