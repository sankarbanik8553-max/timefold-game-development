import type { LevelDef } from '../levels/LevelData';
import { finishRun, type MissionOutcome, type RunResult } from '../progression/missions';
import { STORY_FLAGS, collectibleKey, secretKey } from '../progression/Progression';
import type { SaveData } from '../save/SaveData';
import type { OpenStory } from './story';

/** What an open level writes into the game's own save. Plain functions, so that old saves can be tested against them. */

/** Every rebuilt level's own slot, for a new game. */
export const OPEN_SLOTS = ['open-ch1-1', 'open-ch1-2', 'open-ch1-3', 'open-ch1-4'] as const;

/** Things found in an earlier run stay found: they are not laid out again. */
export const foundBefore = (def: LevelDef, save: SaveData): string[] => (def.collectibles ?? []).filter((c) => save.collectibles[collectibleKey(def.id, c.id)]).map((c) => c.id);

/** A find, and the hidden place it lies in. */
export function recordFind(def: LevelDef, story: OpenStory, save: SaveData, id: string): void {
  const c = (def.collectibles ?? []).find((o) => o.id === id), key = collectibleKey(def.id, id);
  if (!c) return;
  if (!save.collectibles[key]) { if (c.kind === 'shard') save.timeShards++; if (c.kind === 'ruby') save.rubies++; }
  save.collectibles[key] = true;
  const place = story.secrets[id];
  if (place) save.collectibles[secretKey(def.id, place)] = true;
}

/** Powers and companions that belong to the story from here on. */
export function recordGoal(save: SaveData, id: string): void {
  if (id === 'core') save.storyFlags[STORY_FLAGS.timeCore] = true;
  if (id === 'mural') save.storyFlags[STORY_FLAGS.echoSight] = true;
  if (id === 'aerin' && !save.unlockedCharacters.includes('aerin')) save.unlockedCharacters.push('aerin');
}

export function recordCheckpoint(def: LevelDef, save: SaveData, id: string): void { save.checkpoint = { level: def.id, id }; }

export function recordFinish(def: LevelDef, save: SaveData, run: RunResult): MissionOutcome {
  if (!save.completedLevels.includes(def.number)) save.completedLevels.push(def.number);
  save.completedLevels.sort((a, b) => a - b);
  save.storyFlags[`level-${def.number}-complete`] = true;
  if (def.id === 'proto-forest-gate') save.storyFlags['proto-forest-gate-solved'] = true;
  save.checkpoint = null;
  delete save.levelState[def.id];
  return finishRun(def, save, run);
}

type Pair = [number, number];
/** Found and hidden, for the page at the end. */
export function counts(def: LevelDef, save: SaveData): { memories: Pair; relics: Pair; logs: Pair; shards: Pair; rubies: Pair; secrets: Pair } {
  const of = (kind: string): Pair => { const l = (def.collectibles ?? []).filter((c) => (c.kind ?? 'memory') === kind); return [l.filter((c) => save.collectibles[collectibleKey(def.id, c.id)]).length, l.length]; };
  const s = def.triggers.filter((t) => t.kind === 'secret');
  return { memories: of('memory'), relics: of('relic'), logs: of('log'), shards: of('shard'), rubies: of('ruby'), secrets: [s.filter((t) => save.collectibles[secretKey(def.id, t.id)]).length, s.length] };
}
