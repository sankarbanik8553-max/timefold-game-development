import type { Presence } from '../time/TimeState';
import type { CharacterId } from '../config/characters';
import type { EnvironmentId } from '../environments/themes';

/** Visual style for a solid block; environment builders map these to meshes. */
export type BlockStyle = 'ground' | 'stone' | 'ruinStone' | 'bridge' | 'gate' | 'rubble' | 'stairs' | 'log' | 'shrine' | 'trunk'
  /** Fracture-twisted thorn wall (Chapter 1). */
  | 'thorns'
  /** Fracture crystal: a jagged wall of frozen time. */
  | 'crystal';

export interface BlockDef {
  id?: string;
  x: number; y: number; w: number; h: number;
  /** Depth along z (default 4 for walkable ground). */
  d?: number;
  presence?: Presence;
  style: BlockStyle;
  /** When false the block is decorative only (no collider). */
  solid?: boolean;
}

export interface TriggerDef {
  id: string;
  /**
   * 'objective' regions only advance the objective (no visual).
   * 'secret' marks a hidden room (spec §13.5): found once, saved, shown with `lore`.
   */
  kind: 'checkpoint' | 'goal' | 'hint' | 'objective' | 'secret';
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
  kind: 'pillar' | 'brokenPillar' | 'arch' | 'statue' | 'vines' | 'mushrooms' | 'rock';
  x: number; y: number; z: number;
  scale?: number;
  presence?: Presence;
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
 *  - timeCore:  the altar where Aaron finds the Time Core (Level 1); taking it unlocks Time Shift.
 */
export interface InteractableDef {
  id: string;
  kind: 'glyphStone' | 'mural' | 'vineSeed' | 'generator' | 'recruit' | 'timeCore';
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
  /** generator: id of the mechanical door it powers open. vineSeed: a door its roots heave open (plant mechanism). */
  opens?: string;
  /** recruit: the companion who joins. */
  character?: CharacterId;
}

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
  style?: 'chronari' | 'mechanical';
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
}

/** Moving platform: eases between its rest position and (x+dx, y+dy). Kael's field slows it. */
export interface MoverDef extends BoxDef {
  id: string;
  dx: number;
  dy: number;
  /** Seconds for a full there-and-back cycle at normal speed. */
  period: number;
}

/**
 * Things only Echo Sight reveals (spec §9.2):
 *  - symbol: ancient glyph + count marks (puzzle clue),
 *  - path:   invisible pathway platform, solid only while Echo Sight is active,
 *  - ghost:  replay of a previous event — a Chronari figure walking a route and
 *            touching switches in order (puzzle clue).
 */
export interface EchoDef {
  id: string;
  kind: 'symbol' | 'path' | 'ghost';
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
 *  - shard:  rare Time Shard (§13.4) — counted, never needed for progress.
 */
export type CollectibleKind = 'memory' | 'relic' | 'log' | 'shard';
export interface CollectibleDef {
  id: string;
  kind: CollectibleKind;
  x: number;
  y: number;
  presence?: Presence;
  /** Memory fragments are only visible (and collectable) through Echo Sight. */
  echoOnly?: boolean;
  lore: LoreEntry;
}

export interface LevelDef {
  id: string;
  /** Level number 1-20; 0 for unnumbered preview levels. */
  number: number;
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
}
