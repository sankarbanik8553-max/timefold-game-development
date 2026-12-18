import type { AbilityId } from './characters';

export interface AbilityDef {
  id: AbilityId;
  name: string;
  description: string;
  /** Seconds before the ability can be used again. */
  cooldown: number;
  /** Time Core energy consumed per activation (0-100 scale). */
  energyCost: number;
  /** Implemented in the current build? Kept honest for the HUD and docs. */
  implemented: boolean;
}

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  timeShift: {
    id: 'timeShift',
    name: 'Time Shift',
    description: 'Switch the environment between Past and Present.',
    cooldown: 0.9,
    energyCost: 0,
    implemented: true,
  },
  echoSight: {
    id: 'echoSight',
    name: 'Echo Sight',
    description: 'Reveal hidden objects, symbols, memories and clues.',
    cooldown: 2.5,
    energyCost: 0,
    implemented: true,
  },
  natureManipulation: {
    id: 'natureManipulation',
    name: 'Nature Manipulation',
    description: 'Grow vines, restore pathways and create natural bridges.',
    cooldown: 0.6,
    energyCost: 0,
    implemented: true,
  },
  temporalControl: {
    id: 'temporalControl',
    name: 'Temporal Control',
    description: 'Slow moving platforms and stabilise unstable objects.',
    cooldown: 3,
    energyCost: 0,
    implemented: true,
  },
  techManipulation: {
    id: 'techManipulation',
    name: 'Technology Manipulation',
    description: 'Repair generators, redirect energy and open mechanical doors.',
    cooldown: 0.6,
    energyCost: 0,
    implemented: true,
  },
};

/** Kael's temporal field (Temporal Control): a bubble that follows him. */
export const TEMPORAL_FIELD = {
  /** Seconds the field lasts. */
  duration: 6,
  /** Metres from Kael within which unstable stones hold and platforms slow. */
  radius: 9,
} as const;
