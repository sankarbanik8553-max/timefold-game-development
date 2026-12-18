/** Movement tuning — gameplay feel lives here so it can be tuned without code changes. */
export const PLAYER_TUNING = {
  runSpeed: 6.2,
  accelGround: 48,
  accelAir: 22,
  decelGround: 60,
  gravity: -30,
  fallGravityMultiplier: 1.55,
  maxFallSpeed: -22,
  jumpVelocity: 11.2,
  /** Releasing jump early cuts upward velocity — variable jump height. */
  jumpCutMultiplier: 0.45,
  coyoteTime: 0.12,
  jumpBuffer: 0.14,
  capsuleRadius: 0.32,
  capsuleHalfHeight: 0.48,
} as const;

/** Fixed simulation step (seconds). */
export const FIXED_DT = 1 / 60;
export const KILL_PLANE_Y = -14;
