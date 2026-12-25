import * as THREE from 'three';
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
  solid: boolean;
  /** Why it is solid this step (for visuals). */
  held: 'none' | 'field' | 'past';
  warn: number;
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
      Object.assign(m, moverAt(m.def, m.phase));
      m.body.setTranslation({ x: m.x, y: m.y, z: 0 }, true);
    }
    for (const u of this.unstables) {
      u.solid = true;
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

    for (const u of this.unstables) {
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
    const foot = py - FOOT_OFFSET;
    for (const m of this.movers) {
      m.slowed = this.inField(m.x, m.y, m.def.w / 2);
      const speed = m.slowed ? FIELD_SLOW : 1;
      const phase = (m.phase + (dt / m.def.period) * speed) % 1;
      const k = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      const { x: nx, y: ny } = moverAt(m.def, phase, k);
      const top = m.y + m.def.h / 2;
      // riding: feet on the top and not jumping away (grounding flickers while the lift accelerates)
      const riding = vy <= 0.5 && Math.abs(foot - top) < 0.16 && Math.abs(px - m.x) < m.def.w / 2 + PLAYER_TUNING.capsuleRadius * 0.8;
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
    const stone = (this.M.ruinPast as THREE.MeshStandardMaterial).clone();
    stone.transparent = true;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(u.w, u.h, S), stone);
    slab.castShadow = slab.receiveShadow = true;
    const cracks = new THREE.MeshStandardMaterial({
      color: 0x1a1230, emissive: KAEL_COLOR, emissiveIntensity: 0.6, transparent: true, roughness: 0.4,
    });
    // jagged anomaly fissures across the front face
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(u.w * (0.25 + 0.15 * k), 0.05, 0.02), cracks);
      c.position.set((k - 1) * u.w * 0.22, (k % 2 ? 0.06 : -0.05), S / 2 + 0.01);
      c.rotation.z = (k - 1) * 0.5 + 0.2;
      group.add(c);
    }
    const ghost = new THREE.LineBasicMaterial({ color: KAEL_COLOR, transparent: true, opacity: 0.2, depthWrite: false });
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(u.w, u.h, S)), ghost);
    group.add(slab, outline);
    this.root.add(group);
    this.unstables.push({
      def: u, rect: { x: u.x, y: u.y, w: u.w, h: u.h }, collider, group, stone, cracks, ghost,
      solid: true, held: 'none', warn: 0,
    });
  }

  private buildMover(m: MoverDef): void {
    const { body } = this.physics.addMovingBox({ x: m.x, y: m.y, w: m.w, h: m.h, d: 4 });
    const group = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(m.w, m.h, S), this.M.ruinPast);
    slab.castShadow = slab.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(m.w + 0.12, 0.08, S + 0.1), this.M.gold);
    trim.position.y = m.h / 2 - 0.02;
    const rune = new THREE.MeshStandardMaterial({ color: 0x10202a, emissive: 0x5fe8ff, emissiveIntensity: 1, roughness: 0.3 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), rune);
    gem.position.set(0, -m.h / 2 - 0.12, 0.4);
    const band = new THREE.Mesh(new THREE.BoxGeometry(m.w * 0.7, 0.06, 0.02), rune);
    band.position.set(0, 0, S / 2 + 0.01);
    group.add(slab, trim, gem, band);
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
    this.movers.push({ def: m, body, group, rune, phase: 0, x: m.x, y: m.y, slowed: false });
    group.position.set(m.x, m.y, 0);
  }
}
