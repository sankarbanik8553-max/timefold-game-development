import { PLAYER_TUNING } from '../config/physics';
import { AIR_GRACE } from './clipBlend';

/** Radians from hanging straight down, forwards. */
interface Leg { thigh: number; knee: number }
interface Arm { raise: number; bend: number; out: number }
interface Body { legs: [Leg, Leg]; arms: [Arm, Arm]; lean: number }
export interface LeapPose extends Body { weight: number; dip: number }

const leg = (thigh: number, knee: number): Leg => ({ thigh, knee });
const arm = (raise: number, bend: number, out: number): Arm => ({ raise, bend, out });

/** Off a run: one knee drives up while the other leg pushes away. */
const RUNNING: Record<'off' | 'top' | 'down', Body> = {
  off: { legs: [leg(1.15, 1.35), leg(-0.5, 0.12)], arms: [arm(-0.7, 0.7, 0.12), arm(1.35, 0.9, 0.12)], lean: 0.1 },
  top: { legs: [leg(0.95, 1.2), leg(0.05, 1.1)], arms: [arm(-0.15, 0.6, 0.32), arm(0.8, 0.8, 0.3)], lean: 0.16 },
  down: { legs: [leg(0.5, 0.35), leg(0.12, 0.45)], arms: [arm(0.35, 0.6, 0.5), arm(0.55, 0.6, 0.5)], lean: 0.12 },
};
/** From standing: both feet push, both arms swing up. */
const STANDING: Record<'off' | 'top' | 'down', Body> = {
  off: { legs: [leg(-0.06, 0.06), leg(-0.12, 0.08)], arms: [arm(0.75, 1.5, 0.3), arm(0.9, 1.5, 0.3)], lean: -0.04 },
  top: { legs: [leg(0.62, 1.05), leg(0.42, 0.95)], arms: [arm(0.35, 1.1, 0.42), arm(0.5, 1.1, 0.42)], lean: 0.12 },
  down: { legs: [leg(0.26, 0.36), leg(0.14, 0.34)], arms: [arm(0.2, 0.7, 0.55), arm(0.3, 0.7, 0.55)], lean: 0.08 },
};

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const smooth = (k: number): number => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
function between(a: Body, b: Body, k: number): Body {
  const l = (i: 0 | 1): Leg => leg(mix(a.legs[i].thigh, b.legs[i].thigh, k), mix(a.legs[i].knee, b.legs[i].knee, k));
  const r = (i: 0 | 1): Arm => arm(mix(a.arms[i].raise, b.arms[i].raise, k), mix(a.arms[i].bend, b.arms[i].bend, k), mix(a.arms[i].out, b.arms[i].out, k));
  return { legs: [l(0), l(1)], arms: [r(0), r(1)], lean: mix(a.lean, b.lean, k) };
}

/** Thigh and shin, in metres: how far the hips sink for a given bend of the knees. */
const LEG = 0.84;
/** Taking a landing: down quickly, up slowly. */
const SINK = 0.11, RISE = 0.3;

/**
 * A jump as a body does it: push off, tuck at the top, reach for the ground, and take the fall
 * with the knees. The pose comes from the real upward speed, so it always fits the arc.
 */
export class Leap {
  private air = 0;
  private weight = 0;
  private running = 0;
  private k = 1;
  private fall = 0;
  private land = Infinity;
  private hard = 0;
  private body: Body = STANDING.top;

  step(dt: number, grounded: boolean, vy: number, speed: number): void {
    if (!grounded) {
      if (this.air === 0) this.running = smooth((speed - 1.5) / 2.5);
      this.air += dt;
      this.fall = Math.max(this.fall, -vy);
      this.land = Infinity;
      const goal = Math.max(-1, Math.min(1, vy / PLAYER_TUNING.jumpVelocity));
      this.k = this.air <= dt ? goal : mix(this.k, goal, 1 - Math.exp(-22 * dt));
    } else {
      if (this.air > AIR_GRACE + 0.05) {
        this.land = 0;
        this.hard = smooth((this.fall - 3) / 15) * mix(1, 0.4, smooth((speed - 1) / 3));
      }
      this.air = this.fall = 0;
      this.land += dt;
      // stepping away: the legs are needed for walking
      if (speed > 1) this.hard *= Math.exp(-5 * dt);
    }
    const up = this.air > AIR_GRACE ? 1 : 0;
    this.weight += (up - this.weight) * (1 - Math.exp(-(up ? 20 : 13) * dt));
    if (this.weight < 0.002) this.weight = 0;
    if (up) {
      const set = (s: typeof RUNNING) => this.k > 0 ? between(s.top, s.off, smooth(this.k)) : between(s.top, s.down, smooth(-this.k * 1.3));
      this.body = between(set(STANDING), set(RUNNING), this.running);
    }
  }

  /** 0…1: how deep in the knees he is right now. */
  private get crouch(): number {
    if (this.land > SINK + RISE) return 0;
    return this.hard * (this.land < SINK ? smooth(this.land / SINK) : 1 - smooth((this.land - SINK) / RISE));
  }

  pose(): LeapPose {
    const c = this.crouch;
    if (c <= 0.01) return { ...this.body, weight: this.weight, dip: 0 };
    const dip = 0.25 * c, a = Math.acos(1 - dip / LEG);
    const low: Body = { legs: [leg(a, a * 2), leg(a, a * 2)], arms: [arm(0.35 * c, 0.7, 0.35), arm(0.35 * c, 0.7, 0.35)], lean: 0.45 * c };
    const w = Math.max(this.weight, Math.min(1, c * 3));
    return { ...between(low, this.body, this.weight / w * (1 - Math.min(1, c * 3))), weight: w, dip };
  }
}
