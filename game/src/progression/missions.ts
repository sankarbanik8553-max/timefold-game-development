import type { LevelDef } from '../levels/LevelData';
import { routeOf, type LevelRecord, type SaveData } from '../save/SaveData';
import { levelProgress } from './Progression';

/** Three stars per level. They mark how a level was finished; they buy nothing and unlock nothing. */
export type StarId = 'explorer' | 'unbroken' | 'racer';
export const MISSIONS: readonly { id: StarId; name: string; text: string }[] = [
  { id: 'explorer', name: 'Explorer', text: 'Find everything hidden in the level.' },
  { id: 'unbroken', name: 'Unbroken', text: 'Finish from the start without being pulled back.' },
  { id: 'racer', name: 'Outrun yourself', text: 'Finish faster than your Past Self.' },
];

/** Titles for stars earned over all levels. */
export const RANKS: readonly { stars: number; name: string }[] = [
  { stars: 0, name: 'Wanderer' },
  { stars: 4, name: 'Trailfinder' },
  { stars: 10, name: 'Timekeeper' },
  { stars: 16, name: 'Echo Knight' },
  { stars: 22, name: 'Chronarch' },
];
export const rankFor = (stars: number): string => [...RANKS].reverse().find((r) => stars >= r.stars)!.name;
export const starCount = (records: SaveData['records']): number => Object.values(records).reduce((n, r) => n + r.stars.length, 0);

export interface RunResult { time: number; /** Times pulled back to a waystone. */ falls: number; /** Played from the level's start, not resumed. */ whole: boolean }
export interface MissionOutcome { stars: StarId[]; fresh: StarId[]; best: number | null; previousBest: number | null; newBest: boolean }

/** Judges a finished run and updates the level's record. Earned stars are never taken away. */
export function finishRun(def: LevelDef, save: SaveData, run: RunResult): MissionOutcome {
  const old: LevelRecord = save.records[def.id] ?? { best: null, stars: [] };
  const p = levelProgress(def, save);
  const earned: StarId[] = [];
  if ([...Object.values(p.found), p.secrets].every(([f, t]) => f === t)) earned.push('explorer');
  if (run.whole && run.falls === 0) earned.push('unbroken');
  if (run.whole && old.best !== null && run.time < old.best) earned.push('racer');
  const fresh = earned.filter((s) => !old.stars.includes(s));
  const newBest = run.whole && (old.best === null || run.time < old.best);
  const stars = MISSIONS.map((m) => m.id).filter((s) => old.stars.includes(s) || earned.includes(s));
  const best = newBest ? run.time : old.best;
  save.records[def.id] = { best, stars, route: routeOf(def.id) };
  return { stars, fresh, best, previousBest: old.best, newBest };
}
