import { describe, expect, it } from 'vitest';
import { Leap } from '../src/characters/leap';
import { FIXED_DT, PLAYER_TUNING as T } from '../src/config/physics';
import { createMoveState, stepMovement } from '../src/player/movement';

/** One jump from flat ground; `hold` seconds on the button. */
function jump(hold: number, vx = 0) {
  const s = createMoveState();
  s.grounded = true;
  s.vx = vx;
  let y = 0, t = 0;
  const path: { t: number; y: number; vy: number; vx: number }[] = [];
  do {
    stepMovement(s, { x: vx ? 1 : 0, jumpPressed: t === 0, jumpHeld: t < hold }, FIXED_DT);
    y += s.vy * FIXED_DT;
    t += FIXED_DT;
    path.push({ t, y, vy: s.vy, vx: s.vx });
  } while (y > 0 && t < 3);
  return path;
}

describe('A jump obeys gravity', () => {
  it('rises and falls in one true arc: the same pull all the way', () => {
    const p = jump(9);
    for (let i = 1; i < p.length; i++) expect((p[i].vy - p[i - 1].vy) / FIXED_DT).toBeCloseTo(T.gravity, 3);
    const top = p.reduce((a, b) => (b.y > a.y ? b : a));
    expect(top.y).toBeGreaterThan(1.9);
    expect(top.y).toBeLessThan(2.2);
    expect(p.at(-1)!.t / top.t).toBeCloseTo(2, 1);
  });

  it('a short press is a lower hop, without a jerk', () => {
    const p = jump(0.05), full = Math.max(...jump(9).map((q) => q.y)), low = Math.max(...p.map((q) => q.y));
    expect(low).toBeLessThan(full * 0.65);
    for (let i = 1; i < p.length; i++) expect(Math.abs(p[i].vy - p[i - 1].vy)).toBeLessThan(1.5);
  });
});

describe('The body in a jump', () => {
  const run = (speed: number) => {
    const l = new Leap(), poses = [];
    for (const p of jump(9, speed)) { l.step(FIXED_DT, false, p.vy, speed); poses.push(l.pose()); }
    const land = [];
    for (let i = 0; i < 40; i++) { l.step(FIXED_DT, true, 0, speed); land.push(l.pose()); }
    return { poses, land };
  };

  it('pushes off, tucks at the top, reaches for the ground, gives in the knees and stands again', () => {
    const { poses, land } = run(0), at = (k: number) => poses[Math.floor(poses.length * k)];
    expect(at(0.52).legs[0].knee).toBeGreaterThan(at(0.15).legs[0].knee + 0.3);
    expect(at(0.95).legs[0].knee).toBeLessThan(at(0.52).legs[0].knee - 0.3);
    const dip = land.map((p) => p.dip);
    expect(Math.max(...dip)).toBeGreaterThan(0.08);
    expect(dip.at(-1)).toBe(0);
    expect(land.at(-1)!.weight).toBeLessThan(0.02);
  });

  it('off a run the legs scissor, and landing barely slows the stride', () => {
    const { poses, land } = run(6), off = poses[Math.floor(poses.length * 0.15)];
    expect(off.legs[0].thigh - off.legs[1].thigh).toBeGreaterThan(1);
    expect(Math.max(...land.map((p) => p.dip))).toBeLessThan(0.12);
  });

  it('never jumps from one pose to another', () => {
    for (const speed of [0, 6]) {
      const { poses, land } = run(speed), all = [...poses, ...land];
      for (let i = 1; i < all.length; i++) {
        expect(Math.abs(all[i].dip - all[i - 1].dip)).toBeLessThan(0.09);
        expect(Math.abs(all[i].legs[0].knee * all[i].weight - all[i - 1].legs[0].knee * all[i - 1].weight)).toBeLessThan(0.5);
      }
    }
  });
});
