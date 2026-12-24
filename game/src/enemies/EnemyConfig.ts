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
  /** 'lunge': a dash forward; 'burst': strikes both sides at once, without moving; 'bolt': fires a slow bolt. */
  shape?: 'lunge' | 'burst' | 'bolt';
  /** bolt: how it flies, and how long before firing the aim is locked (moving after that dodges it). */
  bolt?: { speed: number; life: number; radius: number; lock: number };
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
 *  - phaser: floats, fades out of time and reappears nearby (Echo Wisp),
 *  - shielder: grows a crystal shell that turns strikes aside until it pounces (Crystal Stalker),
 *  - gunner: hovers out of reach, keeps its distance and fires (Chronari Drone),
 *  - tracker: fast, and keeps turning towards the player until late in its wind-up (Rift Hound),
 *  - mimic: hides among false echoes of itself (Memory Phantom).
 */
export type EnemyBehavior = 'lunger' | 'guard' | 'phaser' | 'shielder' | 'gunner' | 'tracker' | 'mimic';

export interface ShieldConfig {
  /** Longest the shell stands; its own attack breaks it earlier. */
  duration: number;
  /** After it falls: no new shell for this long, and only once it has been hurt again. */
  cooldown: number;
  /** Grows the first time the player comes this close, and later after it was hurt. */
  range: number;
  /** The age in which the crystal exists at all: a Time Shift to the other one strips it. */
  presence: Presence;
}

export interface PhaseConfig {
  /** Seconds of chasing between two fades. */
  every: number;
  /** How long it stays faded (untouchable unless Echo Sight is on). */
  duration: number;
  /** How far from the player it reappears. */
  hop: number;
}

export interface EchoesConfig {
  /** Seconds of chasing between two splits. */
  every: number;
  /** How long it is gone before it returns among its echoes. */
  fade: number;
  /** Where the bodies return, measured from the player. The real one takes one of them. */
  spots: readonly number[];
  /** How long the false echoes last. */
  last: number;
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
  /** After reeling from a hit: seconds in which further strikes hurt but cannot interrupt it (default 0). */
  poise?: number;
  /** Knock-back speed applied when hit. */
  knockback: number;
  /** Dissolve time before the enemy is returned to the pool. */
  defeatTime: number;
  /** guard: stays within this distance of where it appeared. */
  leash?: number;
  /** Floating height of the body above the ground line (phasers). */
  hover?: number;
  phase?: PhaseConfig;
  shield?: ShieldConfig;
  echoes?: EchoesConfig;
  /** tracker: turns with the player until this many seconds before the attack. */
  turnLock?: number;
  /** A ringing street bell draws it away. */
  keenEars?: boolean;
  /** gunner: the distance it tries to keep from the player. */
  keepAway?: number;
  /** A machine: a control post can switch it off for a while. */
  machine?: boolean;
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

/**
 * Crystal Stalker — Level 8, Crystal Canyons. A prowling animal of rock that grew
 * crystal after the Fracture. It raises a crystal shell that turns every strike aside;
 * its own pounce shatters the shell and leaves it open. The crystal does not exist in
 * the Past, so a Time Shift strips the shell at once.
 */
export const CRYSTAL_STALKER: EnemyConfig = {
  id: 'crystalStalker',
  behavior: 'shielder',
  name: 'Crystal Stalker',
  tier: 'advanced',
  status: 'implemented',
  firstLevel: 8,
  description: 'A prowling creature of rock and crystal. Its crystal shell turns strikes aside until its own pounce shatters it, and does not exist in the Past. Strike while it recovers.',
  health: 5,
  halfWidth: 0.65,
  height: 1.05,
  patrolSpeed: 0.9,
  chaseSpeed: 2.6,
  detectRange: 8,
  detectHeight: 2.6,
  detectTime: 0.5,
  loseRange: 12,
  loseTime: 1.5,
  attackRange: 2.4,
  attack: { shape: 'lunge', reach: 1.5, damage: 1, telegraph: 0.8, active: 0.28, lungeSpeed: 7, recover: 1.4, cooldown: 1.8 },
  staggerTime: 0.3,
  knockback: 2,
  defeatTime: 0.9,
  shield: { duration: 5, cooldown: 3, range: 5.5, presence: 'present' },
  presence: 'both',
  colors: { body: '#3a3350', glow: '#c48bff', telegraph: '#ff4fd8' },
};

/**
 * Chronari Drone — Level 8, Crystal Canyons. A guard machine that never got the order
 * to stop. It hovers out of reach, keeps its distance and fires a slow bolt at where
 * the player stood. A control post switches it off: it drops to the ground for a while.
 */
export const CHRONARI_DRONE: EnemyConfig = {
  id: 'chronariDrone',
  behavior: 'gunner',
  name: 'Chronari Drone',
  tier: 'advanced',
  status: 'implemented',
  firstLevel: 8,
  description: 'An ancient guard machine. It hovers out of reach and fires a slow bolt after a long aim; the aim locks before it fires, so moving dodges it. A control post switches it off for a while, or jump to strike it.',
  health: 4,
  halfWidth: 0.42,
  height: 0.8,
  patrolSpeed: 1,
  chaseSpeed: 2,
  detectRange: 10,
  detectHeight: 4,
  detectTime: 0.6,
  loseRange: 14,
  loseTime: 2,
  attackRange: 8.5,
  attack: { shape: 'bolt', bolt: { speed: 8, life: 2, radius: 0.18, lock: 0.8 }, reach: 0, damage: 1, telegraph: 1.4, active: 0.15, lungeSpeed: 0, recover: 0.7, cooldown: 1.7 },
  staggerTime: 0.4,
  knockback: 3,
  defeatTime: 0.9,
  hover: 2.2,
  keepAway: 4.5,
  machine: true,
  presence: 'both',
  colors: { body: '#1d2b4a', glow: '#7ee8ff', telegraph: '#ff4fd8' },
};

/**
 * Rift Hound — Level 9, Abandoned City. A lean hunter that runs down a trail. It turns
 * with the player until just before it leaps, so running past it is not enough: step back
 * once the leap is set. Its ears are its weakness: a street bell draws it away.
 */
export const RIFT_HOUND: EnemyConfig = {
  id: 'riftHound',
  behavior: 'tracker',
  name: 'Rift Hound',
  tier: 'advanced',
  status: 'implemented',
  firstLevel: 9,
  description: 'A fast hunter that follows wherever you go and leaps far. It turns with you until just before the leap. A ringing street bell draws it away, and it does not look back while it listens.',
  health: 4,
  halfWidth: 0.7,
  height: 1.05,
  patrolSpeed: 1.6,
  chaseSpeed: 3.7,
  detectRange: 10,
  detectHeight: 4,
  detectTime: 0.4,
  loseRange: 18,
  loseTime: 4,
  attackRange: 2.8,
  attack: { shape: 'lunge', reach: 1.25, damage: 1, telegraph: 0.85, active: 0.3, lungeSpeed: 8.5, recover: 0.95, cooldown: 1.6 },
  turnLock: 0.4,
  keenEars: true,
  staggerTime: 0.3,
  knockback: 3.5,
  defeatTime: 0.8,
  presence: 'both',
  colors: { body: '#191c33', glow: '#7ee8ff', telegraph: '#ff4fd8' },
};

/**
 * Memory Phantom — Level 10, Abandoned City. A robe that remembers being a person. It
 * steps out of time and comes back among false echoes of itself. The echoes can't hurt:
 * only the real one casts a shadow and marks the ground before it strikes. Echo Sight
 * shows it at once; striking an echo makes it burst.
 */
export const MEMORY_PHANTOM: EnemyConfig = {
  id: 'memoryPhantom',
  behavior: 'mimic',
  name: 'Memory Phantom',
  tier: 'advanced',
  status: 'implemented',
  firstLevel: 10,
  description: 'Returns among false echoes of itself. The echoes cannot hurt you: only the real one casts a shadow and marks the ground before it strikes. Echo Sight shows which one is real; hitting it ends the trick.',
  health: 5,
  halfWidth: 0.45,
  height: 1.75,
  patrolSpeed: 0.8,
  chaseSpeed: 2.3,
  detectRange: 9,
  detectHeight: 3,
  detectTime: 0.5,
  loseRange: 13,
  loseTime: 2,
  attackRange: 1.6,
  attack: { shape: 'burst', reach: 1.55, damage: 1, telegraph: 0.9, active: 0.22, lungeSpeed: 0, recover: 1, cooldown: 1.7 },
  staggerTime: 0.35,
  knockback: 3,
  defeatTime: 1,
  hover: 0.12,
  echoes: { every: 5, fade: 0.8, spots: [-3.6, 3.6, 5.8, -5.8], last: 7 },
  presence: 'both',
  colors: { body: '#23273f', glow: '#a9b8ff', telegraph: '#ff4fd8' },
};
