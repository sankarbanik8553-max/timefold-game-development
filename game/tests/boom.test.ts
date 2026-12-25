import { describe, expect, it } from 'vitest';
import { Boom, freeLength } from '../src/camera/Boom';

describe('the camera boom', () => {
  const trunk = (d: number, side: number) => Math.hypot(d - 3, side) < 0.45;
  const wall = (d: number) => d > 3;

  it('stays where it is when one thin thing stands in the way', () => { expect(freeLength(5.4, trunk)).toBe(5.4); });
  it('stops before a wall, to the centimetre', () => {
    expect(freeLength(5.4, wall)).toBeCloseTo(2.55, 1);
    // a wall that comes nearer evenly must not bring the camera nearer in steps
    let was = freeLength(5.4, (d) => d > 4);
    for (let w = 4; w > 1.5; w -= 0.05) { const f = freeLength(5.4, (d) => d > w); expect(Math.abs(f - was)).toBeLessThan(0.08); was = f; }
  });

  it.each([1 / 60, 1 / 30])('never leaps, in or out, at a frame of %f s', (dt) => {
    const b = new Boom(5.4);
    let worst = 0;
    for (let t = 0; t < 4; t += dt) { const was = b.length; b.update(dt, t > 0.5 && t < 1.5 ? 1.2 : 5.4); worst = Math.max(worst, Math.abs(b.length - was) / dt); }
    expect(worst).toBeLessThan(22);
    expect(b.length).toBeGreaterThan(4.9);
  });

  it('is at the wall within half a second', () => {
    const b = new Boom(5.4);
    for (let t = 0; t < 0.45; t += 1 / 60) b.update(1 / 60, 1.5);
    expect(b.length).toBeLessThan(2);
  });

  it('does not pump beside a row of stones', () => {
    const b = new Boom(5.4);
    for (let t = 0; t < 1; t += 1 / 60) b.update(1 / 60, 2);
    let lo = 9, hi = 0;
    for (let i = 0; i < 180; i++) { b.update(1 / 60, i % 20 < 10 ? 2 : 5.4); lo = Math.min(lo, b.length); hi = Math.max(hi, b.length); }
    expect(hi - lo).toBeLessThan(0.3);
  });
});
