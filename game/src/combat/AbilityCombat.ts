import type { EnemyConfig } from '../enemies/EnemyConfig';
import type { Era } from '../time/TimeState';

/**
 * How the existing signature abilities touch enemies (the abilities themselves are
 * unchanged):
 *  - Time Shift (Aaron): Shadowlings are Fracture-born and exist only in the
 *    Present. In the Past they are dormant: frozen, harmless and untouchable.
 *  - Temporal Control (Kael): the temporal field slows enemies inside it.
 *  - Echo Sight (Aaron): shows faded Echo Wisps and lets strikes reach them.
 *  - Nature and Technology Manipulation: no effect on enemies.
 * Combat skills are separate from these (CombatSkills).
 */
export const FIELD_ENEMY_TIME_SCALE = 0.35;

export function enemyExistsIn(cfg: Pick<EnemyConfig, 'presence'>, era: Era): boolean {
  return cfg.presence === 'both' || cfg.presence === era;
}

export interface FieldState { active: boolean; x: number; y: number; radius: number }

/** Time scale for an enemy at (x, y): slowed inside an active temporal field. */
export function fieldTimeScale(field: FieldState | null, x: number, y: number): number {
  if (!field?.active) return 1;
  return Math.hypot(x - field.x, y - field.y) <= field.radius ? FIELD_ENEMY_TIME_SCALE : 1;
}
