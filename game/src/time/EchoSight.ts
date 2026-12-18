/**
 * Engine-independent Echo Sight state machine (spec §9.2).
 *
 * Echo Sight is a timed reveal: while active, hidden objects, ancient symbols,
 * memory fragments, invisible pathways and replays of previous events become
 * visible. It then recharges before it can be used again. Pressing the ability
 * again while active ends it early (the recharge then starts immediately).
 *
 * `strength` eases 0 → 1 → 0 so visuals can fade instead of popping.
 */
export type EchoPhase = 'locked' | 'ready' | 'active' | 'recharging';

export interface EchoResult {
  ok: boolean;
  reason?: string;
}

export class EchoSight {
  unlocked = false;
  active = false;
  /** Seconds of reveal left while active. */
  timeLeft = 0;
  /** Seconds of recharge left after a reveal ends. */
  cooldownLeft = 0;
  /** Eased visual strength 0..1 (follows `active`). */
  strength = 0;
  usesThisLevel = 0;
  /** Name used in messages (the same state machine also drives Kael's temporal field). */
  label = 'Echo Sight';

  constructor(
    public duration = 8,
    public cooldown = 2.5,
    public fadeIn = 0.35,
    public fadeOut = 0.5,
  ) {}

  get phase(): EchoPhase {
    if (!this.unlocked) return 'locked';
    if (this.active) return 'active';
    return this.cooldownLeft > 0 ? 'recharging' : 'ready';
  }

  /** Toggle from the ability button: activate when ready, end early when active. */
  toggle(): EchoResult {
    if (!this.unlocked) return { ok: false, reason: 'The Time Core has not awakened this sight yet.' };
    if (this.active) {
      this.end();
      return { ok: true };
    }
    if (this.cooldownLeft > 0) return { ok: false, reason: `${this.label} recharging…` };
    this.active = true;
    this.timeLeft = this.duration;
    this.usesThisLevel++;
    return { ok: true };
  }

  end(): void {
    if (!this.active) return;
    this.active = false;
    this.timeLeft = 0;
    this.cooldownLeft = this.cooldown;
  }

  update(dt: number): void {
    if (this.active) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) this.end();
    } else {
      this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
    }
    const target = this.active ? 1 : 0;
    if (target > this.strength) this.strength = Math.min(1, this.strength + dt / this.fadeIn);
    else if (target < this.strength) this.strength = Math.max(0, this.strength - dt / this.fadeOut);
  }

  /**
   * 0..1 for HUD rings: remaining reveal while active, recharge progress while
   * recharging, 1 when ready.
   */
  get meter(): number {
    if (this.active) return this.duration <= 0 ? 0 : this.timeLeft / this.duration;
    if (this.cooldownLeft > 0) return this.cooldown <= 0 ? 1 : 1 - this.cooldownLeft / this.cooldown;
    return 1;
  }

  /** Reset for a new level or respawn (keeps `unlocked`). */
  reset(): void {
    this.active = false;
    this.timeLeft = 0;
    this.cooldownLeft = 0;
    this.strength = 0;
  }
}
