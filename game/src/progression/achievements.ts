import type { LevelDef } from '../levels/LevelData';
import type { SaveData } from '../save/SaveData';
import { CHAPTERS } from '../config/levels';
import { STORY_FLAGS, levelProgress } from './Progression';

/** Achievement badges (spec §13.6). Earned from save data only, so they can never be faked by UI state. */
export interface Badge {
  id: string;
  name: string;
  text: string;
  /** spec §13.6 category */
  kind: 'story' | 'exploration' | 'collectible' | 'puzzle';
  earned: (save: SaveData, built: readonly LevelDef[]) => boolean;
}

const chapterLevels = (id: number, built: readonly LevelDef[]) => {
  const nums = CHAPTERS.find((c) => c.id === id)?.levels ?? [];
  return built.filter((d) => nums.includes(d.number));
};

const finishedAll = (id: number, built: readonly LevelDef[], ok: (d: LevelDef) => boolean) => {
  const lv = chapterLevels(id, built);
  return lv.length === CHAPTERS[id - 1].levels.length && lv.every(ok);
};

export const BADGES: Badge[] = [
  {
    id: 'time-core', name: 'Time Core Bearer', kind: 'story', text: 'Found the Time Core in the Waking Grove.',
    earned: (s) => s.storyFlags[STORY_FLAGS.timeCore] === true,
  },
  {
    id: 'echo-sight', name: 'Echo Seer', kind: 'story', text: 'Awakened Echo Sight at the Chronari mural.',
    earned: (s) => s.storyFlags[STORY_FLAGS.echoSight] === true,
  },
  {
    id: 'aerin', name: 'Friend of the Forest', kind: 'story', text: 'Aerin joined the journey.',
    earned: (s) => s.unlockedCharacters.includes('aerin'),
  },
  {
    id: 'chapter-1', name: 'The Forest Remembers', kind: 'puzzle', text: 'Restored the Heartwood and completed Chapter 1.',
    earned: (s, b) => finishedAll(1, b, (d) => s.completedLevels.includes(d.number)),
  },
  {
    id: 'ch1-secrets', name: 'Pathfinder', kind: 'exploration', text: 'Discovered every hidden room in the Ancient Forest.',
    earned: (s, b) => {
      const lv = chapterLevels(1, b);
      return lv.length === CHAPTERS[0].levels.length && lv.every((d) => {
        const p = levelProgress(d, s).secrets;
        return p[0] === p[1];
      });
    },
  },
  {
    id: 'ch1-collector', name: 'Chronari Archivist', kind: 'collectible', text: 'Found every relic, memory, log and Time Shard in the Ancient Forest.',
    earned: (s, b) => {
      const lv = chapterLevels(1, b);
      return lv.length === CHAPTERS[0].levels.length && lv.every((d) => Object.values(levelProgress(d, s).found).every(([f, t]) => f === t));
    },
  },
];

/** Badges newly earned by the current save (not yet in `save.achievements`). */
export function newlyEarned(save: SaveData, built: readonly LevelDef[]): Badge[] {
  return BADGES.filter((b) => !save.achievements.includes(b.id) && b.earned(save, built));
}
