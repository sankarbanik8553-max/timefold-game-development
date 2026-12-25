import type { CollectibleKind, LevelDef } from '../levels/LevelData';
import type { SaveData } from '../save/SaveData';
import { CHAPTERS } from '../config/levels';

/**
 * Campaign progression (spec §10, §13), engine-independent and unit-tested.
 *  - Level 1 is always playable; Level n unlocks when Level n-1 is completed, and stays open once finished.
 *  - Only levels that are built can be played; the rest of the 20 are shown as
 *    "in development", never faked.
 *  - Collectibles and hidden rooms are saved as `${levelId}:${id}` and
 *    `${levelId}:secret:${id}` keys in `save.collectibles`.
 */

export const STORY_FLAGS = {
  timeCore: 'time-core-found',
  echoSight: 'echo-sight-awakened',
} as const;

export function isLevelUnlocked(n: number, completed: readonly number[]): boolean {
  // a finished level stays open when a new one is put in front of it
  return n === 1 || completed.includes(n) || completed.includes(n - 1);
}

export function collectibleKey(levelId: string, id: string): string {
  return `${levelId}:${id}`;
}
export function secretKey(levelId: string, id: string): string {
  return `${levelId}:secret:${id}`;
}

export interface LevelProgress {
  number: number;
  name: string;
  built: boolean;
  unlocked: boolean;
  completed: boolean;
  /** found / total per collectible kind (spec §13.1–13.4). */
  found: Record<CollectibleKind, [number, number]>;
  /** Hidden rooms (spec §13.5). */
  secrets: [number, number];
}

const KINDS: CollectibleKind[] = ['memory', 'relic', 'log', 'shard', 'ruby'];

export function levelProgress(def: LevelDef, save: SaveData): LevelProgress {
  const have = (k: string) => save.collectibles[k] === true;
  const found = {} as Record<CollectibleKind, [number, number]>;
  for (const kind of KINDS) {
    const list = (def.collectibles ?? []).filter((c) => c.kind === kind);
    found[kind] = [list.filter((c) => have(collectibleKey(def.id, c.id))).length, list.length];
  }
  const secrets = def.triggers.filter((t) => t.kind === 'secret');
  return {
    number: def.number,
    name: def.name,
    built: true,
    unlocked: isLevelUnlocked(def.number, save.completedLevels),
    completed: save.completedLevels.includes(def.number),
    found,
    secrets: [secrets.filter((t) => have(secretKey(def.id, t.id))).length, secrets.length],
  };
}

export interface ChapterProgress {
  id: number;
  name: string;
  levels: (LevelProgress | { number: number; built: false })[];
  built: boolean;
  completed: boolean;
}

/** Every chapter of the campaign, with built levels filled in from the save. */
export function campaignProgress(built: readonly LevelDef[], save: SaveData): ChapterProgress[] {
  return CHAPTERS.map((c) => {
    const levels = c.levels.map((n) => {
      const def = built.find((d) => d.number === n);
      return def ? levelProgress(def, save) : { number: n, built: false as const };
    });
    return {
      id: c.id,
      name: c.name,
      levels,
      built: levels.every((l) => l.built),
      completed: c.levels.every((n) => save.completedLevels.includes(n)),
    };
  });
}

/**
 * Where Continue goes: the saved checkpoint's level, else the first built level
 * that is unlocked and not completed. Null when there is nothing to continue.
 */
export function continueTarget(built: readonly LevelDef[], save: SaveData): { level: number; resume: boolean } | null {
  if (save.checkpoint) {
    const def = built.find((d) => d.id === save.checkpoint!.level);
    if (def) return { level: def.number, resume: true };
  }
  if (save.completedLevels.length === 0) return null;
  const next = [...built]
    .sort((a, b) => a.number - b.number)
    .find((d) => !save.completedLevels.includes(d.number) && isLevelUnlocked(d.number, save.completedLevels));
  return next ? { level: next.number, resume: false } : null;
}

/** The next built level after `n`, if any. */
export function nextBuiltLevel(built: readonly LevelDef[], n: number): LevelDef | undefined {
  return built.find((d) => d.number === n + 1);
}

/** Is a story ability available in this level? Earlier levels taught it; or the save/the level grants it. */
export function hasTimeCore(def: LevelDef, save: SaveData, takenHere: boolean): boolean {
  const altarHere = (def.interactables ?? []).some((i) => i.kind === 'timeCore');
  if (!altarHere) return true; // every other level is played with the Core
  return takenHere || save.storyFlags[STORY_FLAGS.timeCore] === true;
}

export function hasEchoSight(def: LevelDef, save: SaveData): boolean {
  if (def.startAbilities?.echoSight) return true;
  if (save.storyFlags[STORY_FLAGS.echoSight]) return true;
  // the mural in Level 2 awakens Echo Sight; campaign levels after it start with it
  return !def.preview && def.number > 2;
}

/**
 * The chapter's closing words are shown after its last level, even when they were written for an earlier one:
 * levels may be added behind it. A level in between keeps words of its own only if later ones follow in the chapter.
 */
export function endingFor(def: LevelDef, built: readonly LevelDef[]): LevelDef['chapterEnding'] {
  const chapter = built.filter((d) => d.chapter === def.chapter);
  const closing = [...chapter].reverse().find((d) => d.chapterEnding);
  if (def.number === CHAPTERS.find((c) => c.id === def.chapter)?.levels.at(-1)) return closing?.chapterEnding;
  return def === closing && chapter.at(-1) !== def ? undefined : def.chapterEnding;
}
