/**
 * Engine-independent Time Shift state machine (spec §9.1).
 * The 3D world reacts to it through TemporalObject registrations.
 */
export type Era = 'present' | 'past';

export interface ShiftCheck {
  ok: boolean;
  reason?: string;
}

export class TimeState {
  era: Era = 'present';
  /** 0 → 1 progress of the visual transition after a shift. */
  transition = 1;
  cooldownLeft = 0;
  unlocked = true;
  shiftsThisLevel = 0;

  constructor(public cooldown = 0.9, public transitionDuration = 0.65) {}

  get other(): Era {
    return this.era === 'present' ? 'past' : 'present';
  }

  canShift(blocker?: (target: Era) => ShiftCheck): ShiftCheck {
    if (!this.unlocked) return { ok: false, reason: 'The Time Core is dormant.' };
    if (this.cooldownLeft > 0) return { ok: false, reason: 'Time Core recharging…' };
    if (blocker) {
      const r = blocker(this.other);
      if (!r.ok) return r;
    }
    return { ok: true };
  }

  /** Attempt a shift. Returns the check result; state only changes on success. */
  shift(blocker?: (target: Era) => ShiftCheck): ShiftCheck {
    const r = this.canShift(blocker);
    if (!r.ok) return r;
    this.era = this.other;
    this.cooldownLeft = this.cooldown;
    this.transition = 0;
    this.shiftsThisLevel++;
    return r;
  }

  update(dt: number): void {
    this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
    if (this.transition < 1) this.transition = Math.min(1, this.transition + dt / this.transitionDuration);
  }

  /** 0..1 ready fraction for HUD rings. */
  get readiness(): number {
    return this.cooldown <= 0 ? 1 : 1 - this.cooldownLeft / this.cooldown;
  }

  reset(era: Era = 'present'): void {
    this.era = era;
    this.transition = 1;
    this.cooldownLeft = 0;
    this.shiftsThisLevel = 0;
  }
}

/** Which era an object physically exists in. */
export type Presence = 'present' | 'past' | 'both';

export function existsIn(presence: Presence, era: Era): boolean {
  return presence === 'both' || presence === era;
}
