import type { Lane } from '../config/road';
import type { Presence } from '../time/TimeState';
import type { CharacterId } from '../config/characters';
import type { EnvironmentId } from '../environments/themes';
import type { Dir } from '../puzzles/LightBeam';

/** Visual style for a solid block; environment builders map these to meshes. */
export type BlockStyle = 'ground' | 'stone' | 'ruinStone' | 'bridge' | 'gate' | 'rubble' | 'stairs' | 'log' | 'shrine' | 'trunk'
  /** Fracture-twisted thorn wall (Chapter 1). */
  | 'thorns'
  /** Fracture crystal: a jagged wall of frozen time. */
  | 'crystal'
  /** A plain slab, the very picture of a mirage's (see EchoDef). */
  | 'pane'
  /** Temporal Peaks: packed snow. */
  | 'snow';

export interface BlockDef {
  id?: string;
  x: number; y: number; w: number; h: number;
  /** Depth along z (default 4 for walkable ground). */
  d?: number;
  presence?: Presence;
  style: BlockStyle;
  /** Stands on these paths only (neighbours; 0 back, 1 middle, 2 front). Default: all three. */
  lanes?: Lane[];
  /** When false the block is decorative only (no collider). */
  solid?: boolean;
}

export interface TriggerDef {
  id: string;
  /**
   * 'objective' regions only advance the objective (no visual).
   * 'secret' marks a hidden room (spec §13.5): found once, saved, shown with `lore`.
   * 'warp': a way that leads back: whoever enters it stands at `to` again.
   */
  kind: 'checkpoint' | 'goal' | 'hint' | 'objective' | 'secret' | 'warp';
  /** Only on these paths (default: all three). */
  lanes?: Lane[];
  /** warp: where it leads. */
  to?: { x: number; y: number };
  x: number; y: number; w: number; h: number;
  text?: string;
  /** Wording for touch where swapping key names is not enough (see wordingFor in ui/device.ts). */
  touchText?: string;
  /** Objective index to advance to when entered (checkpoints / objective regions). */
  objective?: number;
  /** Hints only show in this era (optional). */
  era?: 'present' | 'past';
  /** Hidden rooms: the card shown when it is discovered. */
  lore?: LoreEntry;
  /** Hints: shake the camera when entered (set pieces). */
  shake?: boolean;
}

export interface DecorDef {
  kind: 'pillar' | 'brokenPillar' | 'arch' | 'statue' | 'vines' | 'mushrooms' | 'rock'
    /** Crystal Canyons: a cluster of glowing crystals; a rock hanging in the air. */
    | 'crystals' | 'floatingRock'
    /** Abandoned City: a great bronze gear, a dead machine with its pipes, a street lamp. */
    | 'gear' | 'machine' | 'lampPost'
    /** Echo Caverns: a wall of glowing writing, a group of stone teeth. */
    | 'inscription' | 'stalagmite'
    /** Crystal Cathedral: a great window whose lights are a tune (see `notes`). */
    | 'songWindow'
    /** Lost Settlement: a home behind the road; lit in the Past, roofless in the Present. */
    | 'house'
    /** Memory Labyrinth: a doorway over one path (`lane`), with a lantern that burns or not (`dark`). */
    | 'gateway'
    /** Shattered Observatory: the hub and spokes of a wheel (`scale` = how far out its seats are). */
    | 'wheel'
    /** Temporal Peaks: a small heap of stones with a red flag, on one path (`lane`); a tent. */
    | 'flag' | 'tent';
  x: number; y: number; z: number;
  scale?: number;
  presence?: Presence;
  /** songWindow: one light for each beat, high (0), middle (1) or low (2). */
  notes?: Lane[];
  /** gateway, flag: the path it stands on. gateway: its lantern is out. */
  lane?: Lane;
  dark?: boolean;
}

/** Chronari glyphs carved on stones, murals and Echo Sight symbols. */
export type GlyphKind = 'sun' | 'moon' | 'star';

export interface LoreEntry {
  title: string;
  text: string;
}

/** Axis-aligned box on the gameplay plane (centre + size). */
export interface BoxDef { x: number; y: number; w: number; h: number }

/**
 * Something the player can use with Interact (E). Interactables are scenery
 * behind the walking plane (z < 0), so they never block movement.
 *  - glyphStone / mural: anyone (murals awaken abilities only for Aaron),
 *  - vineSeed:  Aerin's Nature Manipulation grows the vines in `grows`,
 *  - generator: Nyra's Technology Manipulation repairs it and opens `opens`,
 *  - recruit:   a companion waiting to join (spec §7 recruitment),
 *  - prism:     a crystal on a stand that turns to its next direction and bends light beams (see BeamDef),
 *  - timeCore:  the altar where Aaron finds the Time Core (Level 1); taking it unlocks Time Shift.
 */
export interface InteractableDef {
  id: string;
  kind: 'glyphStone' | 'mural' | 'vineSeed' | 'generator' | 'recruit' | 'timeCore' | 'prism';
  /** x centre; y = ground surface it stands on. */
  x: number;
  y: number;
  glyph?: GlyphKind;
  /** Sequence puzzle this switch belongs to. */
  puzzle?: string;
  /** Era in which the mechanism still works (default: both). It looks broken in the other era. */
  worksIn?: Presence;
  /** Message when used in an era where it does not work. */
  dormantText?: string;
  /** Ability awakened by using it (murals). */
  unlocks?: 'echoSight';
  lore?: LoreEntry;
  /** Objective index to advance to after first use. */
  objective?: number;
  /** vineSeed: vine platforms that grow (solid once grown). */
  grows?: BoxDef[];
  /**
   * generator: the age in which it still runs, so anyone can start it there (started once, it
   * never stopped). In the other age it is broken and only Nyra can repair it.
   */
  runsIn?: 'past' | 'present';
  /** generator: id of the mechanical door it powers open; a door named by several needs them all. vineSeed: a door its roots heave open (plant mechanism). */
  opens?: string;
  /** recruit: the companion who joins. */
  character?: CharacterId;
  /** prism: the directions it can send light, in the order it turns through them (starts at the first). */
  facings?: Dir[];
  /** prism: where its crystal sits (default: 1.5 above y, straight over the stand). */
  head?: { x: number; y: number };
}

/** Height of a prism's crystal above the ground it stands on. */
export const PRISM_HEAD = 1.5;
/** Where a prism's crystal is, in world space. */
export function prismHead(i: InteractableDef): { x: number; y: number } {
  return i.head ?? { x: i.x, y: i.y + PRISM_HEAD };
}

/**
 * A Chronari light beam (Chapter 3). The player turns prisms until the beam reaches its
 * receiver; from then on the receiver stays charged (saved like a solved puzzle).
 * Rock, closed doors and crystal walls of the current age stop the light; moving and
 * unstable stones do not. Several beams may open the same door: it needs all of them.
 */
export interface BeamDef {
  id: string;
  /** Emitter. */
  x: number;
  y: number;
  dir: Dir;
  /** Age in which the emitter still runs (default both). */
  worksIn?: Presence;
  receiver: { x: number; y: number };
  /** Prisms and fixed mirrors the solved beam passes, in order (Echo Sight shows this path). */
  route: string[];
  opens?: string;
  /** Bridge of hard light the receiver switches on. */
  bridge?: BoxDef;
  objective?: number;
}

/** Crystal fixed high in the rock: always turns a beam the same way. */
export interface MirrorDef { id: string; x: number; y: number; dir: Dir }

/** Ordered-switch puzzle (see puzzles/SequencePuzzle) that opens a door when solved. */
export interface PuzzleDef {
  id: string;
  order: string[];
  opens: string;
  /** Objective index to advance to when solved. */
  objective?: number;
}

/** Solid door, present in both eras. Opened by a puzzle (Chronari) or a generator (mechanical). */
export interface DoorDef {
  id: string;
  x: number; y: number; w: number; h: number;
  /** 'seal': a wall of light that a fight closes and winning it opens. */
  style?: 'chronari' | 'mechanical' | 'seal';
}

/**
 * A stone caught in a temporal anomaly (Kael, spec §7): in the Present it
 * phases in and out on a visible cycle; Kael's temporal field holds it solid.
 * `stableIn: 'past'` — before the Fracture it was whole (Aaron's Time Shift route).
 */
export interface UnstableDef extends BoxDef {
  id: string;
  stableIn?: 'past';
  /** Cycle length in seconds (default 2.6) and the solid part of it (default 1.5). */
  period?: number;
  solidFor?: number;
  /** Cycle offset in seconds. */
  offset?: number;
  /**
   * Packed snow (from Level 20): no cycle. It cracks underfoot, falls `hold` seconds after the
   * first step (default 0.75) and is whole again `mend` seconds later (default 2.2).
   */
  crumbles?: { hold?: number; mend?: number };
}

/** Moving platform: eases between its rest position and (x+dx, y+dy). Kael's field slows it. */
export interface MoverDef extends BoxDef {
  id: string;
  dx: number;
  dy: number;
  /** Seconds for a full there-and-back cycle at normal speed. */
  period: number;
  /** A seat of a great wheel: it circles (x, y) this far out, over the top to the right. dx and dy are not used. */
  orbit?: number;
  /** Where in its cycle it begins, 0 to 1 (wheel: 0 is the left side). */
  start?: number;
  /**
   * Stuck in time (Level 21): it moves only while someone stands on it, stops at the far end, and
   * some seconds after he has left it goes back to where it was.
   */
  still?: boolean;
}

/**
 * Things only Echo Sight reveals (spec §9.2):
 *  - symbol: ancient glyph + count marks (puzzle clue),
 *  - path:   invisible pathway platform, solid only while Echo Sight is active,
 *            With `presence` it belongs to a memory of one age and carries only there,
 *  - veil:   a wall that was never built: only an echo of one. Solid until Echo Sight sees through it,
 *  - mirage: a stone that is only remembered. It looks like any other but carries nobody;
 *            Echo Sight sees through it,
 *  - ghost:  replay of a previous event — a Chronari figure walking a route and
 *            touching switches in order (puzzle clue).
 */
export interface EchoDef {
  id: string;
  kind: 'symbol' | 'path' | 'ghost' | 'veil' | 'mirage';
  /** path, veil, mirage, symbol: on these paths only (neighbours). */
  lanes?: Lane[];
  /** mirage: drifted snow instead of stone. */
  snow?: boolean;
  /** path, veil: the age it belongs to (default both). */
  presence?: 'present' | 'past';
  x: number;
  y: number;
  w?: number;
  h?: number;
  glyph?: GlyphKind;
  marks?: number;
  /** Ghost waypoints along the ground at `y`; `touch` names the switch touched there. */
  route?: { x: number; touch?: string }[];
}

/**
 * Optional progression content (spec §13). Never required to finish a level.
 *  - relic:  Chronari object (§13.1),
 *  - memory: fragment of a past event, Echo Sight only (§13.2),
 *  - log:    Chronari research record about the Engine and the Fracture (§13.3),
 *  - ruby:   a Ruby (from Level 12): counted once into the wallet; the first one tells its story,
 *  - shard:  rare Time Shard (§13.4) — counted, never needed for progress.
 */
export type CollectibleKind = 'memory' | 'relic' | 'log' | 'shard' | 'ruby';
export interface CollectibleDef {
  id: string;
  kind: CollectibleKind;
  x: number;
  y: number;
  presence?: Presence;
  /** Memory fragments are only visible (and collectable) through Echo Sight. */
  echoOnly?: boolean;
  /** The path it lies on: only whoever walks there picks it up (default: any). */
  lane?: Lane;
  lore: LoreEntry;
}

/**
 * Hide and seek with an echo (Level 15): a child who hides again each time it is found. Only
 * Echo Sight shows it; without it there is a small light and what it said last. Found often
 * enough, it opens a door.
 */
export interface SeekDef {
  id: string;
  hides: { x: number; y: number; lane: Lane; era?: 'present' | 'past'; found: LoreEntry }[];
  opens: string;
  /** Objective while nothing is found yet; each find moves one further. */
  objective: number;
}

/** A stretch of road where the age changes by itself, on a beat, always after a warning (Level 18). */
export interface RhythmDef { from: number; to: number; every: number; warn: number }

/**
 * An avalanche stopped in the middle of its fall (Level 21). It hangs over the road until he passes
 * `wake` in the Present; then it comes, from `from` to `to`, always a little slower than he runs.
 * Whoever it reaches is back at the last waystone. In the Past it has not fallen yet.
 */
export interface AvalancheDef { wake: number; from: number; to: number; speed: number; hang: number }

export interface LevelDef {
  id: string;
  /** Its place in LEVEL_ORDER: `num(id)`; 0 for unnumbered preview levels. */
  number: number;
  /** How strong its enemies are and which skills are known; fixed for ever (see config/levels). */
  stage: number;
  chapter: number;
  /**
   * Preview level (e.g. the Waystone Trials): companions are lent for the
   * session only and nothing is saved. Never part of the 20-level campaign.
   */
  preview?: boolean;
  /** Abilities already awakened when the level starts (preview levels). */
  startAbilities?: { echoSight?: boolean };
  /** Shown on the main menu / level card. */
  subtitle?: string;
  /** Story card shown when the level starts fresh. */
  intro?: LoreEntry;
  /** Text on the level-complete screen. */
  outro?: string;
  /** Last level of a chapter: the complete screen becomes the chapter ending. */
  chapterEnding?: LoreEntry;
  name: string;
  environment: EnvironmentId;
  spawn: { x: number; y: number };
  bounds: { minX: number; maxX: number };
  blocks: BlockDef[];
  triggers: TriggerDef[];
  decor: DecorDef[];
  objectives: string[];
  /** Is Time Shift available in this level? */
  timeShift: boolean;
  interactables?: InteractableDef[];
  puzzles?: PuzzleDef[];
  doors?: DoorDef[];
  echoes?: EchoDef[];
  collectibles?: CollectibleDef[];
  unstables?: UnstableDef[];
  movers?: MoverDef[];
  beams?: BeamDef[];
  mirrors?: MirrorDef[];
  seek?: SeekDef;
  rhythm?: RhythmDef;
  avalanche?: AvalancheDef;
}
