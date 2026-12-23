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
  /** Teaching hint shown when the encounter starts (keyboard and touch wording). */
  hint?: { keyboard: string; touch: string };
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
  hint: {
    keyboard: 'Shadowlings! Press F (or J) to strike. When one flares magenta it is about to lunge — step away, or shift to the Past where they cannot reach you.',
    touch: 'Shadowlings! Tap the blade button to strike. When one flares magenta it is about to lunge — step away, or shift to the Past where they cannot reach you.',
  },
};

/**
 * Level 4 · The Heartwood — the forest's edge (x 99–118). Past the Fracture Rift the
 * last stretch of path to the goal is guarded by two Thorn Crawlers, each rooted to its
 * own spot. They exist in both eras (bramble grew here before and after the Fracture),
 * so this teaches the second lesson of combat: dodge the burst, punish the recovery —
 * or simply jump over them. Optional: the goal can be reached without a fight.
 */
export const HEARTWOOD_FOREST_EDGE: EncounterDef = {
  id: 'l4-forest-edge',
  level: 4,
  levelId: 'ch1-heartwood',
  name: 'Thorns at the Forest\'s Edge',
  trigger: { x: 101, y: 2.5, w: 4, h: 6 },
  arena: { minX: 100, maxX: 115, groundY: 0 },
  spawns: [
    { enemy: 'thornCrawler', x: 108, y: 0, delay: 0.3 },
    { enemy: 'thornCrawler', x: 113, y: 0, delay: 0.9 },
  ],
  maxActive: 2,
  difficulty: 'intro',
  required: false,
  objective: 'Clear the thorns from the path',
  completion: 'defeatAll',
  reward: { kind: 'none' },
  leaveDistance: 8,
  hint: {
    keyboard: 'Thorn Crawlers guard the path. Their thorns burst out on BOTH sides after a long bristle — step back, then strike (F) while they recover. Or jump over them.',
    touch: 'Thorn Crawlers guard the path. Their thorns burst out on BOTH sides after a long bristle — step back, then strike while they recover. Or jump over them.',
  },
};

/**
 * Level 5 · The Drowned Causeway — the flooded court between the temporal chamber
 * and the fallen colonnade (x 62–80). Two Echo Wisps drift out of the water-light. They
 * fade out and reappear around the player; Echo Sight reveals them and lets the player
 * strike them while faded. Optional.
 */
export const CAUSEWAY_COURT: EncounterDef = {
  id: 'l5-flooded-court',
  level: 5,
  levelId: 'ch2-drowned-causeway',
  name: 'Echoes over the Flood',
  trigger: { x: 67.5, y: 2.5, w: 7, h: 6 },
  arena: { minX: 62.5, maxX: 79.5, groundY: 0 },
  spawns: [
    { enemy: 'echoWisp', x: 75, y: 0, delay: 0.4 },
    { enemy: 'echoWisp', x: 79, y: 0, delay: 3.0 },
  ],
  maxActive: 2,
  difficulty: 'intro',
  required: false,
  objective: 'Scatter the Echo Wisps',
  completion: 'defeatAll',
  reward: { kind: 'none' },
  leaveDistance: 8,
  hint: {
    keyboard: 'Echo Wisps fade out and reappear around you — a shimmer marks where. Echo Sight (Q) keeps them visible, and lets you strike (F) them even while faded.',
    touch: 'Echo Wisps fade out and reappear around you — a shimmer marks where. Echo Sight keeps them visible, and lets you strike them even while faded.',
  },
};

/**
 * Level 6 · The Stillwater Vault — beyond the vault door (x 80–92), on the way out:
 * a Thorn Crawler roots itself across the corridor while an Echo Wisp circles it. The
 * first mixed group: two behaviours at once, still only one attacker at a time. Kael
 * has just joined; his temporal field slows both. Optional.
 */
export const VAULT_EXIT: EncounterDef = {
  id: 'l6-vault-exit',
  level: 6,
  levelId: 'ch2-stillwater-vault',
  name: 'Guardians of the Stillwater',
  trigger: { x: 81, y: 2.5, w: 3, h: 6 },
  arena: { minX: 80, maxX: 92.5, groundY: 0 },
  spawns: [
    { enemy: 'thornCrawler', x: 88.5, y: 0, delay: 0.3 },
    { enemy: 'echoWisp', x: 91.5, y: 0, delay: 1.6 },
  ],
  maxActive: 2,
  difficulty: 'standard',
  required: false,
  objective: 'Defeat the vault\'s guardians',
  completion: 'defeatAll',
  reward: { kind: 'none' },
  leaveDistance: 8,
  hint: {
    keyboard: 'A Thorn Crawler and an Echo Wisp together. Only one attacks at a time — watch for the magenta flare. Kael\'s temporal field slows them both.',
    touch: 'A Thorn Crawler and an Echo Wisp together. Only one attacks at a time — watch for the magenta flare. Kael\'s temporal field slows them both.',
  },
};

/**
 * Level 7 · The Prism Road — the open road after the hanging stones (x 73–87): all three
 * basic enemies together for the first time. The Shadowling comes first; the Crawler holds
 * the middle of the road and the Wisp joins last. Two are out at once, and still only one
 * attacks at a time. The last meeting with the basic tier. Optional.
 */
export const PRISM_ROAD_CROSSING: EncounterDef = {
  id: 'l7-open-road',
  level: 7,
  levelId: 'ch3-prism-road',
  name: 'Shadows on the Prism Road',
  trigger: { x: 77, y: 2.5, w: 4, h: 6 },
  arena: { minX: 73, maxX: 88, groundY: 0 },
  spawns: [
    { enemy: 'shadowling', x: 84, y: 0, delay: 0.4 },
    { enemy: 'thornCrawler', x: 81.5, y: 0, delay: 1.4 },
    { enemy: 'echoWisp', x: 87, y: 0, delay: 3.0 },
  ],
  maxActive: 2,
  difficulty: 'standard',
  required: false,
  objective: 'Clear the open road',
  completion: 'defeatAll',
  reward: { kind: 'none' },
  leaveDistance: 8,
  hint: {
    keyboard: 'All three together. Strike (F) the Crawler after its burst; Echo Sight (Q) shows the faded Wisp.',
    touch: 'All three together. Strike the Crawler after its burst; Echo Sight shows the faded Wisp.',
  },
};

export const ENCOUNTERS: readonly EncounterDef[] = [THORNWOOD_ROOT_YARD, HEARTWOOD_FOREST_EDGE, CAUSEWAY_COURT, VAULT_EXIT, PRISM_ROAD_CROSSING];

export function encountersForLevel(levelId: string): EncounterDef[] {
  return ENCOUNTERS.filter((e) => e.levelId === levelId);
}
