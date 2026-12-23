import type { CharacterId } from '../config/characters';
import { skillsOf, type CombatSkill } from './CombatSkills';
import { UPGRADES, type CombatUpgrade } from './CombatUpgrades';

/**
 * Modular weapons (COMBAT_SYSTEM.md · Weapons). Each character carries one weapon: there is
 * nothing to collect or equip. A weapon is data: its model and swing are drawn by
 * `characters/WeaponModel.ts`, its strike is run by AttackSystem, its three skills by SkillSystem.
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

/** What a landed basic strike does besides its damage. */
export interface HitEffect {
  text: string;
  /** The enemy's next attack comes at least this many seconds later. */
  delayAttack?: number;
  /** Knockback speed (m/s) instead of the enemy's own. */
  push?: number;
  slow?: { scale: number; seconds: number };
  /** Extra delay for machines. */
  jamMachines?: number;
}

export interface WeaponConfig {
  id: string;
  name: string;
  character: CharacterId;
  /** Visual model, built in code (WeaponModel). */
  model: 'blade' | 'staff' | 'twinBlades' | 'gauntlets';
  attackAnimation: 'slash' | 'sweep' | 'twinSlash' | 'punch';
  basic: BasicAttack;
  /** Colour of the weapon's light, its arc and its skills. */
  color: string;
  specialEffect: HitEffect;
  skills: readonly CombatSkill[];
  /** Every weapon takes the same upgrades (CombatUpgrades). */
  upgrades: readonly CombatUpgrade[];
}

const base: BasicAttack = { windup: 0.06, active: 0.12, recover: 0.24, range: 1.55, height: 1.3, damage: 1, energyCost: 0 };
const upgrades = Object.values(UPGRADES);

export const WEAPONS: Readonly<Record<CharacterId, WeaponConfig>> = {
  aaron: {
    id: 'chronoBlade', name: 'Chrono Blade', character: 'aaron', model: 'blade', attackAnimation: 'slash',
    basic: { ...base }, color: '#7ee8ff', specialEffect: { text: 'A struck enemy waits longer before it attacks', delayAttack: 1 },
    skills: skillsOf('aaron'), upgrades,
  },
  aerin: {
    id: 'livingVineStaff', name: 'Living Vine Staff', character: 'aerin', model: 'staff', attackAnimation: 'sweep',
    basic: { ...base, range: 1.8, windup: 0.08, recover: 0.28 }, color: '#7dff8a', specialEffect: { text: 'Longest reach, and pushes enemies away', push: 6 },
    skills: skillsOf('aerin'), upgrades,
  },
  kael: {
    id: 'temporalTwinBlades', name: 'Temporal Twin Blades', character: 'kael', model: 'twinBlades', attackAnimation: 'twinSlash',
    basic: { ...base, range: 1.4, recover: 0.18 }, color: '#b07bff', specialEffect: { text: 'Fastest strikes, and slows what they hit', slow: { scale: 0.6, seconds: 1.2 } },
    skills: skillsOf('kael'), upgrades,
  },
  nyra: {
    id: 'energyGauntlets', name: 'Energy Gauntlets', character: 'nyra', model: 'gauntlets', attackAnimation: 'punch',
    basic: { ...base, range: 1.3, windup: 0.05, recover: 0.2 }, color: '#ffa53a', specialEffect: { text: 'Jams machines', jamMachines: 2 },
    skills: skillsOf('nyra'), upgrades,
  },
};

export function weaponFor(character: CharacterId): WeaponConfig {
  return WEAPONS[character];
}
