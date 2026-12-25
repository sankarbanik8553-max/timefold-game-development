import * as THREE from 'three';
import { budGeometry, leafCrown, rng } from '../environments/props';
import { snowAgain, snowBed, snowy } from '../environments/snowland';
import { glowLight } from '../effects/glowLight';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { playerRect, rectsOverlap, type Rect } from '../physics/PhysicsWorld';
import type { Materials } from '../environments/materials';
import { echoSymbolTexture, glyphTexture, muralTexture } from '../environments/glyphs';
import { TemporalObject } from '../time/TemporalObject';
import { existsIn, type Era } from '../time/TimeState';
import { SequencePuzzle, type SequenceOutcome } from '../puzzles/SequencePuzzle';
import { Beams } from './Beams';
import type { BeamDef, BoxDef, CollectibleDef, DoorDef, EchoDef, InteractableDef, LevelDef, LoreEntry } from './LevelData';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { CharacterModel } from '../characters/CharacterModel';
import { recruitmentProblem } from '../characters/CharacterRoster';
import { Platforms, type TemporalFieldState } from './Platforms';
import { HidingChild } from './HidingChild';
import { acrossOf, LANES, laneOf, ROAD, solidZ } from '../config/road';

/** Doors, veils and light bridges reach across all three paths. */
const S = ROAD.slab;

/** Gameplay events produced by mechanisms; Game turns them into UI, audio and save. */
export type MechEvent =
  | { type: 'awaken'; ability: 'echoSight'; lore?: LoreEntry }
  | { type: 'lore'; lore: LoreEntry; heading?: string; found?: number }
  | { type: 'stone'; id: string; outcome: SequenceOutcome }
  | { type: 'dormant'; text: string }
  | { type: 'doorOpened'; id: string }
  | { type: 'collected'; def: CollectibleDef }
  /** The mechanism answers another character's ability (shown as a hint, never a dead end). */
  | { type: 'needs'; character: CharacterId; text: string }
  | { type: 'info'; text: string }
  | { type: 'grown'; id: string }
  /** `waiting`: the door it feeds needs another generator as well. */
  | { type: 'powered'; id: string; waiting: boolean }
  | { type: 'recruit'; character: CharacterId; lore?: LoreEntry }
  /** A prism was turned. */
  | { type: 'turned'; id: string }
  /** A light beam reached its receiver (`waiting`: its door still needs another beam). */
  | { type: 'charged'; beam: BeamDef; waiting: boolean }
  /** Aaron takes the Time Core from its altar (Level 1): Time Shift unlocks. */
  | { type: 'coreFound'; lore?: LoreEntry };

/** Saved per-level mechanism state (resume at checkpoint). */
export interface MechState {
  used: string[];
  solved: string[];
}

/** Echo Sight colour identity — pale violet-blue, distinct from Time Shift cyan. */
export const ECHO_COLOR = 0xa9b8ff;
const LIT_COLOR = new THREE.Color(0x5fe8ff);
const DORMANT_COLOR = new THREE.Color(0x3a4a52);
const WRONG_COLOR = new THREE.Color(0xff5a5a);

const INTERACT_RANGE_X = 1.3;
const INTERACT_RANGE_Y = 1.7;

interface Stone {
  def: InteractableDef;
  emblem: THREE.MeshStandardMaterial;
  flash: number; // >0 while flashing red after a wrong order
}
interface Door {
  def: DoorDef;
  group: THREE.Group;
  collider: RAPIER.Collider;
  open: boolean;
  anim: number; // 0 closed → 1 fully sunk
  lamp: THREE.MeshStandardMaterial | null;
}
interface Vine {
  def: InteractableDef;
  parts: { box: BoxDef; collider: RAPIER.Collider; pivot: THREE.Group; solid: boolean }[];
  outline: THREE.LineBasicMaterial;
  pod: THREE.Group;
  core: THREE.MeshStandardMaterial;
  grown: boolean;
  anim: number;
}
interface Generator {
  def: InteractableDef;
  gear: THREE.Object3D;
  lamp: THREE.MeshStandardMaterial;
  powered: boolean;
}
interface CoreAltar {
  def: InteractableDef;
  core: THREE.Group;
  light: THREE.PointLight;
  taken: boolean;
  anim: number;
}
interface Recruit {
  def: InteractableDef;
  model: CharacterModel;
  beacon: THREE.Mesh;
  joined: boolean;
  anim: number;
}

/** Aerin's identity colour (spec §7: green, organic). */
export const AERIN_COLOR = 0x7dff8a;
/** Nyra's identity colour (spec §7: orange / gold, mechanical). */
export const NYRA_COLOR = 0xffa53a;
/** Does something on these paths touch a hero at depth z? */
const reaches = (lanes: EchoDef['lanes'], z: number): boolean => !lanes || Math.abs(z - solidZ(lanes)) < acrossOf(lanes).solid / 2 + 0.34;

interface PathPlatform {
  def: EchoDef;
  rect: Rect;
  collider: RAPIER.Collider | null;
  mat: THREE.Material & { opacity: number };
  edge: THREE.LineBasicMaterial;
  solid: boolean;
  /** veil: solid until seen through, the other way round from a path. */
  veil?: THREE.Mesh;
}
interface Pickup {
  def: CollectibleDef;
  group: THREE.Group;
  mats: (THREE.Material & { opacity: number })[];
  taken: boolean;
  /** Collected on an earlier visit: shown faintly, not collectable again. */
  previously: boolean;
  anim: number;
}

/**
 * Level mechanisms (spec §9.2, §13, §14): interactables (murals, glyph stones),
 * sequence puzzles, doors, Echo Sight reveals (symbols, invisible paths, ghost
 * replays) and collectibles. Engine-side but render-optional: everything works
 * in headless tests, where canvas textures are simply absent.
 */
export class Mechanisms {
  readonly root = new THREE.Group();
  private temporal: TemporalObject[] = [];
  private stones = new Map<string, Stone>();
  private puzzles = new Map<string, SequencePuzzle>();
  private doors = new Map<string, Door>();
  private paths: PathPlatform[] = [];
  private pickups: Pickup[] = [];
  private echoVisuals: { mat: THREE.Material & { opacity: number }; base: number }[] = [];
  private ghosts: { def: EchoDef; group: THREE.Group; t: number; length: number }[] = [];
  private muralGlow: Map<string, THREE.MeshStandardMaterial> = new Map();
  private used = new Set<string>();
  private echoStrength = 0;
  private era: Era = 'present';
  private child: HidingChild | null = null;
  private vines = new Map<string, Vine>();
  private generators = new Map<string, Generator>();
  private recruits = new Map<string, Recruit>();
  private altars = new Map<string, CoreAltar>();
  /** Kael's targets: unstable stones and moving platforms. */
  readonly platforms: Platforms;
  /** Light beams and prisms (Chapter 3). */
  readonly beams: Beams;
  /** Events caused by something other than an interaction (a beam freed by a Time Shift). */
  private pending: MechEvent[] = [];

  constructor(private def: LevelDef, private physics: PhysicsWorld, private M: Materials) {
    this.platforms = new Platforms(def.unstables ?? [], def.movers ?? [], physics, M);
    this.root.add(this.platforms.root);
    for (const p of def.puzzles ?? []) this.puzzles.set(p.id, new SequencePuzzle(p.id, p.order));
    for (const i of def.interactables ?? []) {
      if (i.kind === 'vineSeed') this.buildVine(i);
      else if (i.kind === 'generator') this.buildGenerator(i);
      else if (i.kind === 'recruit') this.buildRecruit(i);
      else if (i.kind === 'timeCore') this.buildAltar(i);
      else if (i.kind === 'prism') continue; // built by Beams
      else this.buildInteractable(i);
    }
    for (const d of def.doors ?? []) this.buildDoor(d);
    this.beams = new Beams(def, physics, M, (id) => !this.isDoorOpen(id));
    this.root.add(this.beams.root);
    this.beams.retrace();
    for (const e of def.echoes ?? []) this.buildEcho(e);
    for (const c of def.collectibles ?? []) this.buildPickup(c);
    if (def.seek) { this.child = new HidingChild(def.seek); this.root.add(this.child.group); }
    this.validate();
  }

  // ------------------------------------------------------------------ queries
  /** The interactable the player can use right now, if any (companions who joined are gone). */
  nearest(px: number, py: number): InteractableDef | null {
    let best: InteractableDef | null = null;
    let bestD = Infinity;
    for (const i of this.def.interactables ?? []) {
      if ((i.kind === 'recruit' || i.kind === 'timeCore') && this.used.has(i.id)) continue;
      const dx = Math.abs(px - i.x);
      const dy = Math.abs(py - (i.y + 0.82));
      if (dx > INTERACT_RANGE_X || dy > INTERACT_RANGE_Y) continue;
      if (dx < bestD) {
        bestD = dx;
        best = i;
      }
    }
    return best;
  }

  isDoorOpen(id: string): boolean {
    return this.doors.get(id)?.open ?? false;
  }
  isSolved(puzzleId: string): boolean {
    return this.puzzles.get(puzzleId)?.solved ?? this.beams.isSolved(puzzleId);
  }
  isUsed(id: string): boolean {
    return this.used.has(id);
  }
  litStones(puzzleId: string): string[] {
    return this.puzzles.get(puzzleId)?.lit ?? [];
  }
  /** Ids of collectibles picked up during this visit. */
  takenThisVisit(): string[] {
    return this.pickups.filter((p) => p.taken && !p.previously).map((p) => p.def.id);
  }
  isGrown(id: string): boolean {
    return this.vines.get(id)?.grown ?? false;
  }
  isPowered(id: string): boolean {
    return this.generators.get(id)?.powered ?? false;
  }
  /** Is a grown vine platform solid yet? (it waits until the player is clear) */
  vineSolid(id: string): boolean {
    return this.vines.get(id)?.parts.every((p) => p.solid) ?? false;
  }
  /** Is an Echo path platform currently solid? (tests / debug) */
  pathSolid(id: string): boolean {
    return this.paths.find((p) => p.def.id === id)?.solid ?? false;
  }

  // ------------------------------------------------------------------ actions
  /** Use an interactable as `character`. Companion mechanisms answer only their companion. */
  interact(id: string, era: Era, character: CharacterId = 'aaron'): MechEvent[] {
    const i = (this.def.interactables ?? []).find((x) => x.id === id);
    if (!i) return [];
    const out: MechEvent[] = [];
    if (i.kind === 'vineSeed') return this.useVine(i, character);
    if (i.kind === 'generator') return this.useGenerator(i, character, era);
    if (i.kind === 'prism') {
      if (this.beams.isSettled(i.id)) return [{ type: 'info', text: 'The light is steady. Leave it be.' }];
      this.beams.turn(i.id);
      return [{ type: 'turned', id: i.id }, ...this.lightEvents()];
    }
    if (i.kind === 'timeCore') {
      const a = this.altars.get(i.id);
      if (!a || a.taken) return [];
      if (character !== 'aaron') return [{ type: 'needs', character: 'aaron', text: 'The altar waits for Aaron.' }];
      a.taken = true;
      a.anim = 0;
      this.used.add(i.id);
      return [{ type: 'coreFound', lore: i.lore }];
    }
    if (i.kind === 'recruit') {
      const r = this.recruits.get(i.id);
      if (!r || r.joined) return [];
      r.joined = true;
      r.anim = 0;
      this.used.add(i.id);
      return [{ type: 'recruit', character: i.character!, lore: i.lore }];
    }
    if (i.kind === 'mural') {
      if (i.unlocks && character !== 'aaron' && !this.used.has(i.id)) {
        return [{ type: 'needs', character: 'aaron', text: 'The mural answers only the Time Core on Aaron\'s wrist.' }];
      }
      const first = !this.used.has(i.id);
      this.used.add(i.id);
      const glow = this.muralGlow.get(i.id);
      if (glow) glow.emissiveIntensity = 1.6;
      if (first && i.unlocks) out.push({ type: 'awaken', ability: i.unlocks, lore: i.lore });
      else if (i.lore) out.push({ type: 'lore', lore: i.lore });
      return out;
    }
    // glyph stone
    if (i.worksIn && !existsIn(i.worksIn, era)) {
      out.push({ type: 'dormant', text: i.dormantText ?? 'Nothing happens.' });
      return out;
    }
    const puzzle = i.puzzle ? this.puzzles.get(i.puzzle) : undefined;
    if (!puzzle) return out;
    const outcome = puzzle.activate(i.id);
    out.push({ type: 'stone', id: i.id, outcome });
    if (outcome === 'wrong') {
      for (const s of this.stones.values()) if (s.def.puzzle === puzzle.id) s.flash = 0.9;
    }
    if (outcome === 'solved') {
      const pd = this.def.puzzles?.find((p) => p.id === puzzle.id);
      if (pd && this.openDoor(pd.opens)) out.push({ type: 'doorOpened', id: pd.opens });
    }
    this.refreshStones();
    return out;
  }

  /** Follow the light again and report what it has just reached. */
  private lightEvents(): MechEvent[] {
    const out: MechEvent[] = [];
    for (const beam of this.beams.retrace()) {
      const open = !beam.opens || this.beams.opensDoor(beam.opens);
      out.push({ type: 'charged', beam, waiting: !open });
      if (beam.opens && open && this.openDoor(beam.opens)) out.push({ type: 'doorOpened', id: beam.opens });
    }
    // an opened door no longer stops light
    if (out.some((e) => e.type === 'doorOpened')) out.push(...this.lightEvents());
    return out;
  }

  /** Events waiting to be handled (each is returned once). */
  takePending(): MechEvent[] {
    return this.pending.splice(0);
  }

  private useVine(i: InteractableDef, character: CharacterId): MechEvent[] {
    const v = this.vines.get(i.id)!;
    if (v.grown) return [i.lore ? { type: 'lore', lore: i.lore, heading: 'LIVING VINES' } : { type: 'info', text: 'The vines hold firm.' }];
    if (character !== 'aerin') {
      return [{ type: 'needs', character: 'aerin', text: 'A dormant vine seed. Aerin\'s Nature Manipulation could make it grow.' }];
    }
    v.grown = true;
    v.anim = 0;
    this.used.add(i.id);
    const out: MechEvent[] = [{ type: 'grown', id: i.id }];
    // plant mechanism (spec §7.2): roots heave a door open
    if (i.opens && this.openDoor(i.opens)) out.push({ type: 'doorOpened', id: i.opens });
    return out;
  }

  /** Does every generator wired to this door run? (False if none is.) */
  private poweredDoor(door: string): boolean {
    const wired = [...this.generators.values()].filter((g) => g.def.opens === door);
    return wired.length > 0 && wired.every((g) => g.powered);
  }

  private useGenerator(i: InteractableDef, character: CharacterId, era: Era): MechEvent[] {
    const g = this.generators.get(i.id)!;
    if (g.powered) return [{ type: 'info', text: 'The generator hums steadily.' }];
    if (character !== 'nyra' && i.runsIn !== era) {
      if (i.runsIn) return [{ type: 'dormant', text: i.dormantText ?? `Broken in this age. Nyra could repair it, or start it in the ${i.runsIn === 'past' ? 'Past' : 'Present'}.` }];
      return [{ type: 'needs', character: 'nyra', text: 'A broken Chronari generator. Nyra could repair it.' }];
    }
    g.powered = true;
    this.used.add(i.id);
    const waiting = i.opens !== undefined && !this.poweredDoor(i.opens);
    const out: MechEvent[] = [{ type: 'powered', id: i.id, waiting }];
    if (i.opens && !waiting && this.openDoor(i.opens)) out.push({ type: 'doorOpened', id: i.opens });
    if (i.lore) out.push({ type: 'lore', lore: i.lore, heading: 'CHRONARI MACHINE' });
    return out;
  }

  /**
   * Fixed-step update for things that collide: moving/unstable platforms and
   * grown vines (which turn solid only once the player is clear of them).
   * Returns the carry delta for a player riding a moving platform.
   */
  stepPlatforms(dt: number, px: number, py: number, vy: number): { dx: number; dy: number } {
    const pr = playerRect(px, py);
    for (const v of this.vines.values()) {
      if (!v.grown) continue;
      for (const p of v.parts) {
        if (p.solid || rectsOverlap(pr, p.box, 0.02)) continue;
        p.solid = true;
        p.collider.setEnabled(true);
      }
    }
    this.beams.step(pr);
    return this.platforms.fixedStep(dt, px, py, vy);
  }

  setTemporalField(f: TemporalFieldState): void {
    this.platforms.setField(f);
  }

  /** Pick up collectibles Aaron touches. Echo-only ones need Echo Sight to be visible. */
  checkPickups(px: number, py: number, era: Era, echoStrength: number, pz = 0): MechEvent[] {
    const out: MechEvent[] = [];
    const pr = playerRect(px, py);
    for (const p of this.pickups) {
      if (p.taken || p.previously) continue;
      if (p.def.presence && !existsIn(p.def.presence, era)) continue;
      if (p.def.echoOnly && echoStrength < 0.5) continue;
      if (p.def.lane !== undefined && p.def.lane !== laneOf(pz)) continue;
      if (!rectsOverlap(pr, { x: p.def.x, y: p.def.y, w: 0.8, h: 0.8 })) continue;
      p.taken = true;
      p.anim = 0;
      out.push({ type: 'collected', def: p.def });
    }
    return out;
  }

  /** Found! The child laughs and hides somewhere else, or opens the door when it has been found everywhere. */
  checkSeek(px: number, py: number, pz: number, era: Era, echoStrength: number): MechEvent[] {
    const c = this.child;
    if (!c || c.at >= c.def.hides.length || echoStrength < 0.5 || !c.near(px, py, pz, era)) return [];
    const h = c.def.hides[c.at];
    this.used.add(c.key(c.at));
    c.at++;
    const out: MechEvent[] = [{ type: 'lore', lore: h.found, heading: `HIDE AND SEEK · ${c.at} OF ${c.def.hides.length}`, found: c.at }];
    if (c.at === c.def.hides.length && this.openDoor(c.def.opens)) out.push({ type: 'doorOpened', id: c.def.opens });
    return out;
  }
  /** How often the hiding child has been found. */
  get found(): number { return this.child?.at ?? 0; }

  /** Mark collectibles already found on earlier visits (save data). */
  markPreviouslyCollected(ids: Set<string>): void {
    for (const p of this.pickups) {
      p.previously = ids.has(p.def.id);
      p.taken = false;
      p.anim = 0;
    }
  }

  getState(): MechState {
    return { used: [...this.used], solved: [...[...this.puzzles.values()].filter((p) => p.solved).map((p) => p.id), ...this.beams.solvedIds()] };
  }

  /** Restore checkpoint state; null resets everything (new game). */
  restore(state: MechState | null): void {
    this.used = new Set(state?.used ?? []);
    this.pending = [];
    this.beams.restore(state?.solved ?? []);
    for (const [id, p] of this.puzzles) p.restore(state?.solved.includes(id) ?? false);
    for (const v of this.vines.values()) {
      v.grown = this.used.has(v.def.id);
      v.anim = v.grown ? 1 : 0;
      for (const p of v.parts) {
        p.solid = v.grown;
        p.collider.setEnabled(v.grown);
      }
      this.placeVine(v);
    }
    for (const g of this.generators.values()) g.powered = this.used.has(g.def.id);
    for (const a of this.altars.values()) {
      a.taken = this.used.has(a.def.id);
      a.anim = a.taken ? 1 : 0;
    }
    for (const r of this.recruits.values()) {
      r.joined = this.used.has(r.def.id);
      r.anim = r.joined ? 1 : 0;
    }
    this.child?.restore(this.used);
    for (const d of this.doors.values()) {
      if (d.def.style === 'seal') continue; // the fights decide (setSeal)
      const opener = this.def.puzzles?.find((p) => p.opens === d.def.id);
      const vine = [...this.vines.values()].find((v) => v.def.opens === d.def.id);
      const open = (opener ? this.puzzles.get(opener.id)!.solved : false) || this.poweredDoor(d.def.id) || (vine?.grown ?? false) || this.beams.opensDoor(d.def.id) || (this.child?.def.opens === d.def.id && this.child.at >= this.child.def.hides.length);
      d.open = open;
      d.anim = open ? 1 : 0;
      d.collider.setEnabled(!open);
      this.placeDoor(d);
    }
    this.beams.retrace();
    for (const [id, m] of this.muralGlow) m.emissiveIntensity = this.used.has(id) ? 1.6 : 0.25;
    for (const s of this.stones.values()) s.flash = 0;
    this.refreshStones();
  }

  /** Unlit stones forget partial progress (e.g. after respawn). Solved puzzles stay solved. */
  resetPartialPuzzles(): void {
    for (const p of this.puzzles.values()) p.reset();
    this.refreshStones();
  }

  setEra(era: Era, instant = false): void {
    this.era = era;
    this.platforms.setEra(era);
    for (const t of this.temporal) t.setEra(era, instant);
    this.beams.setEra(era);
    this.pending.push(...this.lightEvents());
    this.refreshStones();
  }

  /**
   * Apply Echo Sight. Path platforms become solid only while it is active, and
   * never inside Aaron (same safety rule as Time Shift): a platform overlapping
   * him waits until he has moved clear.
   */
  setEcho(strength: number, active: boolean, px: number, py: number, pz = 0): void {
    this.echoStrength = strength;
    const pr = playerRect(px, py);
    for (const p of this.paths) {
      const here = !p.def.presence || existsIn(p.def.presence, this.era);
      const on = here && (p.veil ? !active : active);
      const solid = on && (p.solid || !rectsOverlap(pr, p.rect, 0.02) || !reaches(p.def.lanes, pz));
      if (solid !== p.solid) {
        p.solid = solid;
        p.collider?.setEnabled(solid);
      }
    }
  }

  update(dt: number, time: number): void {
    for (const t of this.temporal) t.update(dt);
    const e = this.echoStrength;
    for (const v of this.echoVisuals) v.mat.opacity = v.base * e;
    for (const p of this.paths) {
      // a faint shimmer hints at hidden paths even without Echo Sight
      const here = !p.def.presence || existsIn(p.def.presence, this.era);
      if (p.veil) {
        // plain rock until Echo Sight shows that nothing is there; what is left is its outline
        const see = here ? e : 1;
        p.veil.visible = here && see < 0.98;
        p.mat.opacity = 1 - see;
        p.edge.opacity = here ? 0.75 * e : 0;
        continue;
      }
      // a memory of the other age is only a thin outline
      p.mat.opacity = here ? 0.03 + 0.32 * e : 0.02 * e;
      p.edge.opacity = here ? 0.05 + 0.85 * e : 0.16 * e;
    }
    this.child?.update(dt, e, this.era);
    for (const g of this.ghosts) this.updateGhost(g, dt, e);
    for (const s of this.stones.values()) {
      if (s.flash > 0) {
        s.flash = Math.max(0, s.flash - dt);
        const on = Math.floor(s.flash * 8) % 2 === 0;
        s.emblem.emissive.copy(on ? WRONG_COLOR : DORMANT_COLOR);
        s.emblem.emissiveIntensity = on ? 2 : 0.3;
        if (s.flash === 0) this.refreshStones();
      }
    }
    for (const d of this.doors.values()) {
      if (d.open && d.anim < 1) {
        d.anim = Math.min(1, d.anim + dt / 1.8);
        this.placeDoor(d);
      }
    }
    for (const p of this.pickups) this.animatePickup(p, dt, time, e);
    this.platforms.update(dt, time);
    this.beams.update(dt, time, e);
    for (const v of this.vines.values()) {
      if (v.grown && v.anim < 1) {
        v.anim = Math.min(1, v.anim + dt / 0.9);
        this.placeVine(v);
      }
      v.outline.opacity = v.grown ? 0 : 0.24 + Math.sin(time * 3) * 0.12;
      v.core.emissiveIntensity = v.grown ? 0.25 : 0.22 + Math.sin(time * 2.5) * 0.12;
      v.pod.scale.setScalar(v.grown ? 0.75 : 1 + Math.sin(time * 2.5) * 0.04);
    }
    for (const g of this.generators.values()) {
      if (g.powered) {
        g.gear.rotation.z -= dt * 3;
        g.lamp.emissive.setHex(NYRA_COLOR);
        g.lamp.emissiveIntensity = 2.4;
      } else if (g.def.runsIn === this.era) {
        // whole in this age, only switched off: a calm lamp, the gear just ticking
        if (Math.sin(time * 2) > 0.9) g.gear.rotation.z -= dt;
        g.lamp.emissive.setHex(0x5ff2ff);
        g.lamp.emissiveIntensity = 1.2 + 0.5 * Math.sin(time * 2);
      } else {
        g.lamp.emissive.setHex(0xff3b2f);
        g.lamp.emissiveIntensity = Math.sin(time * 9) > 0.6 ? 2.2 : 0.25; // broken: stuttering red lamp
      }
    }
    for (const a of this.altars.values()) {
      if (a.taken) {
        a.anim = Math.min(1, a.anim + dt * 1.4);
        const k = 1 - a.anim;
        a.core.scale.setScalar(Math.max(0.001, k));
        a.core.position.y = a.def.y + 1.55 + a.anim * 0.9;
        a.core.visible = k > 0.01;
        a.light.intensity = 4 * k;
      } else {
        a.core.visible = true;
        a.core.scale.setScalar(1);
        a.core.position.y = a.def.y + 1.55 + Math.sin(time * 1.8) * 0.06;
        a.core.rotation.y = time * 0.9;
        a.light.intensity = 3.2 + Math.sin(time * 2.6) * 0.8;
      }
    }
    for (const r of this.recruits.values()) {
      if (r.joined) {
        r.anim = Math.min(1, r.anim + dt * 1.6);
        const k = 1 - r.anim;
        r.model.root.scale.setScalar(Math.max(0.001, k));
        r.model.root.visible = k > 0.01;
        r.beacon.visible = k > 0.01;
      } else {
        r.model.root.scale.setScalar(1);
        r.model.root.visible = r.beacon.visible = true;
        r.model.animate(dt, { speed: 0, grounded: true, vy: 0 });
        r.beacon.scale.setScalar(1 + Math.sin(time * 2) * 0.08);
      }
    }
  }

  dispose(): void {
    this.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }

  // ------------------------------------------------------------------ builders
  private buildInteractable(i: InteractableDef): void {
    if (i.kind === 'mural') {
      const g = new THREE.Group();
      g.position.set(i.x, i.y, -1.5);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, 0.5), this.M.ruinPast);
      slab.position.y = 1.45;
      slab.castShadow = slab.receiveShadow = true;
      const tex = muralTexture();
      const glow = new THREE.MeshStandardMaterial({
        color: 0x223038, emissive: 0x5fe8ff, emissiveIntensity: 0.25,
        map: tex, emissiveMap: tex, transparent: true, alphaTest: 0.2, roughness: 0.6,
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), glow);
      face.position.set(0, 1.5, 0.26);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.25, 0.65), this.M.gold);
      cap.position.y = 3.0;
      g.add(slab, face, cap);
      this.muralGlow.set(i.id, glow);
      this.root.add(g);
      return;
    }
    // glyph stone: a carved monolith with a glowing emblem; broken outside its era
    const tex = i.glyph ? glyphTexture(i.glyph) : null;
    const emblem = new THREE.MeshStandardMaterial({
      color: 0x1b2328, emissive: DORMANT_COLOR.clone(), emissiveIntensity: 0.3,
      map: tex, emissiveMap: tex, transparent: !!tex, alphaTest: tex ? 0.2 : 0, roughness: 0.5,
    });
    const intact = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.6), this.M.ruinPast);
    body.position.y = 0.65;
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 0.72), this.M.gold);
    top.position.y = 1.36;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), emblem);
    face.position.set(0, 0.78, 0.31);
    for (const m of [body, top]) m.castShadow = m.receiveShadow = true;
    intact.add(body, top, face);

    const g = new THREE.Group();
    g.position.set(i.x, i.y, -0.95);
    if (i.worksIn && i.worksIn !== 'both') {
      // the stone exists in both eras, but outside `worksIn` it is cracked and tilted
      const broken = new THREE.Group();
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), this.M.ruin);
      a.position.set(0, 0.35, 0);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 0.55), this.M.ruin);
      b.position.set(0.12, 0.92, 0.02);
      b.rotation.z = -0.35;
      const chunk = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.3), this.M.rockDark);
      chunk.position.set(-0.6, 0.12, 0.25);
      chunk.rotation.set(0.3, 0.5, 0.2);
      for (const m of [a, b, chunk]) m.castShadow = m.receiveShadow = true;
      broken.add(a, b, chunk);
      const other = i.worksIn === 'past' ? 'present' : 'past';
      const tIntact = new TemporalObject(i.worksIn, null, null, intact, null);
      const tBroken = new TemporalObject(other, null, null, broken, null);
      this.temporal.push(tIntact, tBroken);
      g.add(tIntact.group, tBroken.group);
      // the emblem material was cloned by TemporalObject; keep a handle to the live one
      const live = (tIntact.group.children[0].children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial;
      this.stones.set(i.id, { def: i, emblem: live, flash: 0 });
    } else {
      g.add(intact);
      this.stones.set(i.id, { def: i, emblem, flash: 0 });
    }
    this.root.add(g);
  }

  private buildDoor(d: DoorDef): void {
    const collider = this.physics.addStaticBox({ x: d.x, y: d.y, w: d.w, h: d.h, d: 4 });
    if (d.style === 'seal') {
      this.buildSeal(d, collider);
      return;
    }
    if (d.style === 'mechanical') {
      this.buildMechanicalDoor(d, collider);
      return;
    }
    const group = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, S), this.M.ruinPast);
    slab.castShadow = slab.receiveShadow = true;
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.12, d.h, S + 0.1), this.M.gold);
    trimL.position.x = -d.w / 2 + 0.06;
    const trimR = trimL.clone();
    trimR.position.x = d.w / 2 - 0.06;
    group.add(slab, trimL, trimR);
    const glyphs: ('star' | 'sun' | 'moon')[] = ['star', 'sun', 'moon'];
    glyphs.forEach((k, n) => {
      const tex = glyphTexture(k);
      const m = new THREE.MeshStandardMaterial({ color: 0x1b2328, emissive: 0x5fe8ff, emissiveIntensity: 0.5, map: tex, emissiveMap: tex, transparent: !!tex, alphaTest: tex ? 0.2 : 0 });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), m);
      p.position.set(0, d.h / 2 - 0.8 - n * 0.85, S / 2 + 0.01);
      group.add(p);
    });
    // stone frame that stays when the door sinks
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(d.w + 1.2, 0.5, S + 0.2), this.M.ruinPast);
    lintel.position.set(d.x, d.y + d.h / 2 + 0.25, 0);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.45, d.h, 0.7), this.M.ruinPast);
    postL.position.set(d.x - d.w / 2 - 0.4, d.y, -S / 2 - 0.3);
    const postR = postL.clone();
    postR.position.x = d.x + d.w / 2 + 0.4;
    for (const m of [lintel, postL, postR]) m.castShadow = m.receiveShadow = true;
    this.root.add(group, lintel, postL, postR);
    const door: Door = { def: d, group, collider, open: false, anim: 0, lamp: null };
    this.placeDoor(door);
    this.doors.set(d.id, door);
  }

  /** Chronari machine-gate: bronze shutter with a status lamp (Nyra's doors). */
  private buildMechanicalDoor(d: DoorDef, collider: RAPIER.Collider): void {
    const metal = new THREE.MeshStandardMaterial({ color: 0x6a5a48, metalness: 0.75, roughness: 0.42 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2b2622, metalness: 0.6, roughness: 0.55 });
    // worn bronze: the photographed metal, in this gate's own two tones
    if (this.M.gold.map) for (const m of [metal, dark]) { m.map = this.M.gold.map; m.normalMap = this.M.gold.normalMap; m.color.multiplyScalar(m === metal ? 2.6 : 2.2); m.metalness = 0.5; m.roughness = 0.6; }
    const group = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(d.w, d.h, S - 0.1), metal);
    slab.castShadow = slab.receiveShadow = true;
    group.add(slab);
    // horizontal shutter ribs
    for (let y = -d.h / 2 + 0.35; y < d.h / 2 - 0.2; y += 0.55) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(d.w + 0.04, 0.12, S - 0.04), dark);
      rib.position.y = y;
      group.add(rib);
    }
    const lamp = new THREE.MeshStandardMaterial({ color: 0x220a06, emissive: 0xff3b2f, emissiveIntensity: 1.6 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), lamp);
    bulb.position.set(0, d.h / 2 - 0.35, S / 2);
    group.add(bulb);
    const frameMat = this.M.ruinPast;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(d.w + 1.2, 0.5, S + 0.2), frameMat);
    lintel.position.set(d.x, d.y + d.h / 2 + 0.25, 0);
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.45, d.h, 0.7), frameMat);
    postL.position.set(d.x - d.w / 2 - 0.4, d.y, -S / 2 - 0.3);
    const postR = postL.clone();
    postR.position.x = d.x + d.w / 2 + 0.4;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, d.h + 0.5, 8), this.M.gold);
    pipe.position.set(d.x - d.w / 2 - 0.75, d.y + 0.25, -S / 2 - 0.2);
    for (const m of [lintel, postL, postR]) m.castShadow = m.receiveShadow = true;
    this.root.add(group, lintel, postL, postR, pipe);
    const door: Door = { def: d, group, collider, open: false, anim: 0, lamp };
    this.placeDoor(door);
    this.doors.set(d.id, door);
  }

  /** A fight's wall of light: two thorn-dark posts and a magenta curtain that thins out upward. Open until a fight closes it. */
  private buildSeal(d: DoorDef, collider: RAPIER.Collider): void {
    const group = new THREE.Group();
    const foot = -d.h / 2;
    const light = (opacity: number) => new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
    for (const [h, o] of [[2, 0.3], [3.4, 0.22], [5, 0.14]] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, S), light(o));
      m.position.y = foot + h / 2;
      group.add(m);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.05, 6, 28), light(0.9));
    ring.position.set(-0.12, foot + 1.7, 0);
    ring.rotation.y = 1.1;
    group.add(ring);
    for (const z of [-S / 2 - 0.1, S / 2 + 0.1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, z < 0 ? 4.4 : 0.7, 6), this.M.ruinPast);
      post.position.set(d.x, d.y + foot + (z < 0 ? 2.2 : 0.35), z);
      this.root.add(post);
    }
    this.root.add(group);
    collider.setEnabled(false);
    const door: Door = { def: d, group, collider, open: true, anim: 1, lamp: null };
    this.placeDoor(door);
    this.doors.set(d.id, door);
  }

  /** Close or open a fight's seal. Returns true if it changed. */
  setSeal(id: string, closed: boolean): boolean {
    const d = this.doors.get(id);
    if (!d || d.def.style !== 'seal' || d.open === !closed) return false;
    d.open = !closed;
    d.collider.setEnabled(closed);
    if (closed) {
      d.anim = 0;
      this.placeDoor(d);
    }
    return true;
  }

  private placeDoor(d: Door): void {
    if (d.def.style === 'seal') {
      d.group.position.set(d.def.x, d.def.y, 0);
      d.group.scale.set(1, 1, Math.max(0.001, 1 - d.anim));
      d.group.visible = d.anim < 1;
      return;
    }
    const e = d.anim * d.anim * (3 - 2 * d.anim);
    d.group.position.set(d.def.x, d.def.y - e * (d.def.h - 0.05), 0);
    d.group.visible = d.anim < 1;
    if (d.lamp) d.lamp.emissive.setHex(d.open ? 0x5dff8a : 0xff3b2f);
  }

  private openDoor(id: string): boolean {
    const d = this.doors.get(id);
    if (!d || d.open) return false;
    d.open = true;
    d.collider.setEnabled(false);
    return true;
  }

  private echoMat(color = ECHO_COLOR, base = 0.9, map: THREE.Texture | null = null): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({
      color, map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    });
    this.echoVisuals.push({ mat: m, base });
    return m;
  }

  private buildEcho(e: EchoDef): void {
    if (e.kind === 'symbol') {
      const tex = echoSymbolTexture(e.glyph ?? 'sun', e.marks ?? 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.echoMat(ECHO_COLOR, 1, tex));
      m.position.set(e.x, e.y, e.lanes ? acrossOf(e.lanes).z : -0.6);
      m.renderOrder = 5;
      this.root.add(m);
      return;
    }
    const a = acrossOf(e.lanes ?? [0, 1, 2]);
    const deep = e.lanes ? { d: a.solid, z: solidZ(e.lanes), narrow: true } : { d: 4 };
    if (e.kind === 'veil' || e.kind === 'mirage') {
      const w = e.w ?? 1.4;
      const h = e.h ?? (e.kind === 'mirage' ? 0.4 : 6);
      const collider = e.kind === 'veil' ? this.physics.addStaticBox({ x: e.x, y: e.y, w, h, ...deep }) : null;
      const mat = ((e.kind === 'mirage' ? (e.snow ? this.M.grass : this.M.ruin) : this.M.rock) as THREE.MeshStandardMaterial).clone();
      mat.transparent = true;
      snowAgain(mat);
      // drifted snow looks like snow on rock in every way: only what is under it tells
      const drift = Boolean(e.snow) && snowy(this.M);
      const geo = drift ? snowBed(w, ROAD.slab, h * 1.1, e.x, 0, 0.7).translate(0, h / 2, 0).scale(1, 1, a.drawn / ROAD.slab) : e.kind === 'mirage' ? new THREE.BoxGeometry(w, h, a.drawn) : new THREE.BoxGeometry(w, h, a.drawn, 2, 6, 6);
      // a rough face: the same shove for every corner that shares a place, so no gaps open
      const at = geo.attributes.position as THREE.BufferAttribute;
      if (e.kind === 'veil') for (let i = 0; i < at.count; i++) {
        const k = Math.sin(at.getX(i) * 12.9 + at.getY(i) * 7.3 + at.getZ(i) * 5.1) * 0.13;
        at.setXYZ(i, at.getX(i) + k, at.getY(i), at.getZ(i) + k);
      }
      if (!drift) geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(e.x, e.y, a.z);
      const edge = new THREE.LineBasicMaterial({ color: ECHO_COLOR, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, a.drawn)), edge);
      lines.position.copy(mesh.position);
      lines.renderOrder = 4;
      this.root.add(mesh, lines);
      this.paths.push({ def: e, rect: { x: e.x, y: e.y, w, h }, collider, mat, edge, solid: true, veil: mesh });
      return;
    }
    if (e.kind === 'path') {
      const w = e.w ?? 1.6;
      const h = e.h ?? 0.3;
      const collider = this.physics.addStaticBox({ x: e.x, y: e.y, w, h, ...deep });
      collider.setEnabled(false);
      const mat = new THREE.MeshBasicMaterial({ color: ECHO_COLOR, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending });
      const geo = new THREE.BoxGeometry(w, h, a.drawn);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(e.x, e.y, a.z);
      const edge = new THREE.LineBasicMaterial({ color: ECHO_COLOR, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge);
      mesh.add(lines);
      mesh.renderOrder = 4;
      this.root.add(mesh);
      this.paths.push({ def: e, rect: { x: e.x, y: e.y, w, h }, collider, mat, edge, solid: false });
      return;
    }
    // ghost: a translucent Chronari figure replaying how the stones were touched
    const group = new THREE.Group();
    const mat = this.echoMat(0xc9b8ff, 0.75);
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 10, 1, true), mat);
    body.position.y = 0.68;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat);
    head.position.y = 1.55;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), mat);
    arm.name = 'arm';
    arm.position.set(0.2, 1.05, 0.1);
    arm.rotation.z = 0.25;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 32), this.echoMat(0xffffff, 0.9));
    ring.name = 'ring';
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;
    group.add(body, head, arm, ring);
    group.position.set(e.x, e.y, -0.5);
    group.renderOrder = 5;
    this.root.add(group);
    const route = e.route ?? [];
    let length = 0;
    for (let k = 1; k < route.length; k++) length += Math.abs(route[k].x - route[k - 1].x);
    this.ghosts.push({ def: e, group, t: 0, length });
  }

  /** Ghost walks its route at 2.4 m/s, pausing 0.9 s at each touched switch, then loops. */
  private updateGhost(g: { def: EchoDef; group: THREE.Group; t: number; length: number }, dt: number, strength: number): void {
    const route = g.def.route ?? [];
    if (route.length < 2) return;
    g.group.visible = strength > 0.01;
    // replay restarts each time Echo Sight is opened, so the order is always seen from the start
    if (strength <= 0.01) {
      g.t = 0;
      return;
    }
    g.t += dt;
    const speed = 2.4;
    const pause = 0.9;
    // build timeline lazily: walk segments with pauses at touch points
    let t = g.t;
    const total = g.length / speed + route.filter((r) => r.touch).length * pause + 1.2;
    t %= total;
    let x = route[0].x;
    let touching = false;
    let facing = 1;
    for (let k = 0; k < route.length; k++) {
      if (route[k].touch) {
        if (t < pause) {
          x = route[k].x;
          touching = true;
          break;
        }
        t -= pause;
      }
      if (k === route.length - 1) {
        x = route[k].x;
        break;
      }
      const seg = Math.abs(route[k + 1].x - route[k].x) / speed;
      facing = Math.sign(route[k + 1].x - route[k].x) || facing;
      if (t < seg) {
        x = route[k].x + (route[k + 1].x - route[k].x) * (t / seg);
        break;
      }
      t -= seg;
    }
    g.group.position.x = x;
    g.group.position.y = g.def.y + Math.sin(g.t * 3) * 0.04;
    g.group.scale.x = facing;
    const arm = g.group.getObjectByName('arm');
    if (arm) arm.rotation.z = touching ? 1.3 : 0.25;
    const ring = g.group.getObjectByName('ring');
    if (ring) ring.scale.setScalar(touching ? 1 + (g.t % 0.9) * 1.6 : 0.001);
  }

  private buildPickup(c: CollectibleDef): void {
    const group = new THREE.Group();
    group.position.set(c.x, c.y, c.lane === undefined ? 0.2 : LANES[c.lane]);
    const mats: (THREE.Material & { opacity: number })[] = [];
    if (c.kind === 'memory') {
      const m = new THREE.MeshStandardMaterial({ color: 0xd9ccff, emissive: 0xa78bfa, emissiveIntensity: 2.4, roughness: 0.2, metalness: 0.1, transparent: true, flatShading: true });
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), m);
      shard.scale.set(1, 1.7, 1);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.015, 6, 32), new THREE.MeshBasicMaterial({ color: 0xd9ccff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      group.add(shard, halo);
      mats.push(m, halo.material as THREE.MeshBasicMaterial);
    } else if (c.kind === 'log') {
      // data log: a small Chronari record tablet with glowing cyan script
      const stone = new THREE.MeshStandardMaterial({ color: 0xcfc6b0, roughness: 0.7, transparent: true });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.6, 0.08), stone);
      const script = new THREE.MeshStandardMaterial({ color: 0x0b2a30, emissive: 0x5fe8ff, emissiveIntensity: 1.8, transparent: true });
      for (let k = 0; k < 4; k++) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3 - (k % 2) * 0.08, 0.035), script);
        line.position.set(-0.02 + (k % 2) * 0.03, 0.16 - k * 0.1, 0.045);
        group.add(line);
      }
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), this.M.gold);
      rim.position.y = 0.32;
      group.add(slab, rim);
      mats.push(stone, script);
    } else if (c.kind === 'shard') {
      // Time Shard: a rare cluster of temporal crystal
      const m = new THREE.MeshStandardMaterial({ color: 0xbff8ff, emissive: 0x22d3ee, emissiveIntensity: 2.8, roughness: 0.1, metalness: 0.2, transparent: true, flatShading: true });
      for (let k = 0; k < 3; k++) {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.13 + k * 0.03, 0), m);
        cr.scale.set(0.7, 2.1, 0.7);
        cr.position.set((k - 1) * 0.12, -0.04 + (k === 1 ? 0.08 : 0), 0);
        cr.rotation.z = (k - 1) * 0.35;
        group.add(cr);
      }
      mats.push(m);
    } else if (c.kind === 'ruby') {
      const m = new THREE.MeshStandardMaterial({ color: 0xff3b5c, emissive: 0xc0082c, emissiveIntensity: 1.5, roughness: 0.08, metalness: 0.15, transparent: true, flatShading: true });
      // a cut stone: flat table, wide girdle, pointed below
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.31, 0.16, 8), m);
      crown.position.y = 0.13;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.38, 8), m);
      point.position.y = -0.14;
      point.rotation.x = Math.PI;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 6, 36), new THREE.MeshBasicMaterial({ color: 0xffb0bd, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.rotation.x = 1.25;
      group.add(crown, point, halo);
      mats.push(m, halo.material as THREE.MeshBasicMaterial);
    } else {
      const m = new THREE.MeshStandardMaterial({ color: 0xd4a640, emissive: 0x7a5200, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.25, transparent: true });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 28), m);
      disc.rotation.x = Math.PI / 2;
      const tex = glyphTexture('sun');
      const em = new THREE.MeshStandardMaterial({ color: 0x3a2a08, emissive: 0xffd36b, emissiveIntensity: 1.6, map: tex, emissiveMap: tex, transparent: true, alphaTest: tex ? 0.2 : 0 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), em);
      face.position.z = 0.04;
      group.add(disc, face);
      mats.push(m, em);
    }
    this.root.add(group);
    this.pickups.push({ def: c, group, mats, taken: false, previously: false, anim: 0 });
  }

  private animatePickup(p: Pickup, dt: number, time: number, echo: number): void {
    const inEra = !p.def.presence || existsIn(p.def.presence, this.era);
    let vis = inEra ? (p.def.echoOnly ? echo : 1) : 0;
    if (p.previously) vis *= 0.18;
    if (p.taken) {
      p.anim = Math.min(1, p.anim + dt * 2.2);
      vis *= 1 - p.anim;
      p.group.scale.setScalar(1 + p.anim * 1.2);
    } else {
      p.group.scale.setScalar(1);
    }
    p.group.visible = vis > 0.01;
    for (const m of p.mats) m.opacity = vis;
    p.group.position.y = p.def.y + Math.sin(time * 2 + p.def.x) * 0.08 + (p.taken ? p.anim * 0.6 : 0);
    p.group.rotation.y = p.def.kind === 'log' ? Math.sin(time * 0.9 + p.def.x) * 0.5 : time * (p.def.kind === 'relic' ? 1.2 : p.def.kind === 'shard' || p.def.kind === 'ruby' ? 1.6 : 0.8);
  }

  private refreshStones(): void {
    for (const s of this.stones.values()) {
      if (s.flash > 0) continue;
      const puzzle = s.def.puzzle ? this.puzzles.get(s.def.puzzle) : undefined;
      const lit = puzzle?.isLit(s.def.id) ?? false;
      s.emblem.emissive.copy(lit ? LIT_COLOR : DORMANT_COLOR);
      s.emblem.emissiveIntensity = lit ? 2.2 : 0.35;
    }
  }

  /** Catch level-data mistakes early (a puzzle naming a missing stone or door, a misplaced recruitment). */
  private validate(): void {
    const ids = new Set((this.def.interactables ?? []).map((i) => i.id));
    for (const p of this.def.puzzles ?? []) {
      for (const s of p.order) if (!ids.has(s)) throw new Error(`Puzzle ${p.id}: unknown switch ${s}`);
      if (!this.doors.has(p.opens)) throw new Error(`Puzzle ${p.id}: unknown door ${p.opens}`);
    }
    for (const i of this.def.interactables ?? []) {
      if (i.kind === 'generator' && i.opens && !this.doors.has(i.opens)) throw new Error(`Generator ${i.id}: unknown door ${i.opens}`);
      if (i.kind === 'vineSeed' && !(i.grows && i.grows.length)) throw new Error(`Vine seed ${i.id}: nothing to grow`);
      if (i.kind === 'vineSeed' && i.opens && !this.doors.has(i.opens)) throw new Error(`Vine seed ${i.id}: unknown door ${i.opens}`);
      if (i.kind === 'recruit') {
        if (!i.character) throw new Error(`Recruit ${i.id}: no character`);
        const problem = recruitmentProblem(this.def.preview ? undefined : this.def.number, i.character, !!this.def.preview);
        if (problem) throw new Error(`Recruit ${i.id}: ${problem}`);
      }
    }
  }

  // ------------------------------------------------------------------ companion mechanisms
  private buildVine(i: InteractableDef): void {
    // seed pod: a glowing green bulb rooted at the edge
    const pod = new THREE.Group();
    pod.position.set(i.x, i.y, -0.7);
    // a living bud among its own leaves; only a breath of light shows that something sleeps in it
    const core = new THREE.MeshStandardMaterial({ color: 0x5d7a34, map: this.M.moss.map, normalMap: this.M.moss.normalMap, emissive: AERIN_COLOR, emissiveIntensity: 0.14, roughness: 0.6 });
    const bulb = new THREE.Mesh(budGeometry(), core);
    bulb.scale.set(0.8, 0.9, 0.8);
    bulb.castShadow = true;
    const rand = rng(Math.round(i.x * 7) + 3), nest = leafCrown(9, 0.4, 0.85, rand);
    if (nest) { nest.position.y = 0.16; nest.scale.y = 0.6; pod.add(nest); }
    pod.add(bulb);
    for (let k = 0; k < 4; k++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.6, 5), this.M.leaf);
      leaf.position.set(Math.cos(k * 1.57) * 0.22, 0.25, Math.sin(k * 1.57) * 0.22);
      leaf.rotation.set(Math.sin(k * 1.57) * 0.8, 0, -Math.cos(k * 1.57) * 0.8);
      pod.add(leaf);
    }
    this.root.add(pod);

    const outline = new THREE.LineBasicMaterial({ color: AERIN_COLOR, transparent: true, opacity: 0.4, depthWrite: false });
    const parts: Vine['parts'] = [];
    for (const box of i.grows ?? []) {
      const collider = this.physics.addStaticBox({ x: box.x, y: box.y, w: box.w, h: box.h, d: 4 });
      collider.setEnabled(false);
      // where the vines will grow: a faint green outline (the puzzle is readable before Aerin joins)
      const ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(box.w, box.h, S)), outline);
      ghost.position.set(box.x, box.y, 0);
      this.root.add(ghost);
      // the vine itself grows out from the side nearest the seed
      const fromLeft = Math.abs(i.x - (box.x - box.w / 2)) <= Math.abs(i.x - (box.x + box.w / 2));
      const pivot = new THREE.Group();
      pivot.position.set(fromLeft ? box.x - box.w / 2 : box.x + box.w / 2, box.y, 0);
      const content = this.buildVineMesh(box.w, box.h, i.x + box.x);
      content.position.x = fromLeft ? box.w / 2 : -box.w / 2;
      pivot.add(content);
      this.root.add(pivot);
      parts.push({ box, collider, pivot, solid: false });
    }
    const v: Vine = { def: i, parts, outline, pod, core, grown: false, anim: 0 };
    this.placeVine(v);
    this.vines.set(i.id, v);
  }

  private buildVineMesh(w: number, h: number, seed: number): THREE.Group {
    const g = new THREE.Group();
    const thick = Math.max(0.12, h * 0.42);
    const steps = Math.max(4, Math.round(w * 1.4));
    for (let k = 0; k < 11; k++) {
      // stems that wind over and under one another
      const way = Array.from({ length: steps + 1 }, (_, i) => new THREE.Vector3(-w / 2 + (w * i) / steps, Math.sin(seed + k * 1.9 + i * 1.3) * h * 0.14, (k - 5) * 0.52 + Math.sin(seed * 2 + k * 2.7 + i * 1.1) * 0.34));
      const strand = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way), steps * 5, thick * (0.55 + ((k * 7) % 5) * 0.12), 8), k % 3 === 2 ? this.M.moss : this.M.bark);
      strand.castShadow = true;
      g.add(strand);
    }
    const rand = rng(Math.round(Math.abs(seed) * 13) + 1);
    const leaves = leafCrown(Math.round(w * 7), 1, 0.75, rand, undefined, () => new THREE.Vector3((rand() - 0.5) * w, h * (0.05 + rand() * 0.2), (rand() < 0.5 ? -1 : 1) * (1.2 + rand() * 1.5)));
    if (leaves) { g.add(leaves); return g; }
    const n = Math.max(8, Math.round(w * 6));
    for (let k = 0; k < n; k++) {
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), k % 2 ? this.M.leaf : this.M.leafLight);
      const t = (k + 0.5) / n;
      leaf.position.set(-w / 2 + t * w, h * 0.35 + Math.sin(seed + k * 2.1) * 0.06, Math.cos(seed + k * 1.7) * 2.6);
      leaf.scale.set(1.3, 0.35, 0.8);
      leaf.rotation.y = seed + k;
      leaf.userData.noEcho = true;
      g.add(leaf);
    }
    return g;
  }

  private placeVine(v: Vine): void {
    const e = v.anim * v.anim * (3 - 2 * v.anim);
    for (const p of v.parts) {
      p.pivot.visible = v.anim > 0.001;
      p.pivot.scale.set(Math.max(0.001, e), 0.4 + 0.6 * e, 1);
    }
  }

  private buildGenerator(i: InteractableDef): void {
    const g = new THREE.Group();
    g.position.set(i.x, i.y, -1.0);
    const metal = new THREE.MeshStandardMaterial({ color: 0x5c5046, metalness: 0.7, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.8), metal);
    body.position.y = 0.65;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.9), this.M.gold);
    cap.position.y = 1.36;
    const gear = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 18), this.M.gold);
    gear.add(ring);
    for (let k = 0; k < 8; k++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.08), this.M.gold);
      tooth.position.set(Math.cos((k * Math.PI) / 4) * 0.38, Math.sin((k * Math.PI) / 4) * 0.38, 0);
      tooth.rotation.z = (k * Math.PI) / 4;
      gear.add(tooth);
    }
    gear.position.set(-0.15, 0.7, 0.42);
    const lamp = new THREE.MeshStandardMaterial({ color: 0x220a06, emissive: 0xff3b2f, emissiveIntensity: 1 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lamp);
    bulb.position.set(0.38, 1.05, 0.42);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x8a4a1c, metalness: 0.8, roughness: 0.3 }));
    coil.position.set(0.38, 0.55, 0.42);
    for (const m of [body, cap]) m.castShadow = m.receiveShadow = true;
    g.add(body, cap, gear, bulb, coil);
    this.root.add(g);
    this.generators.set(i.id, { def: i, gear, lamp, powered: false });
  }

  private buildRecruit(i: InteractableDef): void {
    const id = i.character ?? 'aerin';
    const model = new CharacterModel(id);
    model.root.position.set(i.x, i.y + 0.82, -0.9);
    model.setFacing(-1);
    const beacon = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.035, 6, 36),
      new THREE.MeshBasicMaterial({ color: CHARACTERS[id].color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beacon.rotation.x = Math.PI / 2;
    beacon.position.set(i.x, i.y + 0.04, -0.9);
    this.root.add(model.root, beacon);
    this.recruits.set(i.id, { def: i, model, beacon, joined: false, anim: 0 });
  }

  /** Level 1: a Chronari altar holding the Time Core in a slow cyan light. */
  private buildAltar(i: InteractableDef): void {
    const g = new THREE.Group();
    g.position.set(i.x, i.y, -1.0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 8), this.M.ruinPast);
    base.position.y = 0.25;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 8), this.M.ruinPast);
    column.position.y = 0.85;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.38, 0.18, 12), this.M.gold);
    bowl.position.y = 1.29;
    for (const m of [base, column, bowl]) m.castShadow = m.receiveShadow = true;
    g.add(base, column, bowl);
    this.root.add(g);

    const core = new THREE.Group();
    core.position.set(i.x, i.y + 1.55, -1.0);
    const gem = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.17, 1),
      new THREE.MeshStandardMaterial({ color: 0x9ff3ff, emissive: 0x22d3ee, emissiveIntensity: 3.2, roughness: 0.15, flatShading: true }),
    );
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 32), this.M.gold);
    band.rotation.x = Math.PI / 2;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.012, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0x5fe8ff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    core.add(gem, band, ring);
    const light = glowLight(0x22d3ee, 3.2, 6, 2);
    light.position.set(i.x, i.y + 1.6, -0.6);
    this.root.add(core, light);
    this.altars.set(i.id, { def: i, core, light, taken: false, anim: 0 });
  }
}
