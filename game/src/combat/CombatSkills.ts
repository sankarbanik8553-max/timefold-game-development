import type { CharacterId } from '../config/characters';

/**
 * Combat skills (COMBAT_SYSTEM.md · Skills). Three per character, one per slot, so every
 * character is played with the same three moves and the screen gains only two buttons:
 *  - `skill`: the skill button (R / K, D-pad up),
 *  - `guard`: the guard button (G / L, left trigger),
 *  - `power`: keep holding the strike button (F / J, B).
 *
 * They are separate from the signature abilities (Q), which are unchanged. A skill is
 * learned when the story reaches `unlockLevel`: one new move per level, never two.
 */
export type SkillSlot = 'skill' | 'guard' | 'power';
export const SKILL_SLOTS: readonly SkillSlot[] = ['skill', 'guard', 'power'];

export type SkillId =
  | 'timePulse' | 'temporalGuard' | 'timeStrike'
  | 'vineSnare' | 'natureShield' | 'thornBurst'
  | 'slowField' | 'temporalCounter' | 'timeSlash'
  | 'shockPulse' | 'energyBarrier' | 'turretModule';

export interface CombatSkill {
  id: SkillId;
  name: string;
  character: CharacterId;
  slot: SkillSlot;
  /** Campaign level in which it is learned. */
  unlockLevel: number;
  /** Seconds before it can be used again. */
  cooldown: number;
  /** Skills are paced by their cooldown (and power skills by the hold), so none costs energy. */
  energyCost: number;
  /** Radius or reach in metres. */
  range: number;
  damage: number;
  /** How long its effect lasts (guard window, snare, field, turret…). */
  duration: number;
  /** What it does, for the character screen. */
  text: string;
  /** Shown once when learned: `%` is replaced by the key, or by the button's name on touch. */
  lesson: string;
}

const s = (d: Omit<CombatSkill, 'energyCost'>): CombatSkill => ({ ...d, energyCost: 0 });

export const SKILLS: Readonly<Record<SkillId, CombatSkill>> = {
  timePulse: s({ id: 'timePulse', name: 'Time Pulse', character: 'aaron', slot: 'skill', unlockLevel: 4, cooldown: 6, range: 2.6, damage: 1, duration: 0,
    text: 'Pushes enemies back and stops their attack', lesson: '% pushes back everything near you and stops an attack.' }),
  temporalGuard: s({ id: 'temporalGuard', name: 'Temporal Guard', character: 'aaron', slot: 'guard', unlockLevel: 5, cooldown: 6, range: 0, damage: 0, duration: 1.2,
    text: 'Stops hits for a moment and slows the attacker', lesson: '% stops hits for a moment and slows the attacker.' }),
  timeStrike: s({ id: 'timeStrike', name: 'Time Strike', character: 'aaron', slot: 'power', unlockLevel: 7, cooldown: 5, range: 2.8, damage: 2, duration: 0.18,
    text: 'A long, heavy cut that breaks shells', lesson: '% for a long, heavy cut. It breaks shells.' }),

  vineSnare: s({ id: 'vineSnare', name: 'Vine Snare', character: 'aerin', slot: 'skill', unlockLevel: 4, cooldown: 7, range: 5.5, damage: 0, duration: 2.5,
    text: 'Vines hold the nearest enemy ahead', lesson: '% roots the nearest enemy ahead for a moment.' }),
  natureShield: s({ id: 'natureShield', name: 'Nature Shield', character: 'aerin', slot: 'guard', unlockLevel: 5, cooldown: 9, range: 0, damage: 0, duration: 5,
    text: 'A leaf shield that takes the next hit', lesson: '% grows a shield that takes the next hit.' }),
  thornBurst: s({ id: 'thornBurst', name: 'Thorn Burst', character: 'aerin', slot: 'power', unlockLevel: 7, cooldown: 6, range: 2.3, damage: 2, duration: 0.2,
    text: 'Thorns strike on both sides and break shells', lesson: '% to strike on both sides. It breaks shells.' }),

  slowField: s({ id: 'slowField', name: 'Slow Field', character: 'kael', slot: 'skill', unlockLevel: 6, cooldown: 9, range: 2.4, damage: 0, duration: 5,
    text: 'Leaves a field ahead that slows enemies', lesson: '% leaves a slow field ahead. It stays where you put it.' }),
  temporalCounter: s({ id: 'temporalCounter', name: 'Temporal Counter', character: 'kael', slot: 'guard', unlockLevel: 7, cooldown: 4, range: 0, damage: 2, duration: 0.55,
    text: 'Timed well, turns a hit back on the attacker', lesson: '% just before a hit to turn it back on the attacker.' }),
  timeSlash: s({ id: 'timeSlash', name: 'Time Slash', character: 'kael', slot: 'power', unlockLevel: 8, cooldown: 5, range: 6.5, damage: 2, duration: 0.6,
    text: 'A flying cut that breaks shells', lesson: '% to send a cut flying ahead. It breaks shells.' }),

  shockPulse: s({ id: 'shockPulse', name: 'Shock Pulse', character: 'nyra', slot: 'skill', unlockLevel: 10, cooldown: 8, range: 2.8, damage: 1, duration: 3,
    text: 'Stuns enemies nearby and switches machines off', lesson: '% stuns everything near you and switches machines off.' }),
  energyBarrier: s({ id: 'energyBarrier', name: 'Energy Barrier', character: 'nyra', slot: 'guard', unlockLevel: 11, cooldown: 9, range: 0.95, damage: 0, duration: 3,
    text: 'A wall of light ahead that stops hits and bolts', lesson: '% raises a wall ahead that stops hits and bolts.' }),
  turretModule: s({ id: 'turretModule', name: 'Turret Module', character: 'nyra', slot: 'power', unlockLevel: 12, cooldown: 12, range: 6.5, damage: 1, duration: 6,
    text: 'Sets down a small turret that shoots by itself', lesson: '% to set down a turret. It shoots by itself.' }),
};

export const skillFor = (c: CharacterId, slot: SkillSlot): CombatSkill =>
  Object.values(SKILLS).find((k) => k.character === c && k.slot === slot)!;
export const skillsOf = (c: CharacterId): CombatSkill[] => SKILL_SLOTS.map((slot) => skillFor(c, slot));

/** How far the story has come: the level being played, or the one after the last finished. */
export const storyReached = (level: number | undefined, completed: readonly number[]): number => Math.max(level ?? 0, ...completed.map((n) => n + 1));

/** Save flag: the player has been shown this skill once. */
export const lessonFlag = (id: SkillId): string => `skill:${id}`;

/** Skills this character has learned but was never shown, in the order they are learned. */
export const pendingLessons = (c: CharacterId, reached: number, flags: Record<string, boolean>): CombatSkill[] =>
  skillsOf(c).filter((k) => k.unlockLevel <= reached && !flags[lessonFlag(k.id)]).sort((a, b) => a.unlockLevel - b.unlockLevel);

const HOW: Record<SkillSlot, { keyboard: string; touch: string }> = {
  skill: { keyboard: 'R', touch: 'The spark button' },
  guard: { keyboard: 'G', touch: 'The shield button' },
  power: { keyboard: 'Hold F', touch: 'Hold the blade button' },
};
export const lessonText = (k: CombatSkill, touch: boolean): string => `New: ${k.name}. ${k.lesson.replace('%', HOW[k.slot][touch ? 'touch' : 'keyboard'])}`;
