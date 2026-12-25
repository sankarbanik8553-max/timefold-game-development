import { TOTAL_LEVELS, chapterForLevel } from '../config/levels';
import type { SaveData } from '../save/SaveData';

/**
 * What a finished level gives (docs/REWARDS.md): Time Shards, counted over the whole game and never spent.
 * Enough of them light the weapon in a new colour, worn at once. Looks only: no level needs a reward, and
 * nothing here can be bought.
 */
export const PAY = { first: 5, star: 3, chapter: 15, again: 1 } as const;

export interface BladeLight { shards: number; name: string; color: string }
export const BLADE_LIGHTS: readonly BladeLight[] = [
  { shards: 15, name: 'Dawn Light', color: '#ffd27a' },
  { shards: 60, name: 'Rose Light', color: '#ff9db0' },
  { shards: 130, name: 'Aurora Light', color: '#8effc9' },
  { shards: 220, name: 'Star Light', color: '#e8ecff' },
];
export const lightFor = (shards: number): BladeLight | null => [...BLADE_LIGHTS].reverse().find((l) => shards >= l.shards) ?? null;
export const nextLight = (shards: number): BladeLight | null => BLADE_LIGHTS.find((l) => shards < l.shards) ?? null;

export interface LevelReward {
  lines: { text: string; shards: number }[];
  total: number;
  before: number;
  after: number;
  /** A light won by this run. */
  won: BladeLight | null;
  next: BladeLight | null;
}

/**
 * Pays for a finished level. Call it after the level was added to the save's finished levels.
 * `first`: it was not finished before. `freshStars`: stars earned by this run.
 */
export function payLevel(save: SaveData, level: number, first: boolean, freshStars: number): LevelReward {
  const lines: LevelReward['lines'] = [];
  const add = (text: string, shards: number) => { if (shards > 0) lines.push({ text, shards }); };
  add(first ? 'Level finished' : 'Played again', first ? PAY.first : PAY.again);
  add(freshStars > 1 ? `${freshStars} new stars` : 'New star', freshStars * PAY.star);
  const chapter = level <= TOTAL_LEVELS ? chapterForLevel(level) : undefined;
  // once per chapter, also if levels are added to it later
  const paid = `paid:chapter-${chapter?.id}`;
  if (first && chapter && !save.storyFlags[paid] && chapter.levels.every((n) => save.completedLevels.includes(n))) {
    save.storyFlags[paid] = true;
    add('Chapter finished', PAY.chapter);
  }
  const total = lines.reduce((n, l) => n + l.shards, 0);
  const before = save.timeShards;
  const after = (save.timeShards = before + total);
  const light = lightFor(after);
  return { lines, total, before, after, won: light !== lightFor(before) ? light : null, next: nextLight(after) };
}
