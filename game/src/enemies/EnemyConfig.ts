import type { Presence } from '../time/TimeState';

/**
 * Data-driven enemy definitions (ENEMY_BIBLE.md). Every number that shapes how an
 * enemy behaves lives here, so tuning never needs code changes.
 *
 * Distances are world units (Aaron is ~1.6 tall, runs 6.2/s); times are seconds.
 */

/** Difficulty tier, tied to campaign level bands (see TIER_BANDS in EnemyRegistry). */
export type EnemyTier = 'basic' | 'advanced' | 'elite' | 'legendary';

/** Built and playable, or only reserved in the registry for a later milestone. */
export type EnemyStatus = 'implemented' | 'planned';

/** The nine AI states (COMBAT_SYSTEM.md · Enemy AI). */
export type EnemyStateId =
  | 'idle' | 'patrol' | 'detect' | 'chase' | 'prepareAttack' | 'attack' | 'recover' | 'stagger' | 'defeated';

export interface EnemyAttackConfig {
  /** 'lunge': a dash forward; 'burst': strikes both sides at once, without moving. */
  shape?: 'lunge' | 'burst';
  /** Reach of the attack in front of the enemy (both sides for a burst), from its centre. */
  reach: number;
  /** Damage to the player (vitality pips). */
  damage: number;
  /** Telegraph: how long the wind-up glows before the hit can land (fairness floor 0.5 s). */
  telegraph: number;
  /** How long the hit box is live. */
  active: number;
  /** Lunge speed while the hit box is live. */
  lungeSpeed: number;
  /** Vulnerable pause after the attack. */
  recover: number;
  /** Minimum time between two attacks of the same enemy. */
  cooldown: number;
}

/**
 * How the creature fights (ENEMY_BIBLE.md):
 *  - lunger: patrols, chases, lunges (Shadowling),
 *  - guard: holds a short stretch of path around where it appeared (Thorn Crawler),
 *  - phaser: floats, fades out of time and reappears nearby (Echo Wisp).
 */
export type EnemyBehavior = 'lunger' | 'guard' | 'phaser';

export interface PhaseConfig {
  /** Seconds of chasing between two fades. */
  every: number;
  /** How long it stays faded (untouchable unless Echo Sight is on). */
  duration: number;
  /** How far from the player it reappears. */
  hop: number;
}

export interface EnemyConfig {
  id: string;
  behavior: EnemyBehavior;
  name: string;
  tier: EnemyTier;
  status: EnemyStatus;
  /** First campaign level the enemy may appear in. */
  firstLevel: number;
  description: string;
  /** Hit points. Player basic attacks deal 1. */
  health: number;
  /** Half-width and height of the body (hurt box). */
  halfWidth: number;
  height: number;
  patrolSpeed: number;
  chaseSpeed: number;
  /** Notices the player within this horizontal distance (and `detectHeight` vertically). */
  detectRange: number;
  detectHeight: number;
  /** "!" moment before chasing — a fair warning that it has seen you. */
  detectTime: number;
  /** Gives up the chase beyond this distance, after `loseTime`. */
  loseRange: number;
  loseTime: number;
  /** Starts an attack when the player is this close. */
  attackRange: number;
  attack: EnemyAttackConfig;
  /** Pause after taking a hit (interrupts a wind-up). */
  staggerTime: number;
  /** Knock-back speed applied when hit. */
  knockback: number;
  /** Dissolve time before the enemy is returned to the pool. */
  defeatTime: number;
  /** guard: stays within this distance of where it appeared. */
  leash?: number;
  /** Floating height of the body above the ground line (phasers). */
  hover?: number;
  phase?: PhaseConfig;
  /** Its wind-up can't be interrupted: hits still count, but it doesn't stagger. */
  steadyWindup?: boolean;
  /** Eras the creature exists in. Shadowlings are Fracture-born: Present only. */
  presence: Presence;
  /** Visual palette (stylised energy, no gore). */
  colors: { body: string; glow: string; telegraph: string };
}

/** Shared fairness floor: no enemy attack lands with less warning than this. */
export const MIN_TELEGRAPH = 0.5;

/**
 * Shadowling — Level 3, Ancient Forest. A small shadow creature that slipped out of
 * the Fracture's wound with the thorns: basic patrol, short-range lunge, low durability.
 */
export const SHADOWLING: EnemyConfig = {
  id: 'shadowling',
  behavior: 'lunger',
  name: 'Shadowling',
  tier: 'basic',
  status: 'implemented',
  firstLevel: 3,
  description: 'A small shadow creature born from the Fracture. It patrols, notices you, then lunges a short distance after a clear violet wind-up. Three hits disperse it.',
  health: 3,
  halfWidth: 0.38,
  height: 0.85,
  patrolSpeed: 1.2,
  chaseSpeed: 3.1,
  detectRange: 7,
  detectHeight: 2.6,
  detectTime: 0.45,
  loseRange: 11,
  loseTime: 1.5,
  attackRange: 1.5,
  attack: { shape: 'lunge', reach: 1.25, damage: 1, telegraph: 0.65, active: 0.18, lungeSpeed: 5.5, recover: 0.75, cooldown: 1.4 },
  staggerTime: 0.35,
  knockback: 4.5,
  defeatTime: 0.8,
  presence: 'present',
  colors: { body: '#120c22', glow: '#7ee8ff', telegraph: '#ff4fd8' },
};

/**
 * Thorn Crawler — Level 4, Ancient Forest. A knot of corrupted bramble that roots
 * itself across a path and guards it: slow, sturdy, short-range. Its Thorn Burst hits
 * both sides after a long bristle that hits can't interrupt — step back, let it burst,
 * then strike during its long recovery. Low enough to jump over.
 */
export const THORN_CRAWLER: EnemyConfig = {
  id: 'thornCrawler',
  behavior: 'guard',
  name: 'Thorn Crawler',
  tier: 'basic',
  status: 'implemented',
  firstLevel: 4,
  description: 'Corrupted bramble that guards a narrow stretch of path. Slow and sturdy; its thorns burst out on both sides after a long bristle. Dodge the burst, then strike while it recovers — or jump over it.',
  health: 4,
  halfWidth: 0.55,
  height: 0.7,
  patrolSpeed: 0.5,
  chaseSpeed: 1.1,
  detectRange: 5,
  detectHeight: 2.2,
  detectTime: 0.5,
  loseRange: 6,
  loseTime: 1.0,
  attackRange: 1.5,
  attack: { shape: 'burst', reach: 1.35, damage: 1, telegraph: 0.9, active: 0.25, lungeSpeed: 0, recover: 1.3, cooldown: 1.8 },
  staggerTime: 0.3,
  knockback: 1.2,
  defeatTime: 0.9,
  leash: 1.8,
  steadyWindup: true,
  presence: 'both',
  colors: { body: '#2b3a1a', glow: '#a6f06a', telegraph: '#ff4fd8' },
};

/**
 * Echo Wisp — Level 5, Sunken Ruins. A floating scrap of a moment that never
 * finished. It keeps its distance, fades out of time every few seconds and
 * reappears beside you (a shimmer marks the spot). Echo Sight shows it while faded,
 * and lets you strike it then. Its pulse hits all around it.
 */
export const ECHO_WISP: EnemyConfig = {
  id: 'echoWisp',
  behavior: 'phaser',
  name: 'Echo Wisp',
  tier: 'basic',
  status: 'implemented',
  firstLevel: 5,
  description: 'A floating temporal echo. It fades out and reappears nearby to distract you; a shimmer shows where it will return. Echo Sight reveals it while faded. Two hits scatter it.',
  health: 2,
  halfWidth: 0.3,
  height: 0.55,
  patrolSpeed: 0.9,
  chaseSpeed: 2.2,
  detectRange: 8,
  detectHeight: 3,
  detectTime: 0.4,
  loseRange: 11,
  loseTime: 1.5,
  attackRange: 1.3,
  attack: { shape: 'burst', reach: 1.1, damage: 1, telegraph: 0.7, active: 0.2, lungeSpeed: 0, recover: 0.6, cooldown: 1.6 },
  staggerTime: 0.3,
  knockback: 3.5,
  defeatTime: 0.7,
  hover: 0.95,
  phase: { every: 3.2, duration: 1.0, hop: 3.2 },
  presence: 'both',
  colors: { body: '#cfe8ff', glow: '#a9b8ff', telegraph: '#ff4fd8' },
};
