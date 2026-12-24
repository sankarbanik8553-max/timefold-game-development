import { CHRONARI_DRONE, CRYSTAL_STALKER, ECHO_WISP, MEMORY_PHANTOM, RIFT_HOUND, SHADOWLING, THORN_CRAWLER, type EnemyConfig, type EnemyTier } from './EnemyConfig';

/**
 * Enemy progression (ENEMY_BIBLE.md):
 *  - Levels 1–2: no enemies (movement, Time Core and puzzles first),
 *  - Levels 3–7: basic enemies,
 *  - Levels 8–15: advanced (all four are built),
 *  - Levels 16–30: elite, 31–50: legendary (later milestones).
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
  { id: 'fractureBeast', name: 'Fracture Beast', tier: 'elite', firstLevel: 16, description: 'Planned: waits for Level 16 and later.' },
  { id: 'temporalSentinel', name: 'Temporal Sentinel', tier: 'elite', firstLevel: 16, description: 'Planned: waits for Level 16 and later.' },
  { id: 'voidStalker', name: 'Void Stalker', tier: 'elite', firstLevel: 16, description: 'Planned: waits for Level 16 and later.' },
  { id: 'chronoWarden', name: 'Chrono Warden', tier: 'elite', firstLevel: 16, description: 'Planned: waits for Level 16 and later.' },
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
  [CRYSTAL_STALKER.id]: CRYSTAL_STALKER,
  [CHRONARI_DRONE.id]: CHRONARI_DRONE,
  [RIFT_HOUND.id]: RIFT_HOUND,
  [MEMORY_PHANTOM.id]: MEMORY_PHANTOM,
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
  // an earlier tier may still appear beside the current one, never a later one
  const now = TIER_BANDS.findIndex((b) => level >= b.from && level <= b.to);
  return now >= 0 && TIER_BANDS.findIndex((b) => b.tier === cfg.tier) <= now && level >= cfg.firstLevel;
}
