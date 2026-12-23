import type { BoxDef } from '../LevelData';

/** Rubies are introduced at Level 12; no encounter before that may reward them. */
export const RUBY_FIRST_LEVEL = 12;

export type EncounterReward =
  | { kind: 'none' }
  /** Reserved for Level 12+ (Rubies are not built yet; validation refuses earlier levels). */
  | { kind: 'ruby'; amount: number };

export interface EncounterSpawn {
  /** Enemy id from the EnemyRegistry. */
  enemy: string;
  /** Spawn point (feet on the ground top). Moved away from the player if too close. */
  x: number;
  y: number;
  /** Seconds after the encounter starts. */
  delay?: number;
}

/**
 * One enemy encounter (ENCOUNTER_DESIGN.md). Optional encounters never gate the
 * route: the level can be finished whether or not the player fights.
 */
export interface EncounterDef {
  id: string;
  /** Campaign level number and LevelDef id. */
  level: number;
  levelId: string;
  name: string;
  /** Entering this box (in an era the enemies exist in) starts the encounter. */
  trigger: BoxDef;
  /** Enemies stay inside this stretch of ground. */
  arena: { minX: number; maxX: number; groundY: number };
  spawns: EncounterSpawn[];
  /** Simultaneous enemies from this encounter (never above the global cap). */
  maxActive: number;
  difficulty: 'intro' | 'standard' | 'hard';
  /** Required objective? false: the level's route never depends on it. */
  required: boolean;
  /** Shown in the encounter banner while it runs. */
  objective: string;
  completion: 'defeatAll';
  reward: EncounterReward;
  /** Walking this far past either end of the arena ends the encounter unfinished (it re-arms). */
  leaveDistance: number;
}

/**
 * Level 3 · The Thornwood — the first enemies of the game. After the root-bound door
 * the root yard (x 63–80) is open ground: two Shadowlings slip out of the thorn-light
 * one after the other. Both routes reach the yard (Aerin's roots through the door, or
 * Aaron's Past stairs over it); in the Past the Shadowlings don't exist yet, and the
 * sinkhole log ahead only exists in the Present, so the fight happens in the Present.
 */
export const THORNWOOD_ROOT_YARD: EncounterDef = {
  id: 'l3-root-yard',
  level: 3,
  levelId: 'ch1-thornwood',
  name: 'Shadows in the Root Yard',
  trigger: { x: 71.5, y: 2.5, w: 16, h: 6 },
  arena: { minX: 63.6, maxX: 79.4, groundY: 0 },
  spawns: [
    { enemy: 'shadowling', x: 73, y: 0, delay: 0.4 },
    { enemy: 'shadowling', x: 78, y: 0, delay: 2.6 },
  ],
  maxActive: 2,
  difficulty: 'intro',
  required: false,
  objective: 'Drive back the Shadowlings',
  completion: 'defeatAll',
  reward: { kind: 'none' },
  leaveDistance: 8,
};

export const ENCOUNTERS: readonly EncounterDef[] = [THORNWOOD_ROOT_YARD];

export function encountersForLevel(levelId: string): EncounterDef[] {
  return ENCOUNTERS.filter((e) => e.levelId === levelId);
}
