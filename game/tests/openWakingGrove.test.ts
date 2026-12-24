import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type OpenEvent, type OpenInput } from '../src/open/OpenSim';
import { FINDS, PLACES, TREES, groundAt, useLand } from '../src/open/land';
import { WakingGroveSim } from '../src/open/levels/WakingGroveSim';
import { CELLAR, CLIFF, GREAT_TREE, ROOT_STEPS, WAKING_GROVE_LAND } from '../src/open/levels/wakingGroveLand';

const DT = 1 / 60;
let sim: WakingGroveSim;
let seen: OpenEvent[];
const go = (inp: Partial<OpenInput> = {}, n = 1) => { for (let i = 0; i < n; i++) seen.push(...sim.step(DT, { ...NO_INPUT, eye: { x: sim.pos.x, y: sim.pos.y + 3, z: sim.pos.z + 5 }, ...inp })); };
/** Walk or run to a spot the way a player does: the stick forward, the camera turned that way. */
const to = (x: number, z: number, o: { run?: boolean; hop?: boolean; near?: number; max?: number } = {}) => {
  for (let i = 0; i < (o.max ?? 1500); i++) {
    const dx = x - sim.pos.x, dz = z - sim.pos.z, d = Math.hypot(dx, dz);
    if (d < (o.near ?? 0.5)) return true;
    go({ y: Math.min(1, d), run: o.run ?? false, look: { x: dx / d, y: 0, z: dz / d }, jump: Boolean(o.hop) && sim.grounded, jumpHeld: Boolean(o.hop) });
  }
  return false;
};
const press = (k: 'use' | 'timeShift' | 'fold', more: Partial<OpenInput> = {}) => { go({ [k]: true, ...more }); go({}, 60); };
const fresh = () => { sim = new WakingGroveSim(); seen = []; };

beforeAll(() => useLand(WAKING_GROVE_LAND));

describe('Level 1 as open land', () => {
  it('has a forest, and every waystone and find stands on firm ground', () => {
    expect(TREES.length).toBeGreaterThan(70);
    for (const p of PLACES) expect(Math.abs(groundAt('aetheria', p.x, p.z, p.y + 1) - p.y), p.id).toBeLessThan(0.35);
    for (const f of FINDS) expect(f.y, f.id).toBeGreaterThan(0.2);
  });

  it('without the Core there is no Time Shift, and no fold before the stone', () => {
    fresh();
    press('timeShift'); press('fold');
    expect(sim.era).toBe('present');
    expect(sim.fold).toBeNull();
    expect(seen.filter((e) => e.type === 'deny')).toHaveLength(2);
  });

  const upToCliff = () => {
    fresh();
    expect(to(0.4, 31, { run: true })).toBe(true);
    press('use');
    expect(sim.has('core')).toBe(true);
    // the rockfall stops him now, and not long ago
    to(0, 24); expect(to(0, 8, { run: true, max: 400 })).toBe(false);
    expect(sim.pos.z).toBeGreaterThan(14);
    press('timeShift'); expect(sim.era).toBe('past');
    expect(to(0, 6, { run: true })).toBe(true);
    // the great tree has not fallen yet
    expect(groundAt('aetheria', GREAT_TREE.x, -4, 1)).toBeLessThan(-8);
    press('timeShift');
    expect(to(GREAT_TREE.x, 5)).toBe(true); expect(to(GREAT_TREE.x, -12)).toBe(true);
    expect(to(12, -22.8, { run: true })).toBe(true);
    for (const s of ROOT_STEPS) expect(to(s.x, s.z, { hop: true, near: 0.7, max: 500 }), `step ${s.y}`).toBe(true);
    expect(to(12, -36, { hop: true, max: 500 })).toBe(true);
    expect(sim.pos.y).toBeGreaterThan(CLIFF.top - 0.6);
  };

  it('can be finished with Time Shift alone', () => {
    upToCliff();
    expect(to(6, -45.5)).toBe(true);
    press('timeShift');
    expect(to(6, -62)).toBe(true);
    expect(to(0, -69.5)).toBe(true);
    expect(sim.save.done).toBe(true);
    expect(sim.falls).toBe(0);
  });

  it('can be finished by folding the ravine away', () => {
    upToCliff();
    expect(to(0, -39.6, { near: 0.9 })).toBe(true);
    press('use'); expect(sim.has('stone')).toBe(true);
    expect(to(2, -44.5)).toBe(true);
    const eye = { x: sim.pos.x, y: sim.pos.y + 2.2, z: sim.pos.z + 4 }, d = { x: 0 - eye.x, y: 6.4 - eye.y, z: -63 - eye.z }, l = Math.hypot(d.x, d.y, d.z);
    const look = { x: d.x / l, y: d.y / l, z: d.z / l };
    go({ look, eye }, 10); go({ fold: true, look, eye }); go({ look, eye }, 90);
    expect(sim.fold?.closed).toBe(true);
    for (let i = 0; i < 300 && sim.pos.z > -61; i++) go({ y: 1, look: { x: look.x, y: 0, z: look.z } });
    go({}, 120);
    expect(sim.pos.z).toBeLessThan(-60);
    expect(to(0, -69.5)).toBe(true);
    expect(sim.save.done).toBe(true);
  });

  it('the ravine and the gorge are too wide for a running jump and a dash', () => {
    fresh();
    for (const [x, z, end] of [[-30, 5, -11], [20, -44, -60]] as const) {
      sim.pos = { x, y: groundAt('aetheria', x, z), z }; sim.vel = { x: 0, y: 0, z: 0 };
      const falls = sim.falls, edge = z === 5 ? 2.6 : -46.4, look = { x: 0, y: 0, z: -1 };
      let leapt = false;
      for (let i = 0; i < 900 && sim.falls === falls; i++) {
        const jump = sim.grounded && sim.pos.z < edge + 0.3;
        leapt ||= jump;
        go({ y: 1, run: true, look, jump, jumpHeld: true, dash: leapt && !jump && sim.vel.y < 0 });
      }
      expect(sim.falls, `gap ending at ${end}`).toBe(falls + 1);
    }
  });

  it('no cliff can be climbed by jumping at it again and again', () => {
    fresh();
    sim.pos = { x: 30, y: groundAt('aetheria', 30, -26), z: -26 };
    go({ y: 1, run: true, look: { x: 0, y: 0, z: -1 }, jump: true, jumpHeld: true }, 900);
    expect(sim.pos.y).toBeLessThan(CLIFF.top - 1);
  });

  it('the cellar opens only in the Past, and time will not turn where the rocks lie', () => {
    fresh();
    (sim.save.goals as string[]).push('core');
    sim.pos = { x: -18, y: 0, z: CELLAR.z }; go({}, 5);
    expect(to(CELLAR.x - 1.2, CELLAR.z, { max: 400 })).toBe(false);
    to(-18, CELLAR.z); press('timeShift');
    expect(to(CELLAR.x + CELLAR.hx + 0.8, CELLAR.z)).toBe(true);
    press('timeShift'); expect(sim.era).toBe('past');
    expect(to(CELLAR.x - 1.2, CELLAR.z)).toBe(true);
    expect(sim.save.got).toContain('relic-seed-jar');
  });
});
