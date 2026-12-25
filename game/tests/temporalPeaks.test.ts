import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { ASCENDING_FRONTIER, FIELD, FIRM } from '../src/levels/data/ascendingFrontier';
import type { LevelDef } from '../src/levels/LevelData';
import type { RoadDef } from '../src/levels/road';
import type { Sim } from './helpers/sim';
import { look, place, sim } from './helpers/play';

/** Chapter 6: every obstacle crossed by Aaron alone with real physics. */
const up = (s: Sim, y: number, to: number, dir = 1) => s.jumpRun(dir, () => s.player.move.grounded && s.pos.y > y, to);

describe.each([[ASCENDING_FRONTIER, ROADS.l20]] as [LevelDef, RoadDef][])('$name', (L, road) => {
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
