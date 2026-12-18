import { describe, expect, it } from 'vitest';
import { createMoveState, resolveContacts, stepMovement } from '../src/player/movement';
import { PLAYER_TUNING as T, FIXED_DT } from '../src/config/physics';

const idle = { x: 0, jumpPressed: false, jumpHeld: false };

describe('platformer movement', () => {
  it('accelerates toward run speed and never exceeds it', () => {
    const s = createMoveState();
    s.grounded = true;
    for (let i = 0; i < 120; i++) stepMovement(s, { ...idle, x: 1 }, FIXED_DT);
    expect(s.vx).toBeCloseTo(T.runSpeed, 5);
  });

  it('jumps only when grounded or within coyote time', () => {
    const s = createMoveState();
    s.grounded = true;
    stepMovement(s, idle, FIXED_DT); // refresh coyote
    s.grounded = false; // walked off a ledge
    for (let i = 0; i < 4; i++) stepMovement(s, idle, FIXED_DT); // ~0.067s < 0.12s coyote
    expect(stepMovement(s, { ...idle, jumpPressed: true, jumpHeld: true }, FIXED_DT)).toBe(true);

    const late = createMoveState();
    late.grounded = true;
    stepMovement(late, idle, FIXED_DT);
    late.grounded = false;
    for (let i = 0; i < 12; i++) stepMovement(late, idle, FIXED_DT); // 0.2s > coyote
    expect(stepMovement(late, { ...idle, jumpPressed: true, jumpHeld: true }, FIXED_DT)).toBe(false);
  });

  it('buffers a jump pressed just before landing', () => {
    const s = createMoveState();
    stepMovement(s, { ...idle, jumpPressed: true, jumpHeld: true }, FIXED_DT); // airborne press
    resolveContacts(s, true, false); // lands next step
    expect(stepMovement(s, { ...idle, jumpHeld: true }, FIXED_DT)).toBe(true);
  });

  it('releasing jump early produces a shorter jump', () => {
    const height = (holdSteps: number) => {
      const s = createMoveState();
      s.grounded = true;
      stepMovement(s, idle, FIXED_DT);
      let y = 0, max = 0;
      for (let i = 0; i < 120; i++) {
        stepMovement(s, { x: 0, jumpPressed: i === 0, jumpHeld: i < holdSteps }, FIXED_DT);
        s.grounded = false;
        y += s.vy * FIXED_DT;
        max = Math.max(max, y);
        if (y < 0) break;
      }
      return max;
    };
    const full = height(999);
    const short = height(4);
    expect(full).toBeGreaterThan(1.8); // clears the 1.2 m Chronari steps comfortably
    expect(full).toBeLessThan(2.6);    // but never the 3.6 m shrine cliff
    expect(short).toBeLessThan(full * 0.7);
  });

  it('clamps fall speed', () => {
    const s = createMoveState();
    for (let i = 0; i < 600; i++) stepMovement(s, idle, FIXED_DT);
    expect(s.vy).toBeGreaterThanOrEqual(T.maxFallSpeed);
  });

  it('ceiling contact stops upward velocity', () => {
    const s = createMoveState();
    s.vy = 5;
    resolveContacts(s, false, true);
    expect(s.vy).toBe(0);
  });
});
