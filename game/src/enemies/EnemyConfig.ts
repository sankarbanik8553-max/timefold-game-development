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
  /** Reach of the attack in front of the enemy, from its centre. */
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

export interface EnemyConfig {
  id: string;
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
  attack: { reach: 1.25, damage: 1, telegraph: 0.65, active: 0.18, lungeSpeed: 5.5, recover: 0.75, cooldown: 1.4 },
  staggerTime: 0.35,
  knockback: 4.5,
  defeatTime: 0.8,
  presence: 'present',
  colors: { body: '#120c22', glow: '#7ee8ff', telegraph: '#ff4fd8' },
};
