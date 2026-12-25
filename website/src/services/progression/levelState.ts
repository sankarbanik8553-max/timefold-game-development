import type { Level } from '../../data/types';
import { isLevelUnlocked } from '../game/gameSave';
import { regionById } from '../../data/regions';

/**
 * What a level marker shows. Milestone 1 knows only the creator's development status:
 * built levels are `available`, the rest `comingSoon` or `planned` (from their region).
 * `completed`, `current` and `locked` need saved player progress (Milestone 2) and are
 * produced here only when a progress record is passed in.
 */
export type MarkerState = 'completed' | 'current' | 'available' | 'locked' | 'comingSoon' | 'planned';

export interface PlayerProgress {
  completed: number[];
}

export function markerState(level: Level, progress?: PlayerProgress): MarkerState {
  if (!level.developed) return regionById(level.regionId)?.status === 'comingSoon' ? 'comingSoon' : 'planned';
  if (!progress) return 'available';
  if (progress.completed.includes(level.number)) return 'completed';
  const open = (n: number) => isLevelUnlocked(n, progress.completed);
  if (!open(level.number)) return 'locked';
  // the first one still to finish is where the player stands: also a level that was added behind them
  for (let n = 1; n < level.number; n++) if (open(n) && !progress.completed.includes(n)) return 'available';
  return 'current';
}

export const STATE_LABEL: Record<MarkerState, string> = {
  completed: 'Completed',
  current: 'Current',
  available: 'Developed — playable in the game',
  locked: 'Locked',
  comingSoon: 'Coming soon',
  planned: 'Planned',
};
