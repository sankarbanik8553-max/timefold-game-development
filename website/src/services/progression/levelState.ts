import type { Level } from '../../data/types';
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
  const firstOpen = Math.max(0, ...progress.completed) + 1;
  if (level.number === firstOpen) return 'current';
  return level.number < firstOpen ? 'available' : 'locked';
}

export const STATE_LABEL: Record<MarkerState, string> = {
  completed: 'Completed',
  current: 'Current',
  available: 'Developed — playable in the game',
  locked: 'Locked',
  comingSoon: 'Coming soon',
  planned: 'Planned',
};
