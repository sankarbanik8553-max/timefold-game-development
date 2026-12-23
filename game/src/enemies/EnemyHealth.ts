/** Enemy hit points. A short guard after each hit stops one swing from counting twice. */
export class EnemyHealth {
  hp: number;
  private guard = 0;
  static readonly HIT_GUARD = 0.12;

  constructor(readonly max: number) {
    this.hp = max;
  }

  get defeated(): boolean {
    return this.hp <= 0;
  }

  get fraction(): number {
    return Math.max(0, this.hp / this.max);
  }

  /** Apply damage; returns the damage actually dealt (0 while guarded or already defeated). */
  damage(amount: number): number {
    if (this.defeated || this.guard > 0 || amount <= 0) return 0;
    const dealt = Math.min(this.hp, amount);
    this.hp -= dealt;
    this.guard = EnemyHealth.HIT_GUARD;
    return dealt;
  }

  tick(dt: number): void {
    this.guard = Math.max(0, this.guard - dt);
  }

  reset(): void {
    this.hp = this.max;
    this.guard = 0;
  }
}
