import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { ASCENDING_FRONTIER, FIELD, FIRM } from '../src/levels/data/ascendingFrontier';
import { FROZEN_TIMELINE } from '../src/levels/data/frozenTimeline';
import type { LevelDef } from '../src/levels/LevelData';
import type { RoadDef } from '../src/levels/road';
import type { Sim } from './helpers/sim';
import { look, place, sim } from './helpers/play';

/** Chapter 6: every obstacle crossed by Aaron alone with real physics. */
const up = (s: Sim, y: number, to: number, dir = 1) => s.jumpRun(dir, () => s.player.move.grounded && s.pos.y > y, to);

describe.each([[ASCENDING_FRONTIER, ROADS.l20], [FROZEN_TIMELINE, ROADS.l21]] as [LevelDef, RoadDef][])('$name', (L, road) => {
  it('holds a shard, relic, log, hidden place, a Ruby and two memories', () => {
    const n = (k: string) => L.collectibles!.filter((c) => c.kind === k).length;
    expect([n('shard'), n('relic'), n('log'), n('ruby'), n('memory')]).toEqual([1, 1, 1, 1, 2]);
    expect(L.triggers.filter((t) => t.kind === 'secret')).toHaveLength(1);
  });
  it('hints are short, and name no keys on a touch screen', () => {
    for (const t of L.triggers) if (t.text) {
      expect(t.text.length, t.id).toBeLessThanOrEqual(110);
      expect(t.touchText ?? t.text, t.id).not.toMatch(/\([A-Z]\)/);
    }
  });
  it('the road is crossed, up to the goal', async () => {
    const s = await sim(L);
    place(s, road.at - 0.5, road.top);
    expect(s.travelRoad(road)).toBe('crossed');
    const goal = L.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 6)).toBe(true);
  });
});

describe('Level 20 · snow that breaks and mends', () => {
  const L = ASCENDING_FRONTIER;
  it('who runs is across; who stops falls; and it mends for the next try', async () => {
    const s = await sim(L);
    place(s, 11.5);
    s.run(1, (p) => p.x > 16, 3);
    s.step(90);
    expect(s.pos.y).toBeLessThan(-1);
    expect(s.level.mech.platforms.isSolid('bridge-0')).toBe(false);
    place(s, 11.5);
    s.step(150);
    for (let i = 0; i < 5; i++) expect(s.level.mech.platforms.isSolid(`bridge-${i}`)).toBe(true);
    expect(s.run(1, (p) => p.x > 32, 6)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.6);
  });
  it('the falling stair leads to the plateau, and back over it to the look-out', async () => {
    for (const secret of [false, true]) {
      const s = await sim(L);
      place(s, 39);
      expect(up(s, 1.9, 42.6)).toBe(true);
      expect(up(s, 3.3, 45.9)).toBe(true);
      expect(up(s, 4.7, 48.8)).toBe(true);
      s.run(1, (p) => p.x > 49.6, 0.5);
      expect(up(s, 6.1, 53)).toBe(true);
      if (!secret) continue;
      s.goTo(53.6);
      s.lane(0);
      expect(up(s, 7.2, 51.9, -1)).toBe(true);
      expect(up(s, 9, 48, -1)).toBe(true);
      s.goTo(47, false, 3);
      expect(s.level.query(s.pos.x, s.pos.y, 'present', s.pos.z).secret?.id).toBe('secret-ledge');
    }
  });
  it('the snowfield carries only on its rock, and the flags of the Past show which', async () => {
    const s = await sim(L);
    place(s, 55.5, FIELD.top);
    const rowX = (i: number) => FIELD.x + FIELD.w * (i + 0.42);
    for (const [i, to] of [1, 0, 0, 1, 2, 2].entries()) {
      s.run(1, (p) => p.x > rowX(i), 4);
      s.step(8);
      expect(s.lane(to as 0 | 1 | 2), `row ${i}`).toBe(true);
    }
    expect(s.run(1, (p) => p.x > 73.5, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(FIELD.top + 0.6);
    place(s, 55.5, FIELD.top);
    s.lane(1);
    s.run(1, () => s.pos.y < FIELD.top - 2, 4);
    expect(s.pos.y).toBeLessThan(FIELD.top);
    const flags = L.decor.filter((d) => d.kind === 'flag' && d.presence === 'past' && d.x > FIELD.x && d.x < 73);
    flags.forEach((f, i) => expect(FIRM[i], `flag ${i}`).toContain(f.lane));
    look(s);
  });
});

describe('Level 21 · the second that stopped', () => {
  const L = FROZEN_TIMELINE;
  const at = (s: Sim, id: string) => s.level.mech.platforms.moverPosition(id)!;
  const wait = (s: Sim, until: () => boolean, seconds = 20) => { for (let i = 0; i < seconds * 60; i++) { if (until()) return true; s.step(); } return false; };

  it('the frozen stair, and the nest above it', async () => {
    const s = await sim(L);
    place(s, 14.6);
    expect(up(s, 1.7, 18.2)).toBe(true);
    expect(up(s, 3, 21.8)).toBe(true);
    expect(up(s, 4.2, 25.1)).toBe(true);
    s.goTo(25);
    expect(up(s, 5.4, 29)).toBe(true);
    s.lane(0);
    s.goTo(29);
    expect(up(s, 6.9, 31.2)).toBe(true);
    s.run(-1, (p) => p.x < 30.6, 0.4);
    expect(up(s, 8.6, 27.4, -1)).toBe(true);
    s.goTo(26.8, false, 2);
    expect(s.level.query(s.pos.x, s.pos.y, 'present', s.pos.z).secret?.id).toBe('secret-nest');
  });
  it('a boulder falls on only under his feet, stops at the end, and goes back when he has left', async () => {
    const s = await sim(L);
    place(s, 33.6, 4.8);
    s.step(120);
    expect(at(s, 'boulder-a').x).toBeCloseTo(36.5, 1);
    s.run(1, (p) => p.x > 36.4, 3);
    expect(wait(s, () => at(s, 'boulder-a').x > 43.4)).toBe(true);
    expect(s.pos.x).toBeGreaterThan(42);
    s.step(120);
    expect(at(s, 'boulder-a').x).toBeCloseTo(43.5, 1);
    s.run(1, (p) => p.x > 44.4, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 46.6, 48)).toBe(true);
    expect(wait(s, () => at(s, 'boulder-b').x > 53.9)).toBe(true);
    s.run(1, (p) => p.x > 54.8, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 56.4, 58)).toBe(true);
    expect(wait(s, () => Math.abs(at(s, 'boulder-a').x - 36.5) < 0.1)).toBe(true);
  });
  /** The whole run, with `late` seconds of standing about first and one stumble on the way. */
  const chase = async (late: number, stumble = 0) => {
    const s = await sim(L);
    place(s, 62);
    s.run(1, (p) => p.x > 68, 3);
    s.step(Math.round(late * 60));
    s.script.x = 1;
    const go = (x: number) => s.run(1, (p) => p.x >= x, 8);
    go(79.6); s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 83.2);
    go(85.5); s.lane(2); s.step(Math.round(stumble * 60)); go(105.9);
    go(106.8); s.lane(1); s.lane(0); go(126); go(130);
    return s;
  };
  it('who runs is safe, even after a stumble; who stays is caught; it stops at the arch', async () => {
    const good = await chase(0.5, 0.8);
    expect(good.caught).toBe(0);
    expect(good.pos.x).toBeGreaterThan(129);
    expect(good.pos.y).toBeGreaterThan(0.6);
    good.step(600);
    expect(good.level.avalanche!.state).toBe('spent');
    expect(good.caught).toBe(0);
    expect((await chase(6)).caught).toBeGreaterThan(0);
  });
  it('it is slower than he runs, does not wake in the Past, and passes over who waits there', async () => {
    expect(L.avalanche!.speed).toBeLessThan(6.2);
    const s = await sim(L);
    place(s, 62);
    s.step(240);
    expect(s.shift().ok).toBe(true);
    s.goTo(72);
    s.step(300);
    expect(s.level.avalanche!.state).toBe('hanging');
    expect(s.caught).toBe(0);
  });
});
