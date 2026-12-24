import { beforeAll, describe, expect, it } from 'vitest';
import { NO_INPUT, type OpenEvent, type OpenInput } from '../src/open/OpenSim';
import { FINDS, PLACES, TREES, groundAt, useLand } from '../src/open/land';
import { HeartwoodSim } from '../src/open/levels/HeartwoodSim';
import { ANCHOR_B, ANCHOR_C, HEART, HEARTWOOD_LAND, MOON_ISLE, NOW_STONES, PAST_STONES, POD_MOON, POD_STAR, POD_SUN, ROOTS, STAR_STEPS, SUN_ROCK, SUN_STAIRS, SUN_VINES, type Root } from '../src/open/levels/heartwoodLand';

const DT = 1 / 60;
let sim: HeartwoodSim;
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
const HOP = { hop: true, near: 0.6, max: 300, land: true };
const press = (k: 'use' | 'timeShift' | 'fold' | 'sight') => { go({ [k]: true }); go({}, 60); };
const fresh = (...flags: string[]) => { sim = new HeartwoodSim(); seen = []; sim.save.goals = flags as typeof sim.save.goals; sim.load(sim.save); };
const stand = (x: number, z: number, y = groundAt('aetheria', x, z, 1)) => { sim.pos = { x, y, z }; sim.vel = { x: 0, y: 0, z: 0 }; go({}, 5); };
const wake = (g: Root) => { stand(ROOTS[g].x - 2, ROOTS[g].z, ROOTS[g].y); press('use'); };
const fight = (max = 60 * 90) => {
  for (let i = 0; i < max && !sim.has('thorns'); i++) {
    const f = sim.foes.filter((e) => e.enemy.alive).sort((a, b) => Math.hypot(a.pos.x - sim.pos.x, a.pos.z - sim.pos.z) - Math.hypot(b.pos.x - sim.pos.x, b.pos.z - sim.pos.z))[0];
    if (!f) { go(); continue; }
    const dx = f.pos.x - sim.pos.x, dz = f.pos.z - sim.pos.z, d = Math.hypot(dx, dz) || 1, danger = d < 3.5 && (f.enemy.state === 'attack' || f.enemy.state === 'prepareAttack');
    go({ y: d > 1.6 ? 1 : 0, look: { x: dx / d, y: 0, z: dz / d }, guard: danger, attack: !danger && d < 2.6 && i % 12 === 0 });
  }
};

beforeAll(() => useLand(HEARTWOOD_LAND));

describe('Level 4 as open land', () => {
  it('has a forest, and every waystone and find stands on firm ground', () => {
    fresh();
    expect(TREES.length).toBeGreaterThan(55);
    for (const p of PLACES) expect(Math.abs(groundAt('aetheria', p.x, p.z, p.y + 1) - p.y), p.id).toBeLessThan(0.35);
    for (const f of FINDS) expect(f.y, f.id).toBeGreaterThan(0.2);
  });

  it('the roots can be woken by Aaron alone', () => {
    fresh();
    stand(-14, 38); press('timeShift');
    for (const s of SUN_STAIRS) expect(to(s.x, s.z, HOP), `stair ${s.y}`).toBe(true);
    expect(to(-22, 40, HOP)).toBe(true); expect(sim.pos.y).toBeCloseTo(SUN_ROCK.top, 1);
    expect(to(-23, 37.4)).toBe(true); press('use'); expect(sim.roots.lit).toEqual(['sun']);
    press('timeShift'); stand(9, 35); expect(to(MOON_ISLE.x - 0.8, 36.4)).toBe(true);
    press('use'); expect(sim.roots.lit).toEqual(['sun']); press('timeShift'); press('use'); expect(sim.roots.lit).toEqual(['sun', 'moon']);
    press('timeShift'); expect(to(20.5, 35)).toBe(true); expect(to(9, 35)).toBe(true);
    stand(-11, 27.5); go({ sight: true });
    for (const s of STAR_STEPS) expect(to(s.x, s.z, HOP), `step ${s.y}`).toBe(true);
    expect(to(-11, 17, { hop: true, near: 1, max: 300 })).toBe(true); expect(to(-11, 10)).toBe(true);
    expect(to(3.8, 8)).toBe(true); press('use'); expect(sim.has('roots')).toBe(true);
    expect(sim.falls).toBe(0);
  });

  it('or with Aerin’s help', () => {
    fresh();
    stand(POD_SUN.x, POD_SUN.z); press('use');
    for (const s of SUN_VINES) expect(to(s.x, s.z, HOP), `vine ${s.y}`).toBe(true);
    expect(to(-26, 41, HOP)).toBe(true);
    stand(POD_MOON.x, POD_MOON.z); press('use'); expect(to(MOON_ISLE.x - 2, 40)).toBe(true);
    stand(POD_STAR.x, POD_STAR.z); press('use'); to(0, 22); expect(to(0, 11)).toBe(true);
  });

  it('the wrong order puts the roots out, and the heart stays shut until all three are awake', () => {
    fresh('pod-star'); wake('star'); expect(sim.roots.lit).toEqual([]);
    stand(0, 4); expect(to(0, -7, { max: 400 })).toBe(false);
    wake('sun'); press('timeShift'); wake('moon'); wake('star');
    expect(sim.has('roots')).toBe(true); stand(0, 4); expect(to(0, -7, { max: 400 })).toBe(true);
    const again = new HeartwoodSim(structuredClone(sim.save)); expect(again.roots.solved).toBe(true);
  });

  it('the rift asks for both ages, and will not be folded away', () => {
    fresh('roots'); stand(3.5, HEART.z + 2.2); press('use'); expect(sim.has('heart')).toBe(true);
    stand(0, -23.4); press('fold'); expect(sim.fold).toBeNull();
    press('timeShift');
    to(0, -24.7, { near: 0.2 });
    for (const s of PAST_STONES) expect(to(s.x, s.z, HOP), `stone ${s.z}`).toBe(true);
    expect(to(ANCHOR_B.x, ANCHOR_B.z + 1, HOP)).toBe(true);
    expect(to(0, -40, { max: 200 })).toBe(false); expect(sim.falls).toBe(0);
    to(0, ANCHOR_B.z + 0.6); press('timeShift'); expect(sim.era).toBe('present');
    for (const s of NOW_STONES) expect(to(s.x, s.z, HOP), `stone ${s.z}`).toBe(true);
    expect(to(ANCHOR_C.x, ANCHOR_C.z + 0.5, HOP)).toBe(true);
    expect(to(0, -50, { max: 200 })).toBe(false);
    to(ANCHOR_C.x, ANCHOR_C.z + 0.6); press('timeShift'); expect(to(0, -50, { max: 400 })).toBe(true);
    expect(sim.falls).toBe(0); expect(sim.save.got).toContain('shard-rift');
  });

  it('thorns hold the last path, and beyond them the chapter ends', () => {
    fresh('roots', 'heart'); stand(0, -69); to(0, -70); expect(sim.save.done).toBe(false);
    stand(0, -51.5); go({}, 30); fight();
    expect(sim.has('thorns')).toBe(true); expect(to(0, -70)).toBe(true); expect(sim.save.done).toBe(true);
  });

  it('the hollow in the Sun rock opens only in the Past', () => {
    fresh(); stand(SUN_ROCK.x, SUN_ROCK.z + 10); expect(to(SUN_ROCK.x, SUN_ROCK.z, { max: 400 })).toBe(false);
    to(SUN_ROCK.x, SUN_ROCK.z + 9); press('timeShift'); expect(to(SUN_ROCK.x, SUN_ROCK.z - 1.6, { max: 500 })).toBe(true);
    expect(sim.save.got).toContain('relic-ring');
  });
});
