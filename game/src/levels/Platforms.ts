import * as THREE from 'three';
import { crackTexture, snowAgain, snowBed, snowBedMesh, snowy } from '../environments/snowland';
import { scenery } from '../environments/scenery';
import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import { playerRect, rectsOverlap, type Rect } from '../physics/PhysicsWorld';
import { PLAYER_TUNING } from '../config/physics';
import type { Materials } from '../environments/materials';
import type { Era } from '../time/TimeState';
import { drawnAt } from '../utils/drawn';
import type { MoverDef, UnstableDef } from './LevelData';
import { ROAD } from '../config/road';

const S = ROAD.slab;

/** Kael's identity colour (spec §7: purple, Chronari-inspired). */
export const KAEL_COLOR = 0xb07bff;
/** Speed multiplier for moving platforms inside Kael's temporal field. */
export const FIELD_SLOW = 0.25;
/** A boulder stuck in time waits this long before it goes back. */
const STILL_WAITS = 2.5;
/** Seconds of visible warning before an unstable stone phases out. */
const WARN_TIME = 0.45;
const FOOT_OFFSET = PLAYER_TUNING.capsuleHalfHeight + PLAYER_TUNING.capsuleRadius;

interface Unstable {
  def: UnstableDef;
  rect: Rect;
  collider: RAPIER.Collider;
  group: THREE.Group;
  stone: THREE.MeshStandardMaterial;
  cracks: THREE.MeshStandardMaterial;
  ghost: THREE.LineBasicMaterial;
  stoneMesh: THREE.Mesh;
  solid: boolean;
  /** Why it is solid this step (for visuals). */
  held: 'none' | 'field' | 'past';
  warn: number;
  /** Packed snow: seconds since the first step (null: untouched), and how far it is back again. */
  since: number | null;
}

interface Mover {
  def: MoverDef;
  body: RAPIER.RigidBody;
  group: THREE.Group;
  rune: THREE.MeshStandardMaterial;
  phase: number;
  x: number;
  y: number;
  slowed: boolean;
  /** still: seconds since anybody stood on it. */
  idle: number;
}

export interface TemporalFieldState {
  active: boolean;
  x: number;
  y: number;
  radius: number;
}

/** Where a moving platform is at a point of its cycle (0 to 1). */
export function moverAt(d: MoverDef, phase: number, k = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)): { x: number; y: number } {
  if (d.orbit === undefined) return { x: d.x + d.dx * k, y: d.y + d.dy * k };
  const a = Math.PI - phase * Math.PI * 2;
  return { x: d.x + Math.cos(a) * d.orbit, y: d.y + Math.sin(a) * d.orbit };
}

/**
 * Platforms touched by Kael's Temporal Control (spec §7):
 *  - unstable stones that phase in and out in the Present (a visible, fixed
 *    cycle — never random), held solid by the temporal field, and whole in the
 *    Past when `stableIn: 'past'` (Aaron's route);
 *  - moving platforms that carry whoever stands on them; the field slows them.
 * Same safety rule as Time Shift: nothing turns solid inside the player.
 */
export class Platforms {
  readonly root = new THREE.Group();
  private unstables: Unstable[] = [];
  private movers: Mover[] = [];
  private era: Era = 'present';
  private clock = 0;
  private at = { x: 0, y: 0 };
  private field: TemporalFieldState = { active: false, x: 0, y: 0, radius: 0 };

  constructor(unstables: UnstableDef[], movers: MoverDef[], private physics: PhysicsWorld, private M: Materials) {
    for (const u of unstables) this.buildUnstable(u);
    for (const m of movers) this.buildMover(m);
  }

  // ------------------------------------------------------------------ queries
  isSolid(id: string): boolean {
    return this.unstables.find((u) => u.def.id === id)?.solid ?? false;
  }
  moverPosition(id: string): { x: number; y: number } | null {
    const m = this.movers.find((v) => v.def.id === id);
    return m ? { x: m.x, y: m.y } : null;
  }
  /** What moves, for drawing it between two steps. */
  get moving(): readonly { x: number; y: number }[] {
    return this.movers;
  }
  moverGroup(id: string): THREE.Group | null {
    return this.movers.find((v) => v.def.id === id)?.group ?? null;
  }
  moverSlowed(id: string): boolean {
    return this.movers.find((v) => v.def.id === id)?.slowed ?? false;
  }
  /** Is an unstable stone in the solid part of its Present-day cycle? */
  naturallySolid(def: UnstableDef, clock = this.clock): boolean {
    const period = def.period ?? 2.6;
    const t = (((clock + (def.offset ?? 0)) % period) + period) % period;
    return t < (def.solidFor ?? 1.5);
  }

  // ------------------------------------------------------------------ control
  setEra(era: Era): void {
    this.era = era;
  }
  setField(f: TemporalFieldState): void {
    this.field = { ...f };
  }
  /** Restart cycles (new game / respawn keeps them running; this is for tests and level start). */
  reset(): void {
    this.clock = 0;
    for (const m of this.movers) {
      m.phase = m.def.start ?? 0;
      m.idle = 0;
      Object.assign(m, moverAt(m.def, m.phase));
      m.body.setTranslation({ x: m.x, y: m.y, z: 0 }, true);
    }
    for (const u of this.unstables) {
      u.solid = true;
      u.since = null;
      u.collider.setEnabled(true);
    }
  }

  private inField(x: number, y: number, halfW: number): boolean {
    const f = this.field;
    if (!f.active) return false;
    const dx = Math.max(0, Math.abs(x - f.x) - halfW);
    return Math.hypot(dx, y - f.y) <= f.radius;
  }

  /**
   * Advance one fixed step, before the player moves. Returns how far a player
   * standing on a moving platform is carried this step (added to their move so
   * player and platform stay in contact).
   */
  fixedStep(dt: number, px: number, py: number, vy: number): { dx: number; dy: number } {
    this.clock += dt;
    const pr = playerRect(px, py);
    const foot = py - FOOT_OFFSET;

    for (const u of this.unstables) {
      const snow = u.def.crumbles;
      if (snow) {
        const hold = snow.hold ?? 0.75, on = u.solid && vy <= 0.5 && Math.abs(foot - u.def.y - u.def.h / 2) < 0.16
          && Math.abs(px - u.def.x) < u.def.w / 2 + PLAYER_TUNING.capsuleRadius * 0.8;
        const field = this.inField(u.def.x, u.def.y, u.def.w / 2), past = this.era === 'past' && u.def.stableIn === 'past';
        u.held = past ? 'past' : field ? 'field' : 'none';
        if ((past || field) && u.solid) u.since = null;
        else if (u.since !== null) u.since += dt;
        else if (on) u.since = 0;
        u.warn = u.solid && u.since !== null ? Math.min(1, 0.25 + u.since / hold) : 0;
        if (u.solid && u.since !== null && u.since >= hold) {
          u.solid = false;
          u.collider.setEnabled(false);
        } else if (!u.solid && u.since! >= hold + (snow.mend ?? 2.2) && !rectsOverlap(pr, u.rect, 0.02)) {
          u.solid = true;
          u.since = null;
          u.collider.setEnabled(true);
        }
        continue;
      }
      const past = this.era === 'past' && u.def.stableIn === 'past';
      const field = this.inField(u.def.x, u.def.y, u.def.w / 2);
      const natural = this.era === 'present' && this.naturallySolid(u.def);
      // in the Past an anomaly stone that was not whole simply isn't there
      const want = past || field || natural;
      u.held = past ? 'past' : field ? 'field' : 'none';
      // warning flicker during the last moments of a natural solid phase
      u.warn = 0;
      if (natural && !past && !field) {
        const period = u.def.period ?? 2.6;
        const t = (((this.clock + (u.def.offset ?? 0)) % period) + period) % period;
        const left = (u.def.solidFor ?? 1.5) - t;
        if (left < WARN_TIME) u.warn = 1 - left / WARN_TIME;
      }
      if (want && !u.solid) {
        if (rectsOverlap(pr, u.rect, 0.02)) continue; // never materialise inside the player
        u.solid = true;
        u.collider.setEnabled(true);
      } else if (!want && u.solid) {
        u.solid = false;
        u.collider.setEnabled(false);
      }
    }

    let carry = { dx: 0, dy: 0 };
    for (const m of this.movers) {
      m.slowed = this.inField(m.x, m.y, m.def.w / 2);
      const speed = m.slowed ? FIELD_SLOW : 1;
      const top = m.y + m.def.h / 2;
      // riding: feet on the top and not jumping away (grounding flickers while the lift accelerates)
      const riding = vy <= 0.5 && Math.abs(foot - top) < 0.16 && Math.abs(px - m.x) < m.def.w / 2 + PLAYER_TUNING.capsuleRadius * 0.8;
      let phase = (m.phase + (dt / m.def.period) * speed) % 1;
      if (m.def.still) {
        m.idle = riding ? 0 : m.idle + dt;
        phase = riding ? Math.min(0.5, m.phase + (dt / m.def.period) * speed) : m.idle > STILL_WAITS ? Math.max(0, m.phase - (dt / m.def.period) * 2) : m.phase;
      }
      const k = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      const { x: nx, y: ny } = moverAt(m.def, phase, k);
      // safety: a platform never moves into a player it isn't carrying — it waits
      if (!riding && rectsOverlap(pr, { x: nx, y: ny, w: m.def.w, h: m.def.h }, 0.02)) continue;
      m.phase = phase;
      if (riding) carry = { dx: nx - m.x, dy: ny - m.y };
      m.x = nx;
      m.y = ny;
      m.body.setTranslation({ x: nx, y: ny, z: 0 }, true);
    }
    return carry;
  }

  /** Render-rate visuals. */
  update(dt: number, time: number): void {
    for (const u of this.unstables) {
      const snow = u.def.crumbles;
      if (snow) {
        // it shivers, drops away, and gathers again from below
        const gone = u.solid ? 0 : u.since! - (snow.hold ?? 0.75), left = u.solid ? 0 : (snow.mend ?? 2.2) - gone;
        const back = u.solid ? 1 : Math.max(0, 1 - Math.max(0, left) / 0.6);
        const falling = !u.solid && back === 0;
        u.stone.opacity = u.solid ? 1 : falling ? Math.max(0, 1 - gone * 1.6) : back * 0.6;
        u.stone.transparent = !u.solid;
        u.stone.depthWrite = u.solid;
        u.cracks.opacity = u.warn;
        u.cracks.emissiveIntensity = 0.5;
        u.ghost.opacity = u.solid ? 0 : 0.35;
        u.stoneMesh.position.set(u.warn ? Math.sin(time * 55) * 0.025 * u.warn : 0, falling ? -5 * gone * gone : (back - 1) * 0.5, 0);
        u.stoneMesh.visible = u.stone.opacity > 0.01;
        continue;
      }
      const solidVis = u.solid ? 1 : 0;
      const flick = u.warn > 0 ? (Math.sin(time * 40) > 0 ? 0.35 : 1) : 1;
      u.stone.opacity = Math.max(0.08, solidVis * flick * (u.held === 'none' ? 0.95 : 1));
      u.stone.transparent = u.stone.opacity < 0.99;
      u.stone.depthWrite = u.stone.opacity > 0.5;
      const glow = u.held === 'field' ? 2.4 : u.held === 'past' ? 0.15 : 0.6 + u.warn * 2.5;
      u.cracks.emissiveIntensity = u.solid ? glow : 0.2;
      u.cracks.opacity = u.solid ? 1 : 0.25;
      u.cracks.emissive.setHex(u.held === 'past' ? 0xd4a640 : KAEL_COLOR);
      // dashed outline marks where the stone will return
      u.ghost.opacity = u.solid ? (u.held === 'field' ? 0.9 : 0.15) : 0.55 + Math.sin(time * 6) * 0.15;
      u.group.position.y = u.def.y + (u.solid ? 0 : Math.sin(time * 3 + u.def.x) * 0.03);
    }
    for (const m of this.movers) {
      const at = drawnAt(m, this.at);
      m.group.position.set(at.x, at.y, 0);
      m.rune.emissiveIntensity = m.slowed ? 2.6 : 0.9 + Math.sin(time * 5) * 0.3;
      m.rune.emissive.setHex(m.slowed ? KAEL_COLOR : 0x5fe8ff);
    }
    void dt;
  }

  dispose(): void {
    this.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }

  // ------------------------------------------------------------------ builders
  private buildUnstable(u: UnstableDef): void {
    const collider = this.physics.addStaticBox({ x: u.x, y: u.y, w: u.w, h: u.h, d: 4 });
    const group = new THREE.Group();
    group.position.set(u.x, u.y, 0);
    const stone = ((u.crumbles ? this.M.grass : this.M.ruinPast) as THREE.MeshStandardMaterial).clone();
    stone.transparent = !u.crumbles;
    snowAgain(stone);
    const soft = Boolean(u.crumbles) && snowy(this.M);
    const slab = new THREE.Mesh(soft ? snowBed(u.w, S, u.h, u.x, 0, 0.6).translate(0, u.h / 2, 0) : new THREE.BoxGeometry(u.w, u.h, S), stone);
    slab.castShadow = slab.receiveShadow = true;
    const cracks = new THREE.MeshStandardMaterial({
      color: u.crumbles ? 0x24485e : 0x1a1230, emissive: u.crumbles ? 0x2f86b8 : KAEL_COLOR, emissiveIntensity: 0.6, transparent: true, roughness: 0.4,
    });
    const split = soft ? crackTexture() : null;
    if (split) {
      // the ice under the snow splits: seen from above and on the edge
      Object.assign(cracks, { color: new THREE.Color(0x1d4563), alphaMap: split, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      cracks.emissive.setHex(0x0c3552);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(u.w * 0.98, S * 0.98).rotateX(-Math.PI / 2), cracks);
      top.position.y = u.h / 2 + 0.05;
      const front = new THREE.Mesh(new THREE.PlaneGeometry(u.w * 0.95, u.h * 1.1), cracks);
      front.position.set(0, -0.12, S / 2 + 0.16);
      group.add(top, front);
    }
    // jagged anomaly fissures across the front face
    for (let k = 0; k < (split ? 0 : 3); k++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(u.w * (0.25 + 0.15 * k), 0.05, 0.02), cracks);
      c.position.set((k - 1) * u.w * 0.22, (k % 2 ? 0.06 : -0.05), S / 2 + 0.01);
      c.rotation.z = (k - 1) * 0.5 + 0.2;
      group.add(c);
      if (u.crumbles) {
        // and across the top, where the player sees them open
        const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, S * (0.4 + 0.15 * k)), cracks);
        t.position.set((k - 1) * u.w * 0.27, u.h / 2 + 0.01, (k - 1) * 0.8);
        t.rotation.y = 0.5 - k * 0.45;
        group.add(t);
      }
    }
    const ghost = new THREE.LineBasicMaterial({ color: u.crumbles ? 0xd8ecf8 : KAEL_COLOR, transparent: true, opacity: 0.2, depthWrite: false });
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(u.w, u.h, S)), ghost);
    if (soft) ghost.opacity = 0;
    group.add(slab, outline);
    this.root.add(group);
    this.unstables.push({
      def: u, rect: { x: u.x, y: u.y, w: u.w, h: u.h }, collider, group, stone, cracks, ghost, stoneMesh: slab,
      solid: true, held: 'none', warn: 0, since: null,
    });
  }

  private buildMover(m: MoverDef): void {
    const { body } = this.physics.addMovingBox({ x: m.x, y: m.y, w: m.w, h: m.h, d: 4 });
    const group = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(m.w, m.h, S), m.still ? this.M.grass : this.M.ruinPast);
    slab.castShadow = slab.receiveShadow = true;
    if (m.still && snowy(this.M)) {
      slab.visible = false;
      group.add(snowBedMesh(m.w + 0.1, S, m.h * 0.9, this.M, m.h / 2, 0, m.x, 0.7));
      const own = scenery()?.model('boulder0');
      if (own) for (const [x, y, z, s, turn] of [[-0.45, -2.05, 0.5, 1.1, 0.4], [0.55, -1.95, -0.9, 1.05, 2.2], [-0.8, -3, 1.2, 0.24, 1], [0.6, -3.3, 0, 0.32, 3], [1.2, -2.8, 1.4, 0.16, 5]] as const) {
        const rock = new THREE.Mesh(own.geo, own.mat);
        rock.position.set(x, y, z);
        rock.scale.set(s * (m.w / 3.2), s, s * 1.15);
        rock.rotation.set(s < 0.5 ? turn : 0, turn, 0);
        rock.castShadow = true;
        rock.userData.keepUV = true;
        group.add(rock);
      }
    }
    if (m.still && !scenery()?.model('boulder0')) {
      // a boulder with snow on it; the stones that fell with it hang below
      const boulder = new THREE.DodecahedronGeometry(1, 1), at = boulder.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < at.count; i++) {
        const f = 1 + 0.13 * Math.sin(at.getX(i) * 5 + at.getY(i) * 7) + 0.1 * Math.sin(at.getZ(i) * 9);
        at.setXYZ(i, at.getX(i) * f, at.getY(i) * f, at.getZ(i) * f);
      }
      boulder.computeVertexNormals();
      for (const [x, y, z, s] of [[0, -0.75, 0, 1], [-0.9, -2, 0.8, 0.2], [0.5, -2.3, -0.5, 0.28], [1.2, -1.9, 1.2, 0.14]] as const) {
        const rock = new THREE.Mesh(boulder, this.M.rock);
        rock.position.set(x, y, z);
        rock.scale.set((s === 1 ? m.w * 0.46 : s), s === 1 ? 0.85 : s, s === 1 ? S * 0.44 : s);
        rock.castShadow = true;
        group.add(rock);
      }
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.12, 0.08, S + 0.1), this.M.gold);
    trim.position.y = m.h / 2 - 0.02;
    const rune = new THREE.MeshStandardMaterial({ color: 0x10202a, emissive: 0x5fe8ff, emissiveIntensity: 1, roughness: 0.3 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), rune);
    gem.position.set(0, -m.h / 2 - 0.12, 0.4);
    const band = new THREE.Mesh(new THREE.BoxGeometry(m.w * 0.7, 0.06, 0.02), rune);
    band.position.set(0, 0, S / 2 + 0.01);
    if (m.still) group.add(slab); else group.add(slab, trim, gem, band);
    this.root.add(group);
    // a faint rail shows the platform's whole path (readable timing, no guessing)
    const len = Math.hypot(m.dx, m.dy);
    if (len > 0) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, len, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x5fe8ff, transparent: true, opacity: 0.25, depthWrite: false }),
      );
      rail.position.set(m.x + m.dx / 2, m.y + m.dy / 2, -S / 2 - 0.15);
      rail.rotation.z = Math.atan2(m.dy, m.dx) - Math.PI / 2;
      this.root.add(rail);
    }
    this.movers.push({ def: m, body, group, rune, phase: 0, x: m.x, y: m.y, slowed: false, idle: 0 });
    group.position.set(m.x, m.y, 0);
  }
}
