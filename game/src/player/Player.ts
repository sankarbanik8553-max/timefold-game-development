import { radialTexture } from '../environments/materials';
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { CharacterModel } from '../characters/CharacterModel';
import type { CharacterId } from '../config/characters';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { InputManager } from '../input/InputState';
import { createMoveState, resolveContacts, stepMovement, type MoveState } from './movement';
import { LANES, ROAD, laneOf } from '../config/road';

export interface PlayerEvents {
  onJump?: () => void;
  /** He steps to another path. */
  onLane?: () => void;
  onLand?: (impact: number) => void;
}

/**
 * The controllable character. Movement is computed by the pure movement
 * module, then resolved against level geometry by Rapier's kinematic
 * character controller. He walks along one of three paths.
 */
/** |normal.y| below this (surface steeper than ~70°) counts as a wall. */
const WALL_NORMAL_MAX_Y = 0.35;
const NO_CARRY = { dx: 0, dy: 0 };

export class Player {
  model = new CharacterModel('aaron');
  readonly position = new THREE.Vector3();
  readonly move: MoveState = createMoveState();
  facing = 1;
  /** Which of the three paths: 0 back, 1 middle, 2 front. */
  lane: number = 1;
  /** The stick must come back to the middle before the next step to a path. */
  private laneReady = true;
  private laneWait = 0;
  private vz = 0;
  /** Steps in a row in which he could not get to that path. */
  private held = 0;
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
    if (typeof document !== 'undefined') {
      // the soft dark where his feet meet the ground, whatever the light
      this.footing = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radialTexture(), color: 0x0b0a08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      this.footing.name = 'footing';
      scene.add(this.footing);
    }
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
    this.lane = 1;
    this.vz = 0;
  }

  /**
   * Fixed-step simulation. `carry` is how far a moving platform under the
   * player travels this step; it is added to the move so they stay in contact.
   */
  fixedUpdate(dt: number, input: InputManager, carry: { dx: number; dy: number } = NO_CARRY): void {
    this.prevPos.copy(this.position);
    const x = this.frozen ? 0 : input.moveX;
    const jumped = stepMovement(this.move, {
      x,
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

    this.stepLane(dt, this.frozen ? 0 : input.moveY, Math.abs(x));
    const desired = { x: this.stopAtBodies(this.move.vx * dt), y: this.move.vy * dt, z: this.vz * dt };
    const ctrl = this.physics.controller;
    ctrl.computeColliderMovement(this.collider, desired);
    const moved = ctrl.computedMovement();
    // his boots grip: standing still he does not creep off a corner
    if (this.move.grounded && Math.abs(desired.x) < 1e-5) moved.x = 0;
    if (Math.abs(desired.z) < 1e-5) moved.z = 0;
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
    const nz = t.z + moved.z;
    // something solid stands on that path: back to the one he came from
    this.held = Math.abs(desired.z) > 0.01 && Math.abs(moved.z) < Math.abs(desired.z) * 0.3 ? this.held + 1 : 0;
    if (this.held > 5) { this.lane = laneOf(nz) === this.lane ? 1 : laneOf(nz); this.held = 0; }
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
      if (dx === 0 || y - 0.8 > b.y1 - 0.12 || y + 0.8 < b.y0 || Math.abs((b.z ?? 0) - this.position.z) > ROAD.same) continue;
      const ahead = (b.x0 + b.x1) / 2 - x;
      if (ahead * dx <= 0) continue;
      const room = Math.max(0, Math.abs(ahead) - (b.x1 - b.x0) * 0.4 - 0.32);
      if (Math.abs(dx) <= room) continue;
      dx = Math.sign(dx) * room;
      this.move.vx = 0;
    }
    return dx;
  }

  /** Up on the stick is the path behind, down the one in front. Only feet on the ground can step there. */
  private stepLane(dt: number, up: number, along: number): void {
    const push = Math.abs(up);
    this.laneWait = Math.max(0, this.laneWait - dt);
    if (push < 0.35) { this.laneReady = true; this.laneWait = 0; }
    // held on, he goes on to the next path after a moment
    if (push >= 0.6 && push > along * 0.9 && (this.laneReady || this.laneWait === 0) && this.move.coyote > 0) {
      const to = Math.max(0, Math.min(2, this.lane - Math.sign(up)));
      if (to !== this.lane && !this.taken(to)) { this.lane = to; this.events.onLane?.(); }
      this.laneReady = false;
      this.laneWait = 0.45;
    }
    const d = LANES[this.lane] - this.position.z;
    // a quick sidestep that slows down as he arrives
    this.vz = Math.abs(d) < 0.004 ? d / dt : Math.sign(d) * Math.min(9, 1.2 + Math.abs(d) * 13, Math.abs(d) / dt);
  }

  /** Does an enemy stand on that path right beside him? */
  private taken(lane: number): boolean {
    const { x, y } = this.position;
    return this.bodies.some((b) => Math.abs((b.z ?? 0) - LANES[lane]) < ROAD.same && b.x0 < x + 0.25 && b.x1 > x - 0.25 && y - 0.8 < b.y1 - 0.12 && y + 0.8 > b.y0);
  }

  /** Turn to where a strike goes. */
  face(dx: number): void {
    if (Math.abs(dx) > 0.05) this.facing = Math.sign(dx);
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
  private footing: THREE.Mesh | null = null;
  private floorY = 0;

  render(dt: number, alpha: number): void {
    this.renderPos.lerpVectors(this.prevPos, this.position, alpha);
    this.model.root.position.copy(this.renderPos);
    this.model.setFacing(this.facing);
    if (this.footing) {
      const feet = this.renderPos.y;
      if (this.move.grounded || feet < this.floorY) this.floorY = feet;
      const up = Math.min(1, (feet - this.floorY) / 2.2);
      this.footing.position.set(this.renderPos.x, this.floorY + 0.035, this.renderPos.z);
      this.footing.scale.set(1.25 + up * 0.5, 1, 0.8 + up * 0.35);
      (this.footing.material as THREE.MeshBasicMaterial).opacity = this.move.grounded ? 0.62 : 0.45 * (1 - up);
    }
    this.model.across = this.move.grounded ? this.vz : 0;
    this.model.animate(dt, { speed: Math.hypot(this.move.vx, this.move.grounded ? this.vz : 0), grounded: this.move.grounded, vy: this.move.vy });
  }

  get renderPosition(): THREE.Vector3 {
    return this.renderPos;
  }
}
