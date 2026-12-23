import { ECHO_WISP, SHADOWLING, THORN_CRAWLER, type EnemyConfig, type EnemyTier } from './EnemyConfig';

/**
 * Enemy progression (ENEMY_BIBLE.md):
 *  - Levels 1–2: no enemies (movement, Time Core and puzzles first),
 *  - Levels 3–7: basic enemies,
 *  - Levels 8–15: advanced, 16–30: elite, 31–50: legendary (later milestones).
 */
export const NO_ENEMY_LEVELS = { from: 1, to: 2 } as const;
export const TIER_BANDS: readonly { tier: EnemyTier; from: number; to: number }[] = [
  { tier: 'basic', from: 3, to: 7 },
  { tier: 'advanced', from: 8, to: 15 },
  { tier: 'elite', from: 16, to: 30 },
  { tier: 'legendary', from: 31, to: 50 },
];

/**
 * Enemies named in the design brief that are not built yet. They have no stats and
 * can't be spawned (later milestones).
 */
const PLANNED: readonly Pick<EnemyConfig, 'id' | 'name' | 'tier' | 'firstLevel' | 'description'>[] = [
  { id: 'crystalStalker', name: 'Crystal Stalker', tier: 'advanced', firstLevel: 8, description: 'Planned (Enemy Milestone 4).' },
  { id: 'chronariDrone', name: 'Chronari Drone', tier: 'advanced', firstLevel: 8, description: 'Planned (Enemy Milestone 4).' },
  { id: 'riftHound', name: 'Rift Hound', tier: 'advanced', firstLevel: 8, description: 'Planned (Enemy Milestone 4).' },
  { id: 'memoryPhantom', name: 'Memory Phantom', tier: 'advanced', firstLevel: 8, description: 'Planned (Enemy Milestone 4).' },
];

export interface PlannedEnemy {
  id: string;
  name: string;
  tier: EnemyTier;
  firstLevel: number;
  description: string;
  status: 'planned';
}

export const ENEMIES: Readonly<Record<string, EnemyConfig>> = {
  [SHADOWLING.id]: SHADOWLING,
  [THORN_CRAWLER.id]: THORN_CRAWLER,
  [ECHO_WISP.id]: ECHO_WISP,
};
export const PLANNED_ENEMIES: readonly PlannedEnemy[] = PLANNED.map((p) => ({ ...p, status: 'planned' as const }));

/** A playable enemy config, or undefined for unknown and planned ids. */
export function getEnemy(id: string): EnemyConfig | undefined {
  return ENEMIES[id];
}

/** Tier allowed at a campaign level; null where no enemies may appear. */
export function tierForLevel(level: number): EnemyTier | null {
  return TIER_BANDS.find((b) => level >= b.from && level <= b.to)?.tier ?? null;
}

/** Can this enemy appear in this level? (Tier band and first appearance.) */
export function enemyAllowedIn(cfg: Pick<EnemyConfig, 'tier' | 'firstLevel'>, level: number): boolean {
  return tierForLevel(level) === cfg.tier && level >= cfg.firstLevel;
}
