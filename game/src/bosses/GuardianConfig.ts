import type { BoxDef } from '../levels/LevelData';
import { ROADS } from '../levels/data/roads';
import { roadLength } from '../levels/road';

/** The guardian waits at the end of the level's road. */
const FAR = roadLength(ROADS.l6);

/**
 * Data for a Time Spear guardian (ENCOUNTER_DESIGN.md · Guardians). A guardian is
 * neither a regular enemy (EnemyRegistry) nor one of the four named story bosses
 * (BossManager): it is the keeper of one level's Time Spear.
 */
export type GuardianAttack =
  /** Fists come down: hurts everything within `reach` on both sides. Step back or leap. */
  | 'slam'
  /** One wave runs along the ground toward the player. Leap it, or be in the other age. */
  | 'wave'
  /** A slam that sends a wave both ways. */
  | 'tidebreak';

export interface GuardianPhase {
  /** Shown in the HUD: "Phase 2 · The Ward". */
  name: string;
  health: number;
  /** Repeated in this order: the pattern is learnable, never random. */
  attacks: GuardianAttack[];
  /** Seconds of wind-up before each attack (never below MIN_TELEGRAPH). */
  telegraph: number;
  /** Seconds its core stays open after an attack: the moment to strike. */
  open: number;
  speed: number;
  /** A ward that exists in one age only: strike from the other age. */
  ward: boolean;
  hint: { keyboard: string; touch: string };
}

export interface GuardianDef {
  id: string;
  level: number;
  levelId: string;
  name: string;
  /** Entering this box discovers the Time Spear and wakes the guardian. */
  trigger: BoxDef;
  arena: { minX: number; maxX: number; groundY: number };
  /** Where it stands asleep. */
  home: number;
  spear: { x: number; y: number };
  /** Walking this far out of the arena ends the fight; it starts over on return. */
  leaveDistance: number;
  halfWidth: number;
  height: number;
  slam: { reach: number; height: number; damage: number };
  wave: { speed: number; halfWidth: number; height: number; damage: number };
  phases: GuardianPhase[];
  objectives: { fight: number; claim: number };
  lore: { title: string; text: string };
}

/** Attacks the ward soaks up before it cracks by itself, so no one can be stuck behind it. */
export const WARD_PATIENCE = 3;
/** Falls before the guardian goes gentler (fewer strikes needed, longer openings). */
export const MERCY_AFTER = 3;
export const GUARDIAN_TIMES = { discover: 1.6, reveal: 1.8, strike: 0.28, shift: 1.3, fall: 1.6 } as const;

export const STILLWATER_GUARDIAN: GuardianDef = {
  id: 'stillwater-guardian',
  level: 6,
  levelId: 'ch2-stillwater-vault',
  name: 'Stillwater Guardian',
  trigger: { x: 95 + FAR, y: 1.5, w: 9, h: 4 },
  arena: { minX: 85 + FAR, maxX: 99.2 + FAR, groundY: 0 },
  home: 97.6 + FAR,
  spear: { x: 95 + FAR, y: 0.2 },
  leaveDistance: 5,
  halfWidth: 0.8,
  height: 2.5,
  slam: { reach: 2.4, height: 1.1, damage: 1 },
  wave: { speed: 6.5, halfWidth: 0.35, height: 0.75, damage: 1 },
  phases: [
    {
      name: 'Rising Tide', health: 3, attacks: ['slam'], telegraph: 1.1, open: 2, speed: 1.7, ward: false,
      hint: {
        keyboard: 'Watch the fists: when they flare magenta, step back. After the slam its core opens gold — strike it (F).',
        touch: 'Watch the fists: when they flare magenta, step back. After the slam its core opens gold — strike it with the blade button.',
      },
    },
    {
      name: 'The Ward', health: 3, attacks: ['wave', 'slam'], telegraph: 1, open: 2.4, speed: 1.8, ward: true,
      hint: {
        keyboard: 'Its ward exists in one age only. Time Shift (T) to the other age and strike. Leap the waves. Kael\'s field thins the ward too.',
        touch: 'Its ward exists in one age only. Time Shift to the other age and strike. Leap the waves. Kael\'s field thins the ward too.',
      },
    },
    {
      name: 'Breaking Point', health: 3, attacks: ['tidebreak', 'slam'], telegraph: 0.95, open: 1.8, speed: 2.1, ward: false,
      hint: {
        keyboard: 'The ward is gone, but now its slam sends waves both ways. Step back, leap, then strike.',
        touch: 'The ward is gone, but now its slam sends waves both ways. Step back, leap, then strike.',
      },
    },
  ],
  objectives: { fight: 7, claim: 8 },
  lore: {
    title: 'The Time Spear',
    text: 'A shaft of Chronari gold, a blade of still light. The Chronari planted one wherever time threatened to tear, to pin the hour in place. The water in the vault begins, very quietly, to move again.',
  },
};

export const GUARDIANS: readonly GuardianDef[] = [STILLWATER_GUARDIAN];

export function guardianForLevel(levelId: string): GuardianDef | null {
  return GUARDIANS.find((g) => g.levelId === levelId) ?? null;
}
