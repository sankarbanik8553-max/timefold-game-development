/** Playable character definitions — exactly four in Version 1 (spec §7). */
export type CharacterId = 'aaron' | 'aerin' | 'kael' | 'nyra';

export type AbilityId =
  | 'timeShift'
  | 'echoSight'
  | 'natureManipulation'
  | 'temporalControl'
  | 'techManipulation';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  role: string;
  /** Primary identity colour (hex) used by UI, model and VFX. */
  color: number;
  accent: number;
  abilities: AbilityId[];
  /** Level number (1-20) at which the character is recruited. 0 = from the start. */
  unlockLevel: number;
  /** Chapter-region name where recruitment happens. */
  unlockRegion: string;
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  aaron: {
    id: 'aaron',
    name: 'Aaron',
    title: 'The Time Explorer',
    role: 'Main Protagonist',
    color: 0x1f8a8a,
    accent: 0xd8282f,
    abilities: ['timeShift', 'echoSight'],
    unlockLevel: 0,
    unlockRegion: 'From the Start',
  },
  aerin: {
    id: 'aerin',
    name: 'Aerin',
    title: 'The Nature Keeper',
    role: 'Nature Support',
    color: 0x3fa34d,
    accent: 0xc9a227,
    abilities: ['natureManipulation'],
    unlockLevel: 3,
    unlockRegion: 'Ancient Forest',
  },
  kael: {
    id: 'kael',
    name: 'Kael',
    title: 'The Time Walker',
    role: 'Time Specialist',
    color: 0x7b3fe4,
    accent: 0xb9c3d6,
    abilities: ['temporalControl'],
    unlockLevel: 6,
    unlockRegion: 'Sunken Ruins',
  },
  nyra: {
    id: 'nyra',
    name: 'Nyra',
    title: 'The Engineer',
    role: 'Tech Specialist',
    color: 0xe08a1e,
    accent: 0xf2c14e,
    abilities: ['techManipulation'],
    unlockLevel: 10,
    unlockRegion: 'Abandoned City',
  },
};

export const CHARACTER_ORDER: CharacterId[] = ['aaron', 'aerin', 'kael', 'nyra'];
export const DEFAULT_CHARACTER: CharacterId = 'aaron';

/** Character switching rules (spec §8). */
export const SWITCH_RULES = {
  maxSwitchesPerLevel: 3,
  checkpointOnly: true,
} as const;
