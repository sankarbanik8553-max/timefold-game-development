import { FIRST_ORDER, idOfLevel, isBuiltId, num } from '../config/levels';
import type { CharacterId } from '../config/characters';
import type { StarId } from '../progression/missions';
import type { GraphicsQuality } from '../config/graphics';

/**
 * v2: sculpted characters became the default style (v1 saves are moved over once).
 * v3: finished levels are kept by id (`completed`), so numbers may move when levels are added.
 */
export const SAVE_VERSION = 3;

export interface Settings {
  musicVolume: number;   // 0..1
  sfxVolume: number;     // 0..1
  graphics: GraphicsQuality | 'auto';
  cameraSensitivity: number; // 0.5..1.5
  showTouchControls: 'auto' | 'on' | 'off';
  reduceMotion: boolean;
  textSpeed: number; // characters/sec multiplier
  /** 'sculpted' = rigged Meshy models (default); 'classic' = procedural box characters. */
  characterStyle: 'classic' | 'sculpted';
  /** Show the echo of the best run while replaying a level. */
  pastSelf: boolean;
}

/** Best whole run (seconds) and the stars earned in one level. */
/** Raised when the levels change length: best times from before can't be beaten or replayed fairly. */
export const ROUTE = 2;
export interface LevelRecord { best: number | null; stars: StarId[]; route?: number }

export interface SaveData {
  version: number;
  /** Today's numbers of the finished levels. Worked out from `completed` when a save is read. */
  completedLevels: number[];
  /** Ids of the finished levels: what a save really keeps. */
  completed: string[];
  unlockedCharacters: CharacterId[];
  checkpoint: { level: string; id: string } | null;
  collectibles: Record<string, boolean>;
  achievements: string[];
  timeShards: number;
  /** Rubies in the wallet: found from Level 12 on, spent on the website's Characters page. */
  rubies: number;
  /** Characters recruited with Rubies there. The game keeps the list; it has no levels for them yet. */
  recruited: string[];
  /** Per level id. */
  records: Record<string, LevelRecord>;
  storyFlags: Record<string, boolean>;
  /** Per-level mechanism state (used murals, solved puzzles) so Continue resumes consistently. */
  levelState: Record<string, LevelMechState>;
  settings: Settings;
  updatedAt: number;
}

export interface LevelMechState {
  used: string[];
  solved: string[];
}

export function defaultSettings(): Settings {
  return {
    musicVolume: 0.7,
    sfxVolume: 0.8,
    graphics: 'auto',
    cameraSensitivity: 1,
    showTouchControls: 'auto',
    reduceMotion: false,
    textSpeed: 1,
    characterStyle: 'sculpted',
    pastSelf: true,
  };
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    completedLevels: [],
    completed: [],
    unlockedCharacters: ['aaron'],
    checkpoint: null,
    collectibles: {},
    achievements: [],
    timeShards: 0,
    rubies: 0,
    recruited: [],
    records: {},
    storyFlags: {},
    levelState: {},
    settings: defaultSettings(),
    updatedAt: 0,
  };
}

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length <= 64))] : [];

function sanitizeLevelState(v: unknown): Record<string, LevelMechState> {
  const out: Record<string, LevelMechState> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, st] of Object.entries(v as Record<string, unknown>)) {
    if (!st || typeof st !== 'object') continue;
    const o = st as Record<string, unknown>;
    out[k] = { used: strList(o.used), solved: strList(o.solved) };
  }
  return out;
}

/** The finished levels of any save. Up to version 2 they were numbers in the first order. */
export function finishedIds(r: Record<string, unknown>): string[] {
  if (typeof r.version === 'number' && r.version >= 3) return strList(r.completed);
  const old = Array.isArray(r.completedLevels) ? r.completedLevels : [];
  return [...new Set(old.flatMap((n) => (Number.isInteger(n) ? FIRST_ORDER[(n as number) - 1] ?? [] : [])))];
}
/** What goes into the store: the ids follow the numbers in use. */
export const forStore = (d: SaveData): SaveData => ({
  ...d, completed: [...new Set([...d.completed, ...d.completedLevels.flatMap((n) => idOfLevel(n) ?? [])])],
});

const STAR_IDS: readonly StarId[] = ['explorer', 'unbroken', 'racer'];
function sanitizeRecords(v: unknown): Record<string, LevelRecord> {
  const out: Record<string, LevelRecord> = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
  for (const [k, r] of Object.entries(v as Record<string, unknown>)) {
    if (!r || typeof r !== 'object') continue;
    const { best, stars, route } = r as { best?: unknown; stars?: unknown; route?: unknown };
    out[k] = {
      best: route === ROUTE && typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null,
      stars: Array.isArray(stars) ? STAR_IDS.filter((s) => stars.includes(s)) : [],
      route: ROUTE,
    };
  }
  return out;
}

const clamp = (v: unknown, min: number, max: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;

/**
 * Validate & migrate unknown data into a safe SaveData. Never throws: corrupted
 * or missing fields fall back to defaults (spec §20).
 */
export function sanitizeSave(raw: unknown): SaveData {
  const d = defaultSave();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<SaveData> & Record<string, unknown>;
  // v1 → v2: v1 saved 'classic' as the old default, so every v1 save moves to the new default once.
  const fromV1 = typeof r.version !== 'number' || r.version < 2;
  const finished = finishedIds(r);
  const validChars = ['aaron', 'aerin', 'kael', 'nyra'];
  const s = (r.settings ?? {}) as Partial<Settings>;
  return {
    version: SAVE_VERSION,
    completedLevels: finished.filter(isBuiltId).map(num).sort((a, b) => a - b),
    completed: finished,
    unlockedCharacters: Array.isArray(r.unlockedCharacters)
      ? ([...new Set(['aaron', ...r.unlockedCharacters.filter((c) => validChars.includes(c as string))])] as CharacterId[])
      : d.unlockedCharacters,
    checkpoint:
      r.checkpoint && typeof r.checkpoint === 'object' && typeof r.checkpoint.level === 'string' && typeof r.checkpoint.id === 'string'
        ? { level: r.checkpoint.level, id: r.checkpoint.id }
        : null,
    collectibles: r.collectibles && typeof r.collectibles === 'object' ? { ...r.collectibles } : {},
    achievements: Array.isArray(r.achievements) ? r.achievements.filter((a) => typeof a === 'string') : [],
    timeShards: Math.floor(clamp(r.timeShards, 0, 1e6, 0)),
    rubies: Math.floor(clamp(r.rubies, 0, 1e6, 0)),
    recruited: Array.isArray(r.recruited) ? [...new Set(r.recruited.filter((c): c is string => typeof c === 'string'))] : [],
    records: sanitizeRecords(r.records),
    storyFlags: r.storyFlags && typeof r.storyFlags === 'object' ? { ...r.storyFlags } : {},
    levelState: sanitizeLevelState(r.levelState),
    settings: {
      musicVolume: clamp(s.musicVolume, 0, 1, d.settings.musicVolume),
      sfxVolume: clamp(s.sfxVolume, 0, 1, d.settings.sfxVolume),
      graphics: ['auto', 'low', 'medium', 'high'].includes(s.graphics as string) ? s.graphics! : 'auto',
      cameraSensitivity: clamp(s.cameraSensitivity, 0.5, 1.5, 1),
      showTouchControls: ['auto', 'on', 'off'].includes(s.showTouchControls as string) ? s.showTouchControls! : 'auto',
      reduceMotion: typeof s.reduceMotion === 'boolean' ? s.reduceMotion : false,
      textSpeed: clamp(s.textSpeed, 0.5, 3, 1),
      characterStyle: !fromV1 && s.characterStyle === 'classic' ? 'classic' : 'sculpted',
      pastSelf: s.pastSelf !== false,
    },
    updatedAt: clamp(r.updatedAt, 0, Number.MAX_SAFE_INTEGER, 0),
  };
}
