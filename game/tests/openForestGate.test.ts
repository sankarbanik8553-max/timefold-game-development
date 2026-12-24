import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type OpenEvent, type OpenInput } from '../src/open/OpenSim';
import { FINDS, PLACES, TREES, groundAt, useLand } from '../src/open/land';
import { ForestGateSim } from '../src/open/levels/ForestGateSim';
import { CLIFF, COLUMN_BASE, ECHO_STEPS, FOREST_GATE_LAND, MURAL, STAIRS, STONES, type Glyph } from '../src/open/levels/forestGateLand';

const DT = 1 / 60, T = CLIFF.top;
let sim: ForestGateSim;
let seen: OpenEvent[];
const go = (inp: Partial<OpenInput> = {}, n = 1) => { for (let i = 0; i < n; i++) seen.push(...sim.step(DT, { ...NO_INPUT, eye: { x: sim.pos.x, y: sim.pos.y + 3, z: sim.pos.z + 5 }, ...inp })); };
const to = (x: number, z: number, o: { run?: boolean; hop?: boolean; near?: number; max?: number; land?: boolean } = {}) => {
  for (let i = 0; i < (o.max ?? 1500); i++) {
    const dx = x - sim.pos.x, dz = z - sim.pos.z, d = Math.hypot(dx, dz);
    if (d < (o.near ?? 0.5) && (!o.land || sim.grounded)) return true;
    go({ y: Math.min(1, d), run: o.run ?? false, look: { x: dx / d, y: 0, z: dz / d }, jump: Boolean(o.hop) && sim.grounded, jumpHeld: Boolean(o.hop) });
  }
  return false;
};
const press = (k: 'use' | 'timeShift' | 'fold' | 'sight') => { go({ [k]: true }); go({}, 60); };
const fresh = () => { sim = new ForestGateSim(); seen = []; };
const stand = (x: number, z: number, y = groundAt('aetheria', x, z)) => { sim.pos = { x, y, z }; sim.vel = { x: 0, y: 0, z: 0 }; go({}, 5); };
const touch = (g: Glyph) => { stand(STONES[g].x, STONES[g].z + 2.4, T); press('use'); };
const give = (...f: string[]) => { sim.save.goals = f as typeof sim.save.goals; sim.load(sim.save); };

beforeAll(() => useLand(FOREST_GATE_LAND));

describe('Level 2 as open land', () => {
  it('has a forest, and every waystone and find stands on firm ground', () => {
    fresh();
    expect(TREES.length).toBeGreaterThan(60);
    for (const p of PLACES) expect(Math.abs(groundAt('aetheria', p.x, p.z, p.y + 1) - p.y), p.id).toBeLessThan(0.35);
    for (const f of FINDS) expect(f.y, f.id).toBeGreaterThan(0.2);
  });

  it('can be finished on foot, from the start to the shrine', () => {
    fresh();
    to(0, 48, { run: true }); press('timeShift');
    expect(to(0, 28, { run: true })).toBe(true);
    // the gate is sealed long ago and open now
    expect(to(0, -2, { max: 500 })).toBe(false);
    to(0, 10); press('timeShift'); expect(sim.era).toBe('present');
    expect(to(0, -4)).toBe(true);
    expect(to(12, -7.6)).toBe(true); press('timeShift');
    for (const s of STAIRS) expect(to(s.x, s.z, { hop: true, near: 0.7, max: 500 }), `stair ${s.y}`).toBe(true);
    expect(to(11, -20, { hop: true, max: 500 })).toBe(true);
    press('timeShift');
    expect(to(MURAL.x + 1, MURAL.z + 1.6)).toBe(true); press('use');
    expect(sim.has('mural')).toBe(true); expect(sim.sight.unlocked).toBe(true);
    // star, sun, moon: the moon stone answers only in the Past
    expect(to(4, -29)).toBe(true); expect(to(STONES.star.x - 2.2, STONES.star.z + 0.4, { run: true })).toBe(true); press('use');
    expect(sim.stones.lit).toEqual(['star']);
    expect(to(6, -34, { run: true })).toBe(true); expect(to(STONES.sun.x + 2.3, STONES.sun.z, { run: true })).toBe(true); press('use');
    expect(sim.stones.lit).toEqual(['star', 'sun']);
    expect(to(2, -41.4, { run: true })).toBe(true); press('use'); expect(sim.has('door')).toBe(false);
    press('timeShift'); press('use'); expect(sim.has('door')).toBe(true);
    expect(to(5, -44)).toBe(true); expect(to(0, -52)).toBe(true); expect(to(0, -69)).toBe(true);
    expect(sim.save.done).toBe(true); expect(sim.falls).toBe(0);
  });

  it('the shrine door is shut until the stones are lit, and stays open in the save', () => {
    fresh(); give('mural');
    stand(0, -51, T); expect(to(0, -60, { max: 400, run: true })).toBe(false);
    touch('sun'); expect(sim.stones.lit).toEqual([]);
    touch('star'); touch('sun'); press('timeShift'); touch('moon');
    expect(sim.has('door')).toBe(true);
    const again = new ForestGateSim(structuredClone(sim.save)); expect(again.stones.solved).toBe(true);
    sim = again; stand(0, -51, T); expect(to(0, -60, { max: 400 })).toBe(true);
    fresh(); stand(0, -51, T); expect(to(0, -60, { max: 400 })).toBe(false);
  });

  it('a wrong stone puts all of them out', () => {
    fresh(); give('mural');
    touch('star'); expect(sim.stones.lit).toEqual(['star']);
    press('timeShift'); touch('moon'); expect(sim.stones.lit).toEqual([]);
    expect(seen.some((e) => e.type === 'deny')).toBe(true);
  });

  it('long ago roots close the way to the star stone', () => {
    fresh(); give('mural');
    stand(STONES.star.x - 8, STONES.star.z, T); press('timeShift');
    expect(to(STONES.star.x - 2.2, STONES.star.z, { hop: true, max: 400 })).toBe(false);
    press('timeShift'); expect(to(STONES.star.x - 2.2, STONES.star.z, { max: 400 })).toBe(true);
  });

  it('Echo Sight has to be learned, and makes the hidden steps firm for a while', () => {
    fresh(); stand(COLUMN_BASE.x + 3, COLUMN_BASE.z, T); press('sight'); expect(sim.sight.active).toBe(false);
    give('mural'); stand(COLUMN_BASE.x + 3, COLUMN_BASE.z, T);
    expect(groundAt('aetheria', ECHO_STEPS[0].x, ECHO_STEPS[0].z, 9)).toBeLessThan(T + 1.5);
    expect(to(COLUMN_BASE.x, COLUMN_BASE.z, { hop: true, max: 300 })).toBe(true); go({}, 30);
    go({ sight: true });
    for (const s of ECHO_STEPS) expect(to(s.x, s.z, { hop: true, near: 0.6, max: 200, land: true }), `step ${s.y}`).toBe(true);
    go({}, 20);
    expect(sim.save.got).toEqual(expect.arrayContaining(['shard-echo', 'memory-ledge']));
  });
});
