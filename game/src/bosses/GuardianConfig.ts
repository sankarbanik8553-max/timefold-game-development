import type { BoxDef } from '../levels/LevelData';
import { ROADS } from '../levels/data/roads';
import { roadLength } from '../levels/road';
import type { ControlPostDef } from '../levels/data/encounters';

/** The guardian waits at the end of the level's road. */
const FAR = roadLength(ROADS.l6);
const CITY = roadLength(ROADS.l11);
const WELL = roadLength(ROADS.l13);
const DEEP = roadLength(ROADS.l19);

/**
 * Data for the keeper of a Time Spear (ENCOUNTER_DESIGN.md · Guardians). It is not a regular
 * enemy (EnemyRegistry). Level 6 has a nameless guardian; Level 11's keeper is the first of
 * the four named story bosses (BossManager): the Warden. Level 13 has an echo of the second one,
 * which stands in Level 19 itself: the Echo Guardian.
 */
export type GuardianAttack =
  /** Fists come down: hurts everything within `reach` on both sides. Step back or leap. */
  | 'slam'
  /** One wave runs along the ground toward the player. Leap it, or be in the other age. */
  | 'wave'
  /** A slam that sends a wave both ways. */
  | 'tidebreak'
  /** Every other grate in the floor lights up, then blows steam. Stand between the lit ones. */
  | 'vents'
  /** The places of its last slams strike once more, all together. Stand where it has not struck. */
  | 'recall'
  /** Walls of sound along two of the three paths, too high to leap. Step to the open path, or be in the other age. */
  | 'chorus';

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
  /**
   * Its hatch stays shut after an attack. Overloading it opens it: at a post in the arena, or
   * with Nyra's Shock Pulse. It also bursts open by itself in the end (PLATE_PATIENCE).
   */
  plated?: boolean;
  /**
   * Three figures stand in the arena and only one of them is real (`echoSpots`). Echo Sight makes
   * the false ones vanish; they also cast no shadow and leave no mark on the floor. They give up
   * by themselves in the end (WARD_PATIENCE).
   */
  echoes?: boolean;
  /** It folds its core away after this many strikes in one opening, so no phase is over before it has shown its idea. */
  flinch?: number;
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
  /** Steam grates in the floor (x of each), lit in turn: the even ones, then the odd ones. */
  vents?: { xs: number[]; halfWidth: number; height: number; damage: number };
  /** 'recall': half the width of a remembered slam. */
  recall?: { halfWidth: number; height: number; damage: number };
  /** Where the three figures of an `echoes` phase stand (x of each). */
  echoSpots?: [number, number, number];
  /** Posts in the arena that overload it while it is plated. */
  posts?: ControlPostDef[];
  /** 'machine': iron, gears and steam instead of stone and water. */
  /** 'echo': the Stillwater shapes as a violet memory, half there. */
  look?: 'machine' | 'echo';
  texts: {
    /** Shown when its spear is discovered. */
    found: string;
    /** A strike met a closed core. */
    closed: string;
    /** A strike met the sealed hatch of a plated phase. */
    plated?: string;
    /** A strike went through a false figure. */
    falseEcho?: string;
    sleeps: string;
  };
  objectives: { fight: number; claim: number };
  /** What stands at the end, when it is not a real Time Spear. */
  prize?: { take: string; free: string };
  lore: { title: string; text: string };
}

/** Attacks the ward soaks up before it cracks by itself, so no one can be stuck behind it. */
export const WARD_PATIENCE = 3;
/** Attacks after which the pressure forces a sealed hatch open by itself. */
export const PLATE_PATIENCE = 4;
/** How close to a post it must stand to be overloaded. */
export const POST_REACH = 3.4;
/** Falls before the guardian goes gentler (fewer strikes needed, longer openings). */
export const MERCY_AFTER = 3;
export const GUARDIAN_TIMES = { discover: 1.6, reveal: 1.8, strike: 0.28, rest: 0.8, shift: 1.3, fall: 1.6 } as const;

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
  texts: {
    found: 'The Time Spear. Dark bands hold it — and the statue beside it is turning its head.',
    closed: 'Its core is closed. Wait for the slam.',
    sleeps: 'The guardian returns to its post.',
  },
  objectives: { fight: 7, claim: 8 },
  lore: {
    title: 'The Time Spear',
    text: 'A shaft of Chronari gold, a blade of still light. The Chronari planted one wherever time threatened to tear, to pin the hour in place. The water in the vault begins, very quietly, to move again.',
  },
};

/**
 * The Warden — the boss of Chapter 4 (Level 11). A Chronari gate machine that has walked the
 * same hall since the city was left. Four phases, each with one idea: read the floor, seal and
 * overload, the two ages, and all of it faster.
 */
const post = (id: string, x: number): ControlPostDef => ({ id, x: x + CITY, y: 0, duration: 0, recharge: 7 });
export const WARDEN: GuardianDef = {
  id: 'warden',
  level: 11,
  levelId: 'ch4-wardens-works',
  name: 'Warden',
  look: 'machine',
  trigger: { x: 105 + CITY, y: 1.5, w: 13, h: 4 },
  arena: { minX: 94 + CITY, maxX: 112.4 + CITY, groundY: 0 },
  home: 110.4 + CITY,
  spear: { x: 107.6 + CITY, y: 0.2 },
  leaveDistance: 5,
  halfWidth: 0.95,
  height: 3.2,
  slam: { reach: 2.7, height: 1.1, damage: 2 },
  wave: { speed: 7, halfWidth: 0.35, height: 0.75, damage: 1 },
  vents: { xs: [95.4, 97.9, 100.4, 102.9, 105.4, 107.9, 110.4].map((x) => x + CITY), halfWidth: 0.7, height: 3.4, damage: 1 },
  posts: [post('warden-post-west', 99.15), post('warden-post-east', 104.15)],
  phases: [
    {
      name: 'The Watch', health: 3, attacks: ['slam', 'vents'], telegraph: 1.1, open: 2.1, speed: 1.8, ward: false,
      hint: {
        keyboard: 'Steam comes from the grates that glow: stand between them. After each attack, strike the open hatch (F).',
        touch: 'Steam comes from the grates that glow: stand between them. After each attack, strike the open hatch.',
      },
    },
    {
      name: 'Sealed Armour', health: 3, attacks: ['slam', 'wave', 'vents'], telegraph: 1, open: 3.2, speed: 2, ward: false, plated: true,
      hint: {
        keyboard: 'Its hatch is sealed. Lead it to a gold post and overload it (E). Nyra\'s Shock Pulse does it too.',
        touch: 'Its hatch is sealed. Lead it to a gold post and use the hand button. Nyra\'s Shock Pulse does it too.',
      },
    },
    {
      name: 'Two Ages', health: 3, attacks: ['wave', 'slam', 'vents'], telegraph: 1, open: 2.4, speed: 2, ward: true,
      hint: {
        keyboard: 'A ward of one age: shift (T) to the other and strike. Leap the steam that runs along the floor.',
        touch: 'A ward of one age: Time Shift to the other and strike. Leap the steam that runs along the floor.',
      },
    },
    {
      name: 'Overpressure', health: 3, attacks: ['tidebreak', 'vents', 'slam'], telegraph: 0.9, open: 1.9, speed: 2.4, ward: false,
      hint: {
        keyboard: 'No ward, no seal, no patience left. Steam runs both ways now: step back, leap, strike.',
        touch: 'No ward, no seal, no patience left. Steam runs both ways now: step back, leap, strike.',
      },
    },
  ],
  texts: {
    found: 'The Time Spear, wired into the works. Behind it, a boiler lights by itself.',
    closed: 'The hatch is shut. It opens after an attack.',
    plated: 'Sealed. A gold post can overload it.',
    sleeps: 'The Warden walks back to its place.',
  },
  objectives: { fight: 7, claim: 8 },
  lore: {
    title: 'The Second Time Spear',
    text: 'The Warden sinks to one knee, and the steam goes out of it like a long breath. On its hatch, under the soot, someone once scratched a tally of days. It stops at nine thousand.',
  },
};

/**
 * Level 13: an echo of the Echo Guardian, left behind at the well. It fights with memory: its own
 * blows come back, and it hides among echoes of itself. Two phases; the real one waits in Level 19.
 */
export const WELL_ECHO: GuardianDef = {
  id: 'echo-guardian',
  level: 13,
  levelId: 'ch5-memory-well',
  name: 'Echo of the Guardian',
  look: 'echo',
  trigger: { x: 105 + WELL, y: 1.5, w: 13, h: 4 },
  arena: { minX: 94 + WELL, maxX: 112.4 + WELL, groundY: 0 },
  home: 110.4 + WELL,
  spear: { x: 107.6 + WELL, y: 0.2 },
  leaveDistance: 5,
  halfWidth: 0.8,
  height: 2.5,
  slam: { reach: 2.5, height: 1.1, damage: 2 },
  wave: { speed: 7.2, halfWidth: 0.35, height: 0.75, damage: 1 },
  recall: { halfWidth: 1.5, height: 2.6, damage: 1 },
  echoSpots: [97 + WELL, 103 + WELL, 109 + WELL],
  phases: [
    {
      name: 'It Remembers', health: 3, flinch: 2, attacks: ['slam', 'recall'], telegraph: 1.1, open: 2.1, speed: 2, ward: false,
      hint: {
        keyboard: 'Its blows come back: stand where it has not struck. After each attack, strike the open core (F).',
        touch: 'Its blows come back: stand where it has not struck. After each attack, strike the open core.',
      },
    },
    {
      name: 'False Echoes', health: 4, flinch: 2, attacks: ['wave', 'slam'], telegraph: 1.1, open: 3.2, speed: 0, ward: false, echoes: true,
      hint: {
        keyboard: 'Three of it, and only one is real. Echo Sight (Q) shows which. Only the real one has a shadow.',
        touch: 'Three of it, and only one is real. Echo Sight shows which. Only the real one has a shadow.',
      },
    },
  ],
  texts: {
    found: 'A Time Spear, humming. Something that was not there a moment ago is standing next to it.',
    closed: 'Its core is closed. It opens after an attack.',
    falseEcho: 'Only an echo. Echo Sight shows the real one.',
    sleeps: 'The echo goes back to listening.',
  },
  objectives: { fight: 7, claim: 8 },
  prize: { take: 'Reach for the spear', free: 'The way to the spear is free' },
  lore: {
    title: 'The Memory of a Spear',
    text: 'Your hand goes through it. Not a spear, only the memory of one, and the thing that guarded it was only a memory too. "Below," it says, already fading. "The one who remembers me is below."',
  },
};

/**
 * The Echo Guardian — the boss of Chapter 5 (Level 19), who keeps every sound the caverns ever
 * heard. Stronger than its echo in Level 13, and it sings: walls of sound on two of the three paths.
 * Four phases, each with one idea: two ages with remembered blows, find the open path, both among
 * false figures, and all of it faster.
 */
export const ECHO_GUARDIAN: GuardianDef = {
  id: 'echo-guardian-true',
  level: 19,
  levelId: 'ch5-guardian-of-the-caverns',
  name: 'Echo Guardian',
  look: 'echo',
  trigger: { x: 100 + DEEP, y: 9.5, w: 13, h: 4 },
  arena: { minX: 89 + DEEP, maxX: 107.4 + DEEP, groundY: 8 },
  home: 105.4 + DEEP,
  spear: { x: 102.6 + DEEP, y: 8.2 },
  leaveDistance: 5,
  halfWidth: 0.8,
  height: 2.5,
  slam: { reach: 2.5, height: 1.1, damage: 2 },
  wave: { speed: 7.4, halfWidth: 0.35, height: 0.75, damage: 1 },
  recall: { halfWidth: 1.5, height: 2.6, damage: 1 },
  echoSpots: [92 + DEEP, 98 + DEEP, 104 + DEEP],
  phases: [
    {
      name: 'Two Memories', health: 5, flinch: 2, attacks: ['slam', 'wave', 'recall'], telegraph: 1, open: 2.4, speed: 2.2, ward: true,
      hint: {
        keyboard: 'A ward of one age: shift (T) to the other and strike. Remember where the fists fell.',
        touch: 'A ward of one age: Time Shift to the other and strike. Remember where the fists fell.',
      },
    },
    {
      name: 'The Choir', health: 5, flinch: 2, attacks: ['chorus', 'slam', 'chorus'], telegraph: 1.25, open: 2.2, speed: 2.2, ward: false,
      hint: {
        keyboard: 'It sings along two of the three paths, too high to leap. Step (up or down) to the quiet one.',
        touch: 'It sings along two of the three paths, too high to leap. Push the stick up or down to the quiet one.',
      },
    },
    {
      name: 'A Hall of Itself', health: 5, flinch: 2, attacks: ['chorus', 'wave', 'slam'], telegraph: 1.2, open: 3, speed: 0, ward: false, echoes: true,
      hint: {
        keyboard: 'Three again, and only the real one sings. Echo Sight (Q) shows it.',
        touch: 'Three again, and only the real one sings. Echo Sight shows it.',
      },
    },
    {
      name: 'Every Moment at Once', health: 7, flinch: 2, attacks: ['slam', 'chorus', 'tidebreak', 'recall'], telegraph: 0.95, open: 2, speed: 2.5, ward: false,
      hint: {
        keyboard: 'Everything it remembers, all at once. Watch the floor: it always tells you first.',
        touch: 'Everything it remembers, all at once. Watch the floor: it always tells you first.',
      },
    },
  ],
  texts: {
    found: 'The third Time Spear, and this one is real. So is what stands beside it.',
    closed: 'Its core is closed. It opens after an attack.',
    falseEcho: 'Only an echo. Echo Sight shows the real one.',
    sleeps: 'The Echo Guardian goes back to listening.',
  },
  objectives: { fight: 7, claim: 8 },
  lore: {
    title: 'The Third Time Spear',
    text: 'It lowers its hands and holds the spear out to Aaron. "Many came to be heard," it says, in the voices of all of them. "You are the first who came to listen."',
  },
};

export const GUARDIANS: readonly GuardianDef[] = [STILLWATER_GUARDIAN, WARDEN, WELL_ECHO, ECHO_GUARDIAN];

export function guardianForLevel(levelId: string): GuardianDef | null {
  return GUARDIANS.find((g) => g.levelId === levelId) ?? null;
}
