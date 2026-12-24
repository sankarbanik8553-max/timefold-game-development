import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type OpenEvent, type OpenInput } from '../src/open/OpenSim';
import { FINDS, PLACES, TREES, groundAt, useLand } from '../src/open/land';
import { ThornwoodSim } from '../src/open/levels/ThornwoodSim';
import { AERIN, CANOPY, FALLEN, GAP_STEPS, KEYSTONE, NEST, POD_BRIDGE, POD_CANOPY, POD_DOOR, STAIRS, THORNWOOD_LAND, YARD } from '../src/open/levels/thornwoodLand';

const DT = 1 / 60;
let sim: ThornwoodSim;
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
const fresh = (...flags: string[]) => { sim = new ThornwoodSim(); seen = []; sim.save.goals = flags as typeof sim.save.goals; sim.load(sim.save); };
const stand = (x: number, z: number) => { sim.pos = { x, y: groundAt('aetheria', x, z), z }; sim.vel = { x: 0, y: 0, z: 0 }; go({}, 5); };
/** Fight the way a beginner does: go to the nearest one and strike, guard when it flares. */
const fight = (max = 60 * 90) => {
  for (let i = 0; i < max && !sim.has('yard'); i++) {
    const f = sim.foes.filter((e) => e.enemy.alive).sort((a, b) => Math.hypot(a.pos.x - sim.pos.x, a.pos.z - sim.pos.z) - Math.hypot(b.pos.x - sim.pos.x, b.pos.z - sim.pos.z))[0];
    if (!f) { go(); continue; }
    const dx = f.pos.x - sim.pos.x, dz = f.pos.z - sim.pos.z, d = Math.hypot(dx, dz) || 1, danger = d < 3.5 && (f.enemy.state === 'attack' || f.enemy.state === 'prepareAttack');
    go({ y: d > 1.6 ? 1 : 0, look: { x: dx / d, y: 0, z: dz / d }, guard: danger, attack: !danger && d < 2.4 && i % 12 === 0 });
  }
};

beforeAll(() => useLand(THORNWOOD_LAND));

describe('Level 3 as open land', () => {
  it('has a thick wood, and every waystone and find stands on firm ground', () => {
    fresh();
    expect(TREES.length).toBeGreaterThan(60);
    for (const p of PLACES) expect(Math.abs(groundAt('aetheria', p.x, p.z, p.y + 1) - p.y), p.id).toBeLessThan(0.35);
    for (const f of FINDS) expect(f.y, f.id).toBeGreaterThan(0.2);
  });

  it('can be finished on foot, from the start to the edge of the wood', () => {
    fresh();
    expect(to(KEYSTONE.x - 1.6, KEYSTONE.z)).toBe(true); press('use'); expect(sim.has('gate')).toBe(false);
    press('timeShift'); press('use'); expect(sim.has('gate')).toBe(true);
    to(0, 52); expect(to(0, 38)).toBe(true); press('timeShift');
    expect(to(AERIN.x, AERIN.z + 2)).toBe(true); press('use'); expect(sim.has('aerin')).toBe(true);
    to(3, 24); expect(to(POD_BRIDGE.x, POD_BRIDGE.z + 1)).toBe(true); press('use'); expect(sim.has('bridge')).toBe(true);
    expect(to(0, -3)).toBe(true); expect(to(POD_DOOR.x + 1, POD_DOOR.z + 1)).toBe(true); press('use');
    to(0, -6); expect(to(0, -17)).toBe(true);
    expect(to(YARD.x, YARD.z)).toBe(true); fight();
    expect(sim.has('yard')).toBe(true); expect(seen.filter((e) => e.type === 'beaten')).toHaveLength(5);
    expect(to(FALLEN.x, -43)).toBe(true); expect(to(FALLEN.x, -58)).toBe(true); to(-6, -62); expect(to(0, -69)).toBe(true);
    expect(sim.save.done).toBe(true); expect(sim.falls).toBe(0);
  });

  it('thorns fill the gateway now, even when its door is open', () => {
    fresh('gate'); stand(0, 53); expect(to(0, 38, { max: 500, run: true })).toBe(false);
    press('timeShift'); expect(to(0, 38, { max: 500 })).toBe(true);
  });

  it('seeds sleep until Aerin is there', () => {
    fresh(); stand(POD_BRIDGE.x, POD_BRIDGE.z); press('use');
    expect(sim.has('bridge')).toBe(false); expect(groundAt('aetheria', 0, 8, 1)).toBeLessThan(-8);
  });

  it('Aaron has a way of his own over the gap and over the wall', () => {
    fresh('gate', 'aerin'); stand(-7, 15.6); go({ sight: true });
    for (const s of GAP_STEPS) expect(to(s.x, s.z, { hop: true, near: 0.7, max: 200, land: true }), `step ${s.z}`).toBe(true);
    expect(to(-7, -1, { hop: true, near: 1.6, max: 300, land: true })).toBe(true); expect(sim.falls).toBe(0);
    stand(13, 0); press('timeShift');
    for (const s of STAIRS) expect(to(s.x, s.z, { hop: true, near: 0.7, max: 300, land: true }), `stair ${s.y}`).toBe(true);
    expect(to(13, -12, { hop: true, max: 300 })).toBe(true); expect(sim.save.got).toContain('shard-stairs');
    expect(to(13, -19, { max: 300 })).toBe(true); expect(sim.has('door')).toBe(false);
  });

  it('the canopy steps lead to the nest', () => {
    fresh('gate', 'aerin'); stand(POD_CANOPY.x, POD_CANOPY.z); press('use');
    for (const s of CANOPY) expect(to(s.x, s.z, { hop: true, near: 0.6, max: 300, land: true }), `step ${s.y}`).toBe(true);
    expect(to(NEST.x, NEST.z, { hop: true, max: 300, land: true })).toBe(true); to(NEST.x - 0.9, NEST.z); to(NEST.x + 0.5, NEST.z + 1);
    expect(sim.save.got).toEqual(expect.arrayContaining(['relic-lantern', 'log-thorns']));
  });

  it('the wood is not left before the yard is safe, and only the blade is there', () => {
    fresh('gate', 'aerin'); stand(0, -66); to(0, -69.5); go({ weapon: 'spear' }, 5);
    expect(sim.save.done).toBe(false); expect(sim.weapon).toBe('blade');
  });
});
