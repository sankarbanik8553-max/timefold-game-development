import { PLAYER_TUNING as T } from '../config/physics';

/**
 * Pure, engine-independent platformer movement. Physics collision is applied
 * afterwards by the character controller; keeping this pure makes it testable.
 */
export interface MoveState {
  vx: number;
  vy: number;
  /** Across the road. */
  vz: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  jumping: boolean;
  /** The button was let go while rising. */
  shortHop: boolean;
}

export interface MoveInput {
  x: number;
  z?: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
}

export function createMoveState(): MoveState {
  return { vx: 0, vy: 0, vz: 0, grounded: false, coyote: 0, jumpBuffer: 0, jumping: false, shortHop: false };
}

function approach(v: number, target: number, delta: number): number {
  return v < target ? Math.min(v + delta, target) : Math.max(v - delta, target);
}

/** Advance velocity for one step. Returns true when a jump started this step. */
export function stepMovement(s: MoveState, input: MoveInput, dt: number, tuning = T): boolean {
  const target = input.x * tuning.runSpeed;
  const push = (want: number) => (s.grounded
    ? Math.abs(want) > 0.01 ? tuning.accelGround : tuning.decelGround
    : Math.abs(want) > 0.01 ? tuning.accelAir : tuning.dragAir) * dt;
  s.vx = approach(s.vx, target, push(target));
  const across = (input.z ?? 0) * tuning.runSpeed;
  s.vz = approach(s.vz, across, push(across));

  s.coyote = s.grounded ? tuning.coyoteTime : Math.max(0, s.coyote - dt);
  s.jumpBuffer = input.jumpPressed ? tuning.jumpBuffer : Math.max(0, s.jumpBuffer - dt);

  let jumped = false;
  if (s.jumpBuffer > 0 && s.coyote > 0) {
    s.vy = tuning.jumpVelocity;
    s.jumpBuffer = 0;
    s.coyote = 0;
    s.grounded = false;
    s.jumping = true;
    jumped = true;
  }

  if (s.vy <= 0) s.jumping = false;
  if (s.jumping && !input.jumpHeld) s.shortHop = true;
  if (!s.jumping) s.shortHop = false;

  if (!s.grounded || jumped) {
    const g = s.shortHop ? tuning.gravity * tuning.shortHopPull : tuning.gravity;
    s.vy = Math.max(tuning.maxFallSpeed, s.vy + g * dt);
  } else {
    s.vy = -2; // small stick-to-ground force so slopes/steps stay grounded
  }
  return jumped;
}

/** Called after collision resolution. */
export function resolveContacts(s: MoveState, grounded: boolean, hitCeiling: boolean): void {
  s.grounded = grounded;
  if (grounded && s.vy < 0) s.vy = 0;
  if (hitCeiling && s.vy > 0) s.vy = 0;
}
