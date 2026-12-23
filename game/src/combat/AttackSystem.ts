import type { Box2 } from '../enemies/EnemyAI';
import type { BasicAttack } from './WeaponManager';

export type SwingPhase = 'ready' | 'windup' | 'active' | 'recover';

/**
 * The player's basic attack: wind-up → live hit box → recovery. Each swing hits a
 * given enemy at most once (`hitThisSwing`).
 */
export class AttackSystem {
  phase: SwingPhase = 'ready';
  private t = 0;
  private atk: BasicAttack | null = null;
  /** Facing locked at the start of the swing. */
  facing: 1 | -1 = 1;
  readonly hitThisSwing = new Set<number>();
  swings = 0;

  /** Start a swing; false if one is already running. */
  start(atk: BasicAttack, facing: number): boolean {
    if (this.phase !== 'ready') return false;
    this.atk = atk;
    this.facing = facing < 0 ? -1 : 1;
    this.phase = 'windup';
    this.t = 0;
    this.hitThisSwing.clear();
    this.swings++;
    return true;
  }

  update(dt: number): void {
    if (this.phase === 'ready' || !this.atk) return;
    this.t += dt;
    const a = this.atk;
    if (this.phase === 'windup' && this.t >= a.windup) {
      this.phase = 'active';
      this.t = 0;
    } else if (this.phase === 'active' && this.t >= a.active) {
      this.phase = 'recover';
      this.t = 0;
    } else if (this.phase === 'recover' && this.t >= a.recover) {
      this.phase = 'ready';
      this.t = 0;
    }
  }

  /** Live hit box in front of the character (null outside the active window). */
  hitbox(x: number, y: number): Box2 | null {
    if (this.phase !== 'active' || !this.atk) return null;
    const a = this.atk;
    const back = x - this.facing * 0.25;
    const front = x + this.facing * a.range;
    return { x0: Math.min(back, front), x1: Math.max(back, front), y0: y - a.height / 2, y1: y + a.height / 2 };
  }

  get damage(): number {
    return this.atk?.damage ?? 0;
  }

  /** 1 = ready, 0 = just swung (for the HUD / touch button). */
  get readiness(): number {
    if (this.phase === 'ready' || !this.atk) return 1;
    const a = this.atk;
    const total = a.windup + a.active + a.recover;
    const done = this.phase === 'windup' ? this.t : this.phase === 'active' ? a.windup + this.t : a.windup + a.active + this.t;
    return Math.min(1, done / total);
  }

  reset(): void {
    this.phase = 'ready';
    this.t = 0;
    this.hitThisSwing.clear();
  }
}
