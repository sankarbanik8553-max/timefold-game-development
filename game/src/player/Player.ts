import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { CharacterModel } from '../characters/CharacterModel';
import type { CharacterId } from '../config/characters';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { InputManager } from '../input/InputState';
import { ROAD } from '../config/road';
import { createMoveState, resolveContacts, stepMovement, type MoveState } from './movement';

export interface PlayerEvents {
  onJump?: () => void;
  onLand?: (impact: number) => void;
}

/**
 * The controllable character. Movement is computed by the pure movement
 * module, then resolved against level geometry by Rapier's kinematic
 * character controller. He walks freely on the whole width of the road.
 */
/** |normal.y| below this (surface steeper than ~70°) counts as a wall. */
const WALL_NORMAL_MAX_Y = 0.35;
const NO_CARRY = { dx: 0, dy: 0 };

export class Player {
  model = new CharacterModel('aaron');
  readonly position = new THREE.Vector3();
  readonly move: MoveState = createMoveState();
  /** Along the road: 1 onward, -1 back. Fights use it. */
  facing = 1;
  /** The way his body looks, in radians from the road's direction. */
  heading = 0;
  private turned = 0;
  /** Hold the body towards this for a moment (a strike at an enemy beside him). */
  private aim: { heading: number; left: number } | null = null;
  private body: RAPIER.RigidBody;
  private collider: RAPIER.Collider;
  private renderPos = new THREE.Vector3();
  private prevPos = new THREE.Vector3();
  private airTime = 0;
  frozen = false;

  private armed = false;
  /** Enemies in the way: they stop the player's stride but never push. */
  bodies: readonly { x0: number; x1: number; y0: number; y1: number; z?: number }[] = [];

  private models = new Map<CharacterId, CharacterModel>();

  constructor(private physics: PhysicsWorld, private scene: THREE.Scene, spawn: { x: number; y: number }, private events: PlayerEvents = {}) {
    const { body, collider } = physics.createPlayerBody(spawn.x, spawn.y);
    this.body = body;
    this.collider = collider;
    this.position.set(spawn.x, spawn.y, 0);
    this.prevPos.copy(this.position);
    this.renderPos.copy(this.position);
    scene.add(this.model.root);
    this.models.set('aaron', this.model);
  }

  get character(): CharacterId {
    return this.model.id;
  }

  /** Aaron wears the Time Core only once he has found it (Level 1 altar). */
  setAaronCore(carried: boolean): void {
    this.models.get('aaron')?.setCoreVisible(carried);
  }

  /** Swap the visible character (models are built once and cached). Physics is shared. */
  setCharacter(id: CharacterId): void {
    if (id === this.model.id) return;
    let m = this.models.get(id);
    if (!m) {
      m = new CharacterModel(id);
      this.models.set(id, m);
    }
    m.setArmed(this.armed);
    this.scene.remove(this.model.root);
    m.root.position.copy(this.renderPos);
    m.setFacing(this.facing);
    this.model = m;
    this.scene.add(m.root);
  }

  /** Carry the weapon in hand (levels with fights). */
  setArmed(on: boolean): void {
    this.armed = on;
    this.model.setArmed(on);
  }

  teleport(x: number, y: number): void {
    this.body.setTranslation({ x, y, z: 0 }, true);
    this.body.setNextKinematicTranslation({ x, y, z: 0 });
    this.position.set(x, y, 0);
    this.prevPos.copy(this.position);
    Object.assign(this.move, createMoveState());
    this.heading = this.turned = 0;
    this.facing = 1;
    this.aim = null;
  }

  /**
   * Fixed-step simulation. `carry` is how far a moving platform under the
   * player travels this step; it is added to the move so they stay in contact.
   */
  fixedUpdate(dt: number, input: InputManager, carry: { dx: number; dy: number } = NO_CARRY, walk: { x: number; z: number } = { x: input.moveX, z: 0 }): void {
    this.prevPos.copy(this.position);
    const x = this.frozen ? 0 : walk.x, z = this.frozen ? 0 : walk.z;
    const jumped = stepMovement(this.move, {
      x, z,
      jumpPressed: !this.frozen && input.pressed('jump'),
      jumpHeld: !this.frozen && input.held('jump'),
    }, dt);
    if (jumped) {
      // what he stood on was moving: he takes its speed with him
      this.move.vx += carry.dx / dt;
      if (carry.dy > 0) this.move.vy += carry.dy / dt;
      this.events.onJump?.();
    }
    if (Math.abs(x) > 0.1) this.facing = Math.sign(x);
    if (Math.hypot(x, z) > 0.1) this.heading = Math.atan2(z, x);
    if (this.aim && (this.aim.left -= dt) <= 0) this.aim = null;

    const desired = { x: this.stopAtBodies(this.move.vx * dt), y: this.move.vy * dt, z: this.stopAcross(this.move.vz * dt) };
    const ctrl = this.physics.controller;
    ctrl.computeColliderMovement(this.collider, desired);
    const moved = ctrl.computedMovement();
    // Rapier can report "grounded" while rising past a ledge edge (the edge's
    // normal is within the climbable-slope angle). Ignore ground while moving
    // up, otherwise jumps against short obstacles are cancelled instantly.
    const grounded = ctrl.computedGrounded() && this.move.vy <= 0;
    const wasGrounded = this.move.grounded;
    const impactVy = this.move.vy;
    // ceiling hit: wanted to go up but barely moved up
    const hitCeiling = desired.y > 0.001 && moved.y < desired.y * 0.5;
    // wall hit: cancel horizontal velocity so we don't "stick" with stored speed.
    // Only a near-vertical surface facing the motion counts as a wall. Judging by
    // progress alone also matched rounded capsule-vs-corner contacts (where most
    // of a small first step turns into climbing), zeroing vx every step and
    // trapping Aaron on the edge of the broken bridge stub.
    if (Math.abs(desired.x) > 0.0005 && Math.abs(moved.x) < Math.abs(desired.x) * 0.3 && this.hitWall(desired.x)) this.move.vx = 0;
    resolveContacts(this.move, grounded, hitCeiling);

    const t = this.body.translation();
    const nx = t.x + moved.x + carry.dx;
    const ny = t.y + moved.y + carry.dy;
    const nz = Math.max(-ROAD.half, Math.min(ROAD.half, t.z + moved.z));
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    this.position.set(nx, ny, nz);

    if (!grounded) this.airTime += dt;
    if (grounded && !wasGrounded && this.airTime > 0.12) this.events.onLand?.(-impactVy);
    if (grounded) this.airTime = 0;
  }

  /** Shorten a step that would walk into an enemy. Walking away from one is always possible. */
  private stopAtBodies(dx: number): number {
    const { x, y } = this.position;
    for (const b of this.bodies) {
      if (dx === 0 || y - 0.8 > b.y1 - 0.12 || y + 0.8 < b.y0 || this.beside(b) > 0) continue;
      const ahead = (b.x0 + b.x1) / 2 - x;
      if (ahead * dx <= 0) continue;
      const room = Math.max(0, Math.abs(ahead) - (b.x1 - b.x0) * 0.4 - 0.32);
      if (Math.abs(dx) <= room) continue;
      dx = Math.sign(dx) * room;
      this.move.vx = 0;
    }
    return dx;
  }

  /** How far to the side an enemy's body is from touching his. */
  private beside(b: { x0: number; x1: number; z?: number }): number {
    return Math.abs((b.z ?? 0) - this.position.z) - (b.x1 - b.x0) * 0.4 - 0.3;
  }

  /** The same, for a step across the road. */
  private stopAcross(dz: number): number {
    const { x, y, z } = this.position;
    for (const b of this.bodies) {
      if (dz === 0 || y - 0.8 > b.y1 - 0.12 || y + 0.8 < b.y0 || Math.abs((b.x0 + b.x1) / 2 - x) > (b.x1 - b.x0) * 0.4 + 0.3) continue;
      if (((b.z ?? 0) - z) * dz <= 0) continue;
      const room = Math.max(0, this.beside(b));
      if (Math.abs(dz) <= room) continue;
      dz = Math.sign(dz) * room;
      this.move.vz = 0;
    }
    return dz;
  }

  /** Turn to a strike: `dx`, `dz` is where it goes. */
  strikeTowards(dx: number, dz: number): void {
    if (Math.abs(dx) > 0.05) this.facing = Math.sign(dx);
    this.heading = Math.atan2(dz, dx);
    this.aim = { heading: this.heading, left: 0.32 };
  }

  /** True if the last controller move hit a near-vertical surface facing direction `dx`. */
  private hitWall(dx: number): boolean {
    const ctrl = this.physics.controller;
    for (let i = 0; i < ctrl.numComputedCollisions(); i++) {
      const n = ctrl.computedCollision(i)?.normal1; // outward normal on the obstacle
      if (n && Math.abs(n.y) < WALL_NORMAL_MAX_Y && n.x * dx < 0) return true;
    }
    return false;
  }

  /** Interpolated render update (alpha = fraction between fixed steps). */
  render(dt: number, alpha: number): void {
    this.renderPos.lerpVectors(this.prevPos, this.position, alpha);
    this.model.root.position.copy(this.renderPos);
    const want = this.aim?.heading ?? this.heading, off = Math.atan2(Math.sin(want - this.turned), Math.cos(want - this.turned));
    this.turned += off * (1 - Math.exp(-14 * dt));
    this.model.freeYaw = -this.turned;
    this.model.animate(dt, { speed: Math.hypot(this.move.vx, this.move.vz), grounded: this.move.grounded, vy: this.move.vy });
  }

  get renderPosition(): THREE.Vector3 {
    return this.renderPos;
  }
}
