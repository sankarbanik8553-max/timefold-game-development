import { overlaps, type Box2, type Enemy } from './EnemyAI';

export interface EnemyHit {
  enemy: Enemy;
  damage: number;
  fromX: number;
}

/**
 * Enemy attacks against the player. An attack can land once (`landed`), only while
 * its hit box is live, and never from a dormant enemy (wrong era).
 */
export function resolveEnemyAttacks(enemies: readonly Enemy[], playerBox: Box2, pz?: number): EnemyHit[] {
  const hits: EnemyHit[] = [];
  for (const e of enemies) {
    if (e.landed) continue;
    if (pz !== undefined && Math.abs(e.z - pz) > (e.cfg.attack.shape === 'burst' ? e.cfg.attack.reach + 0.3 : e.cfg.halfWidth + 0.75)) continue;
    const box = e.attackBox();
    if (!box || !overlaps(box, playerBox)) continue;
    e.landed = true;
    hits.push({ enemy: e, damage: e.cfg.attack.damage, fromX: e.x });
  }
  return hits;
}
