import { MIN_TELEGRAPH, type EnemyConfig } from './EnemyConfig';

/**
 * How enemies grow with the campaign (ENEMY_BIBLE.md · Threat). The same creature is faster, tougher
 * and attacks more often in every later level; from Level 7 the heavy ones hit for two. A wind-up is
 * never shorter than MIN_TELEGRAPH, so every attack can still be read and dodged.
 *
 * Level 0 returns the plain creature: used where a fight goes gentler after several falls.
 */
export function scaledEnemy(cfg: EnemyConfig, level: number): EnemyConfig {
  if (level <= 0) return cfg;
  const key = `${cfg.id}@${level}`;
  const known = made.get(key);
  if (known) return known;
  const k = Math.max(0, level - 3);
  const a = cfg.attack;
  const out: EnemyConfig = {
    ...cfg,
    health: cfg.health + Math.floor(Math.max(0, level - cfg.firstLevel + 1) / 2),
    chaseSpeed: Math.min(5.4, cfg.chaseSpeed * (1.2 + 0.05 * k)),
    detectRange: cfg.detectRange + 4, // they come to the player, not the other way round
    loseRange: cfg.loseRange + 6,
    detectTime: cfg.detectTime * 0.6,
    staggerTime: cfg.staggerTime * 0.6, // back on their feet sooner
    knockback: cfg.knockback * 0.7,
    // from Level 5 on, hammering the attack button no longer holds an enemy still: strike, then mind its answer
    poise: level >= 5 ? Math.min(0.7, 0.45 + 0.03 * (level - 5)) : 0,
    // from Level 4 on a strike no longer cancels an attack that has begun: step away or guard
    steadyWindup: cfg.steadyWindup || level >= 4,
    attack: {
      ...a,
      damage: a.damage + (level >= 7 && HEAVY.has(cfg.id) ? 1 : 0),
      telegraph: Math.max(a.bolt ? a.bolt.lock + 0.25 : MIN_TELEGRAPH, a.telegraph * (0.85 - 0.02 * k)),
      recover: a.recover * (0.75 - 0.02 * k),
      cooldown: a.cooldown * (0.5 - 0.03 * k),
    },
  };
  made.set(key, out);
  return out;
}
const HEAVY = new Set(['thornCrawler', 'crystalStalker']);
const made = new Map<string, EnemyConfig>();

/** How many enemies may attack at the same moment. */
export const attackersFor = (level: number): number => (level >= 4 ? 2 : 1);
/** Falls in one fight before it goes gentler, so nobody is stuck behind a seal. */
export const FIGHT_MERCY_AFTER = 3;
