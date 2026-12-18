import { describe, expect, it } from 'vitest';
import { TimeState, existsIn } from '../src/time/TimeState';

describe('Time Shift state', () => {
  it('starts in the Present and toggles', () => {
    const t = new TimeState(0.5);
    expect(t.era).toBe('present');
    expect(t.shift().ok).toBe(true);
    expect(t.era).toBe('past');
    t.update(0.6);
    t.shift();
    expect(t.era).toBe('present');
    expect(t.shiftsThisLevel).toBe(2);
  });

  it('enforces cooldown', () => {
    const t = new TimeState(1);
    t.shift();
    const r = t.shift();
    expect(r.ok).toBe(false);
    expect(t.era).toBe('past');
    t.update(1.01);
    expect(t.shift().ok).toBe(true);
  });

  it('blocker veto leaves the era unchanged and does not consume cooldown', () => {
    const t = new TimeState(1);
    const r = t.shift(() => ({ ok: false, reason: 'blocked' }));
    expect(r).toEqual({ ok: false, reason: 'blocked' });
    expect(t.era).toBe('present');
    expect(t.cooldownLeft).toBe(0);
  });

  it('blocker receives the target era', () => {
    const t = new TimeState();
    let seen = '';
    t.shift((target) => { seen = target; return { ok: true }; });
    expect(seen).toBe('past');
  });

  it('dormant core cannot shift', () => {
    const t = new TimeState();
    t.unlocked = false;
    expect(t.shift().ok).toBe(false);
  });

  it('transition progresses to 1 and readiness reports cooldown', () => {
    const t = new TimeState(1, 0.5);
    t.shift();
    expect(t.transition).toBe(0);
    expect(t.readiness).toBe(0);
    t.update(0.25);
    expect(t.transition).toBeCloseTo(0.5);
    expect(t.readiness).toBeCloseTo(0.25);
    t.update(1);
    expect(t.transition).toBe(1);
    expect(t.readiness).toBe(1);
  });

  it('presence rules', () => {
    expect(existsIn('both', 'past')).toBe(true);
    expect(existsIn('past', 'past')).toBe(true);
    expect(existsIn('past', 'present')).toBe(false);
    expect(existsIn('present', 'present')).toBe(true);
  });
});
