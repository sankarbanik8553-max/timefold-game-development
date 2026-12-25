import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_TUNING } from '../config/physics';
import { ROAD } from '../config/road';

export type Rapier = typeof RAPIER;

let rapierReady: Promise<Rapier> | null = null;
export function loadRapier(): Promise<Rapier> {
  if (!rapierReady) rapierReady = RAPIER.init().then(() => RAPIER);
  return rapierReady;
}

export interface BoxSpec {
  x: number; y: number; z?: number;
  w: number; h: number; d?: number;
  rotZ?: number;
}

/**
 * Thin wrapper over a Rapier world. Everything solid reaches across the whole
 * road (config/road.ts), however deep it is drawn.
 */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  readonly controller: RAPIER.KinematicCharacterController;

  constructor(readonly R: Rapier) {
    this.world = new R.World({ x: 0, y: 0, z: 0 }); // gravity handled by player logic
    this.controller = this.world.createCharacterController(0.02);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setSlideEnabled(true);
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((60 * Math.PI) / 180);
    this.controller.enableAutostep(0.28, 0.2, false);
    this.controller.enableSnapToGround(0.25);
  }

  addStaticBox(b: BoxSpec): RAPIER.Collider {
    const body = this.world.createRigidBody(
      this.R.RigidBodyDesc.fixed()
        .setTranslation(b.x, b.y, b.z ?? 0)
        .setRotation(quatZ(b.rotZ ?? 0)),
    );
    return this.world.createCollider(this.R.ColliderDesc.cuboid(b.w / 2, b.h / 2, Math.max(b.d ?? 4, ROAD.solid) / 2), body);
  }

  /**
   * Moving platform: a fixed body that is teleported each step with
   * `body.setTranslation`. Rapier's character controller stalls on the top of a
   * kinematic body that is not moving (measured: a capsule walking at 6 m/s
   * stopped after 0.6 m), so walking along a parked or slow lift failed; a
   * fixed body behaves like any other ground.
   */
  addMovingBox(b: BoxSpec): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const body = this.world.createRigidBody(
      this.R.RigidBodyDesc.fixed().setTranslation(b.x, b.y, b.z ?? 0),
    );
    const collider = this.world.createCollider(this.R.ColliderDesc.cuboid(b.w / 2, b.h / 2, Math.max(b.d ?? 4, ROAD.solid) / 2), body);
    return { body, collider };
  }

  addSensorBox(b: BoxSpec): RAPIER.Collider {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.fixed().setTranslation(b.x, b.y, b.z ?? 0));
    return this.world.createCollider(
      this.R.ColliderDesc.cuboid(b.w / 2, b.h / 2, Math.max(b.d ?? 4, ROAD.solid) / 2).setSensor(true),
      body,
    );
  }

  createPlayerBody(x: number, y: number): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const body = this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, 0));
    const collider = this.world.createCollider(
      this.R.ColliderDesc.capsule(PLAYER_TUNING.capsuleHalfHeight, PLAYER_TUNING.capsuleRadius),
      body,
    );
    return { body, collider };
  }

  step(): void {
    this.world.step();
  }

  /** Is this point inside something that stands still? (The camera keeps out of it.) */
  solidAt(x: number, y: number, z: number): boolean {
    let hit = false;
    this.world.intersectionsWithPoint({ x, y, z }, () => { hit = true; return false; }, this.R.QueryFilterFlags.EXCLUDE_KINEMATIC | this.R.QueryFilterFlags.EXCLUDE_SENSORS);
    return hit;
  }

  dispose(): void {
    this.world.free();
  }
}

export function quatZ(angle: number) {
  return { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) };
}

/** Axis-aligned box on the gameplay plane (centre + size). */
export interface Rect { x: number; y: number; w: number; h: number }

export function rectsOverlap(a: Rect, b: Rect, margin = 0): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.w + b.w - margin * 2 &&
    Math.abs(a.y - b.y) * 2 < a.h + b.h - margin * 2
  );
}

/** Player capsule bounds as a rectangle at position (x, y). */
export function playerRect(x: number, y: number): Rect {
  return {
    x, y,
    w: PLAYER_TUNING.capsuleRadius * 2,
    h: (PLAYER_TUNING.capsuleHalfHeight + PLAYER_TUNING.capsuleRadius) * 2,
  };
}
