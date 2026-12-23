import { beforeEach, describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { WAKING_GROVE } from '../src/levels/data/wakingGrove';
import { hasTimeCore } from '../src/progression/Progression';
import { defaultSave } from '../src/save/SaveData';

/** Chapter 1 · Level 1 — headless traversal with the real physics and level runtime. */
describe('Level 1 · The Waking Grove', () => {
  let s: Sim;
  beforeEach(async () => {
    s = await Sim.create(WAKING_GROVE);
    s.settle();
  });

  it('is campaign Level 1 of Chapter 1', () => {
    expect(WAKING_GROVE.number).toBe(1);
    expect(WAKING_GROVE.chapter).toBe(1);
    expect(WAKING_GROVE.preview).toBeFalsy();
  });

  it('Time Shift is locked until the Time Core is taken from the altar', () => {
    const save = defaultSave();
    expect(hasTimeCore(WAKING_GROVE, save, false)).toBe(false);
    expect(hasTimeCore(WAKING_GROVE, save, true)).toBe(true);
    save.storyFlags['time-core-found'] = true;
    expect(hasTimeCore(WAKING_GROVE, save, false)).toBe(true);
  });

  it('the altar gives the Time Core once', () => {
    expect(s.goTo(26, true)).toBe(true);
    expect(s.level.mech.nearest(s.pos.x, s.pos.y)?.id).toBe('time-core');
    const ev = s.interact();
    expect(ev.map((e) => e.type)).toEqual(['coreFound']);
    expect(s.level.mech.isUsed('time-core')).toBe(true);
    expect(s.level.mech.nearest(s.pos.x, s.pos.y)).toBeNull();
  });

  it('the rockfall seals the passage in the Present, even jumping', () => {
    s.player.teleport(27, 1);
    s.settle();
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(30.5);
  });

  it('the hollow cannot be crossed in the Past', () => {
    s.player.teleport(36, 1);
    s.settle();
    s.shift();
    expect(s.time.era).toBe('past');
    const crossed = s.run(1, (p) => p.x > 47 && p.y > -0.5, 5, true);
    expect(crossed).toBe(false);
  });

  it('the cliff is too high in the Past', () => {
    s.player.teleport(49, 1);
    s.settle();
    s.shift();
    s.run(1, () => false, 3, true);
    expect(s.pos.y).toBeLessThan(2);
  });

  it('a shift that would put the rockfall inside Aaron is refused', () => {
    s.player.teleport(27, 1);
    s.settle();
    s.shift();
    s.goTo(31.2);
    s.step(70);
    const r = s.shift();
    expect(r.ok).toBe(false);
    expect(s.time.era).toBe('past');
  });

  it('full solution: Aaron alone reaches the overlook (4 Time Shifts)', () => {
    const goal = WAKING_GROVE.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => p.x > 25.6, 10, true)).toBe(true);
    s.settle();
    expect(s.interact().map((e) => e.type)).toEqual(['coreFound']);
    // Past: through the archway
    expect(s.shift().ok).toBe(true);
    expect(s.goTo(36.5)).toBe(true);
    s.step(60);
    // Present: the fallen tree spans the hollow
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 48, 6)).toBe(true);
    // root steps up to the cliff slab
    expect(s.run(1, (p) => p.x > 59 && p.y > 4, 6, true)).toBe(true);
    s.settle();
    expect(s.goTo(63.3)).toBe(true);
    s.step(60);
    // Past: the walkway is whole
    expect(s.shift().ok).toBe(true);
    expect(s.travelRoad(ROADS.l1)).toBe('crossed');
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 10)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(4);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).goal?.id).toBe('goal');
    expect(s.time.shiftsThisLevel).toBe(3);
  });

  it('the broken cliff path cannot be crossed in the Present', () => {
    s.player.teleport(62, 4.6);
    s.settle();
    const crossed = s.run(1, (p) => p.x > 71 && p.y > 3, 4, true);
    expect(crossed).toBe(false);
  });

  it('the Root Cellar is sealed in the Present and open in the Past', () => {
    s.player.teleport(56.8, 1);
    s.settle();
    s.run(1, () => false, 2);
    expect(s.pos.x).toBeLessThan(58);
    s.player.teleport(50, 1);
    s.settle();
    s.shift();
    expect(s.run(1, (p) => p.x > 61, 4)).toBe(true);
    const hit = s.level.query(s.pos.x, s.pos.y, s.time.era);
    expect(hit.secret?.id).toBe('secret-cellar');
    // found once per run
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret).toBeUndefined();
    expect(s.run(1, (p) => p.x > 62.4, 3)).toBe(true);
    const ev = s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0);
    expect(ev.map((e) => e.type === 'collected' && e.def.id)).toContain('relic-seed-jar');
  });

  it('the Time Shard by the root steps is reachable with a jump', () => {
    s.player.teleport(54.8, 3.8);
    s.settle();
    const got: string[] = [];
    s.jumpRun(1, () => {
      for (const e of s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0)) if (e.type === 'collected') got.push(e.def.id);
      return got.length > 0;
    }, 56.6);
    expect(got).toContain('shard-roots');
  });

  it('the data log at the altar is collected on the way', () => {
    s.player.teleport(27, 1);
    s.settle();
    s.goTo(28.2);
    const ev = s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0);
    expect(ev.map((e) => e.type === 'collected' && e.def.id)).toContain('log-altar');
  });

  it('the altar memory needs Echo Sight (a reason to return after Level 2)', () => {
    s.player.teleport(26, 1);
    s.settle();
    s.jumpRun(0, () => false);
    expect(s.level.mech.checkPickups(26, 1.9, s.time.era, 0)).toEqual([]);
    const ev = s.level.mech.checkPickups(26, 1.9 - 0.82 + 0.82, s.time.era, 1);
    expect(ev.map((e) => e.type === 'collected' && e.def.id)).toContain('memory-bearer');
  });
});
