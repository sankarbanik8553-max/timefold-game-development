import type { Box2 } from '../enemies/EnemyAI';

/** Player body on the gameplay plane (capsule centre `y`, matches PLAYER_TUNING). */
export function playerBox(x: number, y: number): Box2 {
  return { x0: x - 0.32, x1: x + 0.32, y0: y - 0.8, y1: y + 0.8 };
}

/**
 * The player's vitality (shared by the active character: switching does not heal or
 * hurt). Only shown in levels that have encounters. At zero the Time Core pulls the
 * player back to the last waystone with full vitality — there is no game over.
 */
export class PlayerVitality {
  hp: number;
  /** Seconds of mercy after a hit: no further damage, the body flickers. */
  invulnerable = 0;
  static readonly MERCY = 1.1;

  constructor(readonly max = 5) {
    this.hp = max;
  }

  get alive(): boolean {
    return this.hp > 0;
  }

  /** Returns the damage taken (0 while invulnerable or already down). */
  hurt(amount: number): number {
    if (!this.alive || this.invulnerable > 0 || amount <= 0) return 0;
    const dealt = Math.min(this.hp, amount);
    this.hp -= dealt;
    this.invulnerable = PlayerVitality.MERCY;
    return dealt;
  }

  heal(amount = this.max): void {
    this.hp = Math.min(this.max, this.hp + amount);
  }

  tick(dt: number): void {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
  }

  reset(): void {
    this.hp = this.max;
    this.invulnerable = 0;
  }
}
