import * as THREE from 'three';
import { glowLight } from '../effects/glowLight';
import { bakeWorldUVs, wearsScan } from '../environments/realism';
import { scenery } from '../environments/scenery';
import { freeze } from '../core/warmUp';
import type { LevelDef, TriggerDef } from './LevelData';
import type { PhysicsWorld, Rect } from '../physics/PhysicsWorld';
import { playerRect, rectsOverlap } from '../physics/PhysicsWorld';
import { TemporalObject } from '../time/TemporalObject';
import { existsIn, type Era, type ShiftCheck } from '../time/TimeState';
import { buildBlock, buildDecor, buildPier } from '../environments/props';
import { Avalanche } from './Avalanche';
import { landAt, pierUnder, RAVINE } from '../environments/footing';
import { acrossOf, laneOf, ROAD, solidZ } from '../config/road';
import type { Materials } from '../environments/materials';
import { Mechanisms } from './Mechanisms';

export interface TriggerHits {
  checkpoint?: TriggerDef;
  goal?: TriggerDef;
  hint?: TriggerDef;
  objective?: TriggerDef;
  /** A hidden room entered for the first time this run. */
  secret?: TriggerDef;
  warp?: TriggerDef;
}

interface CheckpointVisual {
  trigger: TriggerDef;
  crystal: THREE.Mesh;
  active: boolean;
}

/**
 * Instantiates a LevelDef: colliders, meshes, temporal objects, checkpoints
 * and the goal. Owns everything it creates so a level can be unloaded cleanly.
 */
export class LevelRuntime {
  readonly root = new THREE.Group();
  readonly echoRoot = new THREE.Group();
  readonly temporal: TemporalObject[] = [];
  private checkpoints: CheckpointVisual[] = [];
  /** Every light costs time on every pixel, so all waystones share two: the ones nearest the player glow. */
  private glow: THREE.PointLight[] = [];
  private goalGroup = new THREE.Group();
  private goalRing: THREE.Mesh;
  private goalCore: THREE.Mesh;
  private shownHints = new Set<string>();
  private enteredSecrets = new Set<string>();
  private crystalOn: THREE.MeshStandardMaterial;
  private crystalOff: THREE.MeshStandardMaterial;
  /** Interactables, puzzles, doors, Echo Sight reveals and collectibles. */
  readonly mech: Mechanisms;
  /** Level 21: the snow that hangs over the road, until it does not. */
  avalanche: Avalanche | null = null;

  constructor(readonly def: LevelDef, scene: THREE.Scene, private physics: PhysicsWorld, M: Materials) {
    scene.add(this.root);
    scene.add(this.echoRoot);
    this.mech = new Mechanisms(def, physics, M);
    // doors, altars and platforms wear the photographed stone at its real size, like the ground they stand on
    const kit = scenery();
    if (kit) bakeWorldUVs(this.mech.root, 2, wearsScan(kit.surfaces));
    this.root.add(this.mech.root);

    // packed snow lies on rock; when it falls the rock stays
    for (const u of def.unstables ?? []) if (u.crumbles) {
      const foot = pierUnder({ ...u, style: 'snow' }, def.blocks) ?? RAVINE;
      const pier = buildPier(u.w, u.h / 2, u.y - foot, M, false);
      pier.position.set(u.x, u.y, 0);
      this.root.add(pier);
    }
    if (def.avalanche) {
      this.avalanche = new Avalanche(def.avalanche, M);
      this.root.add(this.avalanche.root);
    }
    def.blocks.forEach((b, i) => {
      const solid = b.solid !== false;
      const collider = solid ? physics.addStaticBox({ x: b.x, y: b.y, w: b.w, h: b.h, d: b.lanes ? acrossOf(b.lanes).solid : b.d ?? 4, z: b.lanes ? solidZ(b.lanes) : 0, narrow: !!b.lanes }) : null;
      const mesh = buildBlock(b, M, 1000 + i);
      const foot = pierUnder(b, def.blocks);
      if (foot !== null) mesh.add(buildPier(b.w, b.h / 2, b.y - foot, M, b.presence === 'past'));
      if (b.lanes) {
        const a = acrossOf(b.lanes);
        mesh.scale.z = a.drawn / ROAD.slab;
        mesh.position.z = a.z;
      }
      if (b.presence && b.presence !== 'both') {
        const to = new TemporalObject(
          b.presence,
          collider,
          solid ? { x: b.x, y: b.y, w: b.w, h: b.h, lanes: b.lanes } : null,
          mesh,
          M.echo,
        );
        this.temporal.push(to);
        this.root.add(to.group);
        this.echoRoot.add(to.echo);
      } else {
        this.root.add(mesh);
        freeze(mesh);
      }
    });

    def.decor.forEach((d, i) => {
      // rocks obey gravity: they lie on the ground behind the road
      const lies = d.kind === 'floatingRock' ? landAt(def, d.x, 1.2) : undefined;
      if (lies === null || lies === RAVINE) return;
      const g = buildDecor(lies === undefined ? d : { ...d, y: lies + 0.55 * (d.scale ?? 1) }, M, 2000 + i);
      if (d.presence && d.presence !== 'both') {
        // decor has no collider and no echo (echoes are reserved for gameplay-relevant objects)
        const to = new TemporalObject(d.presence, null, null, g, null);
        this.temporal.push(to);
        this.root.add(to.group);
      } else {
        this.root.add(g);
        freeze(g);
      }
    });

    // --- Checkpoints: Chronari waystones with a crystal that ignites when reached
    this.crystalOff = new THREE.MeshStandardMaterial({ color: 0x3a5560, flatShading: true, roughness: 0.4 });
    this.crystalOn = new THREE.MeshStandardMaterial({ color: 0x5fe8ff, emissive: 0x22d3ee, emissiveIntensity: 2, flatShading: true });
    for (const t of def.triggers.filter((t) => t.kind === 'checkpoint')) {
      const groundY = t.y - 1; // trigger centre is ~1m above ground
      // The stone stands a step behind the spawn point, not directly behind the player: at
      // the same x its crystal sat at head height and read as a white glint beside the head.
      const sx = t.x - 0.9;
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.1, 6), M.ruin);
      stone.position.set(sx, groundY + 0.55, -1.2);
      stone.castShadow = true;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.crystalOff);
      crystal.position.set(sx, groundY + 1.4, -1.2);
      this.root.add(stone, crystal);
      this.checkpoints.push({ trigger: t, crystal, active: false });
    }
    this.glow = this.checkpoints.slice(0, 2).map(() => glowLight(0x22d3ee, 0, 4, 2));
    if (this.glow.length) this.root.add(...this.glow);

    // --- Goal: Time Shrine — floating rings around a core of light
    const goal = def.triggers.find((t) => t.kind === 'goal');
    this.goalRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 6, 40), new THREE.MeshStandardMaterial({ color: 0xd4a640, metalness: 0.7, roughness: 0.3, emissive: 0x4a3000 }));
    this.goalCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), new THREE.MeshStandardMaterial({ color: 0x9ff3ff, emissive: 0x22d3ee, emissiveIntensity: 3, flatShading: true }));
    if (goal) {
      this.goalGroup.position.set(goal.x, goal.y, -0.6);
      const ring2 = this.goalRing.clone();
      ring2.scale.setScalar(0.7);
      ring2.rotation.y = Math.PI / 2;
      this.goalRing.add(ring2);
      const light = glowLight(0x22d3ee, 6, 10, 2);
      this.goalGroup.add(this.goalRing, this.goalCore, light);
      this.root.add(this.goalGroup);
    }
  }

  /** A level whose goal is a Time Spear shows the spear there, not the shrine's core. */
  hideGoalCore(): void {
    this.goalCore.visible = false;
    this.goalRing.visible = false;
  }

  setEra(era: Era, instant = false): void {
    this.avalanche?.setEra(era);
    for (const t of this.temporal) t.setEra(era, instant);
    this.mech.setEra(era, instant);
  }

  /**
   * Safety rule: never let a solid object materialise inside the player.
   * Returns a blocked result if any target-era solid overlaps the player.
   */
  checkShiftSafety(target: Era, px: number, py: number, pz = 0): ShiftCheck {
    const pr = playerRect(px, py);
    for (const t of this.temporal) {
      if (!t.bounds || !t.collider) continue;
      if (!existsIn(t.presence, target)) continue;
      if (t.bounds.lanes && !t.bounds.lanes.includes(laneOf(pz))) continue;
      if (rectsOverlap(pr, t.bounds, 0.02)) {
        return { ok: false, reason: 'Something solid would appear where you stand. Step aside first.' };
      }
    }
    return { ok: true };
  }

  /** The doorway that leads back, if he stands in one. */
  warpAt(px: number, py: number, era: Era, pz = 0): TriggerDef | undefined {
    const pr = playerRect(px, py);
    return this.def.triggers.find((t) => t.kind === 'warp' && (!t.era || t.era === era) && (!t.lanes || t.lanes.includes(laneOf(pz))) && rectsOverlap(pr, t));
  }

  /** Returns triggers newly entered this frame. */
  query(px: number, py: number, era: Era, pz = 0): TriggerHits {
    const pr = playerRect(px, py);
    const out: TriggerHits = { warp: this.warpAt(px, py, era, pz) };
    for (const t of this.def.triggers) {
      const r: Rect = t;
      if (!rectsOverlap(pr, r) || (t.lanes && !t.lanes.includes(laneOf(pz)))) continue;
      if (t.kind === 'checkpoint') {
        const cp = this.checkpoints.find((c) => c.trigger === t);
        if (cp && !cp.active) {
          cp.active = true;
          cp.crystal.material = this.crystalOn;
          out.checkpoint = t;
        }
      } else if (t.kind === 'goal') {
        out.goal = t;
      } else if (t.kind === 'objective') {
        out.objective = t;
      } else if (t.kind === 'secret' && !this.enteredSecrets.has(t.id)) {
        this.enteredSecrets.add(t.id);
        out.secret = t;
      } else if (t.kind === 'hint' && !this.shownHints.has(t.id) && (!t.era || t.era === era)) {
        this.shownHints.add(t.id);
        out.hint = t;
      }
    }
    return out;
  }

  /** Forget which hints were shown (new game). */
  resetHints(): void {
    this.shownHints.clear();
    this.enteredSecrets.clear();
  }

  /** Unlight every waystone (new run of the level). */
  resetCheckpoints(): void {
    for (const c of this.checkpoints) {
      c.active = false;
      c.crystal.material = this.crystalOff;
    }
  }

  /** The reached checkpoint waystone the player is standing at, if any (character switching, spec §8 rule 2). */
  activeCheckpointNear(px: number, py: number, range = 2.2): TriggerDef | null {
    for (const c of this.checkpoints) {
      if (!c.active) continue;
      if (Math.abs(px - c.trigger.x) <= range && Math.abs(py - c.trigger.y) <= 2.5) return c.trigger;
    }
    return null;
  }

  /** Light the waystones of checkpoints already reached (resume). */
  markCheckpointsReached(upTo: string): void {
    for (const c of this.checkpoints) {
      if (c.trigger.id === upTo) {
        c.active = true;
        c.crystal.material = this.crystalOn;
      }
    }
  }

  checkpointById(id: string): TriggerDef | undefined {
    return this.def.triggers.find((t) => t.id === id);
  }

  private placeGlow(x: number): void {
    if (!this.glow.length) return;
    const [a, b] = this.glow;
    let n1: CheckpointVisual | null = null, n2: CheckpointVisual | null = null;
    const far = (c: CheckpointVisual | null) => (c ? Math.abs(c.trigger.x - x) : Infinity);
    for (const c of this.checkpoints) {
      if (far(c) < far(n1)) { n2 = n1; n1 = c; } else if (far(c) < far(n2)) n2 = c;
    }
    for (const [light, c] of [[a, n1], [b, n2]] as const) {
      if (!light || !c) continue;
      light.position.copy(c.crystal.position);
      light.intensity = c.active ? 3 : 0;
    }
  }

  /** `x`: where the player is. */
  update(dt: number, time: number, x = 0): void {
    this.placeGlow(x);
    for (const t of this.temporal) t.update(dt);
    this.mech.update(dt, time);
    this.avalanche?.update(dt);
    this.goalRing.rotation.x = time * 0.6;
    this.goalRing.rotation.y = time * 0.9;
    this.goalCore.rotation.y = time * 1.5;
    this.goalCore.position.y = Math.sin(time * 2) * 0.12;
    for (const c of this.checkpoints) {
      c.crystal.rotation.y = time * (c.active ? 2 : 0.4);
      c.crystal.position.y += Math.sin(time * 2 + c.trigger.x) * 0.0015;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.root);
    scene.remove(this.echoRoot);
    this.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    void this.physics;
  }
}
