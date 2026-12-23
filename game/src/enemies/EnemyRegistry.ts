import { SHADOWLING, type EnemyConfig, type EnemyTier } from './EnemyConfig';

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
 * Reserved basic enemies, named in the design brief. They have no stats yet: they
 * are built in Enemy Milestone 2 and can't be spawned until then.
 */
const PLANNED: readonly Pick<EnemyConfig, 'id' | 'name' | 'tier' | 'firstLevel' | 'description'>[] = [
  { id: 'thornCrawler', name: 'Thorn Crawler', tier: 'basic', firstLevel: 4, description: 'Planned for Level 4 (Enemy Milestone 2).' },
  { id: 'echoWisp', name: 'Echo Wisp', tier: 'basic', firstLevel: 5, description: 'Planned for Level 5 (Enemy Milestone 2).' },
];

export interface PlannedEnemy {
  id: string;
  name: string;
  tier: EnemyTier;
  firstLevel: number;
  description: string;
  status: 'planned';
}

export const ENEMIES: Readonly<Record<string, EnemyConfig>> = { [SHADOWLING.id]: SHADOWLING };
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
