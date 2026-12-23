import { ENCOUNTERS, encounterUpgrade } from '../levels/data/encounters';

/**
 * Weapon upgrades (COMBAT_SYSTEM.md · Upgrades). Each is the one-time reward of a level's
 * fight and helps every character's weapon, so no choice of character is ever a mistake.
 * They are read from the fights already recorded in the save: nothing new to store, nothing to
 * repeat, nothing to buy. Every required fight can be won without them.
 */
export type UpgradeId = 'quickHands' | 'swiftRenewal' | 'longReach' | 'steadyGuard' | 'deepForce' | 'shellbreaker' | 'machineSense';

export interface CombatUpgrade { id: UpgradeId; name: string; category: 'effect' | 'cooldown' | 'range' | 'environment' | 'defence'; text: string }

export const UPGRADES: Readonly<Record<UpgradeId, CombatUpgrade>> = {
  quickHands: { id: 'quickHands', name: 'Quick Hands', category: 'cooldown', text: 'Strikes follow each other faster' },
  swiftRenewal: { id: 'swiftRenewal', name: 'Swift Renewal', category: 'cooldown', text: 'Skills recharge sooner' },
  longReach: { id: 'longReach', name: 'Long Reach', category: 'range', text: 'Strikes and skills reach further' },
  steadyGuard: { id: 'steadyGuard', name: 'Steady Guard', category: 'defence', text: 'Guards last longer' },
  deepForce: { id: 'deepForce', name: 'Deep Force', category: 'effect', text: 'Held strikes hit harder' },
  shellbreaker: { id: 'shellbreaker', name: 'Shellbreaker', category: 'effect', text: 'The skill button breaks shells too' },
  machineSense: { id: 'machineSense', name: 'Machine Sense', category: 'environment', text: 'Control posts keep machines off longer' },
};

export interface CombatStats { recover: number; cooldown: number; range: number; guard: number; power: number; skillBreaks: boolean; post: number }

export function statsFor(owned: ReadonlySet<UpgradeId>): CombatStats {
  const has = (u: UpgradeId) => owned.has(u);
  return {
    recover: has('quickHands') ? 0.8 : 1,
    cooldown: has('swiftRenewal') ? 0.8 : 1,
    range: has('longReach') ? 1.15 : 1,
    guard: has('steadyGuard') ? 1.4 : 1,
    power: has('deepForce') ? 1 : 0,
    skillBreaks: has('shellbreaker'),
    post: has('machineSense') ? 1.5 : 1,
  };
}

/** Upgrades earned by the fights in `won` (encounter ids). */
export function earnedUpgrades(won: ReadonlySet<string>): Set<UpgradeId> {
  return new Set(ENCOUNTERS.flatMap((e) => (won.has(e.id) && encounterUpgrade(e) ? [encounterUpgrade(e)!] : [])));
}
