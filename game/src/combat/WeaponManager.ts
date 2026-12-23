import type { CharacterId } from '../config/characters';

/**
 * Modular weapons (COMBAT_SYSTEM.md · Weapons). Each character carries one weapon;
 * Milestone 1 builds the shared basic attack for all four, so whoever is active in
 * Level 3 (Aaron or Aerin) can defend themselves. The named special attacks are
 * reserved for Combat Milestone 5 and are listed as planned — they do nothing yet,
 * and no button is shown for them.
 *
 * No graphic violence: every hit is a stylised energy arc and enemies disperse into light.
 */
export interface BasicAttack {
  /** Wind-up before the hit box is live. */
  windup: number;
  /** How long the hit box is live. */
  active: number;
  /** After the swing before the next one may start. */
  recover: number;
  /** Reach in front of the character. */
  range: number;
  /** Hit box height around the character's centre. */
  height: number;
  damage: number;
  /** Energy cost (0: basic attacks are free). */
  energyCost: number;
}

export interface WeaponConfig {
  id: string;
  name: string;
  character: CharacterId;
  /** Visual model: built procedurally as an energy arc for now; a sculpted weapon model is a missing asset. */
  model: 'energyArc';
  attackAnimation: 'slash' | 'sweep' | 'twinSlash' | 'punch';
  basic: BasicAttack;
  /** Colour of the arc and hit sparks. */
  color: string;
  specialEffect: string;
  /** Upgrade steps (story progression / optional rewards). None are defined yet. */
  upgrades: readonly { level: number; note: string }[];
  /** Special abilities named in the design brief, built in Combat Milestone 5. */
  plannedSpecials: readonly string[];
}

const base: BasicAttack = { windup: 0.06, active: 0.12, recover: 0.24, range: 1.55, height: 1.3, damage: 1, energyCost: 0 };

export const WEAPONS: Readonly<Record<CharacterId, WeaponConfig>> = {
  aaron: {
    id: 'chronoBlade', name: 'Chrono Blade', character: 'aaron', model: 'energyArc', attackAnimation: 'slash',
    basic: { ...base }, color: '#7ee8ff', specialEffect: 'Cyan time-light arc',
    upgrades: [], plannedSpecials: ['Time Pulse', 'Temporal Guard', 'Time Strike'],
  },
  aerin: {
    id: 'livingVineStaff', name: 'Living Vine Staff', character: 'aerin', model: 'energyArc', attackAnimation: 'sweep',
    basic: { ...base, range: 1.8, windup: 0.08, recover: 0.28 }, color: '#7dff8a', specialEffect: 'Green leaf-light sweep',
    upgrades: [], plannedSpecials: ['Vine Snare', 'Thorn Burst', 'Nature Shield'],
  },
  kael: {
    id: 'temporalTwinBlades', name: 'Temporal Twin Blades', character: 'kael', model: 'energyArc', attackAnimation: 'twinSlash',
    basic: { ...base, range: 1.4, recover: 0.18 }, color: '#b07bff', specialEffect: 'Violet twin arcs',
    upgrades: [], plannedSpecials: ['Time Slash', 'Slow Field', 'Temporal Counter'],
  },
  nyra: {
    id: 'energyGauntlets', name: 'Energy Gauntlets', character: 'nyra', model: 'energyArc', attackAnimation: 'punch',
    basic: { ...base, range: 1.3, windup: 0.05, recover: 0.2 }, color: '#ffa53a', specialEffect: 'Amber energy burst',
    upgrades: [], plannedSpecials: ['Shock Pulse', 'Turret Module', 'Energy Barrier'],
  },
};

export function weaponFor(character: CharacterId): WeaponConfig {
  return WEAPONS[character];
}
