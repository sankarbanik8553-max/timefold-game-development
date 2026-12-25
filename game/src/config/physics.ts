/** Movement tuning — gameplay feel lives here so it can be tuned without code changes. */
export const PLAYER_TUNING = {
  runSpeed: 6.2,
  accelGround: 48,
  /** In the air he can only bend his path a little… */
  accelAir: 20,
  /** …and without a push he only slows down bit by bit. */
  dragAir: 20,
  decelGround: 60,
  /** The same pull going up and coming down, so every jump is a true arc. */
  gravity: -34,
  maxFallSpeed: -22,
  jumpVelocity: 11.92,
  /** Letting go early while rising makes the pull this much stronger: a short hop, with no jerk. */
  shortHopPull: 2.4,
  coyoteTime: 0.12,
  jumpBuffer: 0.14,
  capsuleRadius: 0.32,
  capsuleHalfHeight: 0.48,
} as const;

/** Fixed simulation step (seconds). */
export const FIXED_DT = 1 / 60;
export const KILL_PLANE_Y = -14;
