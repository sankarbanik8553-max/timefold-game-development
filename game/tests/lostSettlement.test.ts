import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { LOST_SETTLEMENT as L } from '../src/levels/data/lostSettlement';
import type { Sim } from './helpers/sim';
import { look, place, shift, sim, types } from './helpers/play';

/** Level 15: found five times by Aaron alone, walking and climbing with real physics. */
const seek = (s: Sim) => {
  look(s);
  for (let i = 0; i < 40; i++) {
    const ev = s.level.mech.checkSeek(s.pos.x, s.pos.y, s.pos.z, s.time.era, s.echo.strength);
    if (ev.length) return types(ev);
    s.step();
  }
  return [];
};
const up = (s: Sim, y: number, to: number) => s.jumpRun(1, () => s.player.move.grounded && s.pos.y > y, to);

describe('Level 15 · The Lost Settlement', () => {
  it('holds a shard, relic, log, hidden place, a Ruby and two memories; what Mira says fits a phone', () => {
    const n = (k: string) => L.collectibles!.filter((c) => c.kind === k).length;
    expect([n('shard'), n('relic'), n('log'), n('ruby'), n('memory')]).toEqual([1, 1, 1, 1, 2]);
    for (const h of L.seek!.hides) expect(h.found.text.length).toBeLessThanOrEqual(95);
    expect(L.objectives.length).toBe(L.seek!.hides.length + 2);
    for (const t of L.triggers) if (t.text) {
      expect(t.text.length, t.id).toBeLessThanOrEqual(110);
      expect(t.touchText ?? t.text, t.id).not.toMatch(/\([A-Z]\)/);
    }
  });

  it('the whole game: five hiding places, each reached on foot, then the gate opens', async () => {
    const s = await sim(L);
    place(s, 9);
    // 1 behind the first house
    s.goTo(12.4);
    expect(seek(s)).toEqual([]); // not from the middle path
    s.lane(0);
    expect(seek(s)).toEqual(['lore']);
    // 2 on the roof, in the Past
    s.lane(1);
    s.goTo(14.4);
    shift(s);
    expect(up(s, 2, 16.2)).toBe(true);
    expect(up(s, 3.4, 18.8)).toBe(true);
    expect(up(s, 4.8, 22)).toBe(true);
    s.goTo(23.4, false, 3);
    expect(seek(s)).toEqual(['lore']);
    // the attic, while he is up here
    expect(up(s, 6, 26.6)).toBe(true);
    shift(s); // the roof is gone in the Present: he climbs down the front
    place(s, 28.2);
    // over the brook
    const solid = (id: string) => s.level.mech.platforms.isSolid(id);
    const wait = (id: string) => { for (let i = 0; i < 600 && solid(id); i++) s.step(); for (let i = 0; i < 600 && !solid(id); i++) s.step(); };
    wait('brook-1');
    s.run(1, (p) => p.x > 28.7, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 30, 30.9)).toBe(true);
    for (let i = 0; i < 200 && !solid('brook-2'); i++) s.step();
    s.run(1, (p) => p.x > 31.8, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 33, 33.8)).toBe(true);
    s.run(1, (p) => p.x > 34.5, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 36, 36.8)).toBe(true);
    // 3 in front of the well
    s.goTo(40.4);
    s.lane(2);
    expect(seek(s)).toEqual(['lore']);
    // 4 inside the wall
    s.lane(1);
    s.goTo(49.6);
    s.step(60 * 14);
    s.lane(0);
    expect(s.pos.z).toBeGreaterThan(-1);
    look(s);
    s.lane(0);
    expect(seek(s)).toEqual(['lore']);
    // 5 past the carts, up to the market roof
    s.lane(1);
    s.goTo(54);
    s.lane(2);
    s.run(1, (p) => p.x > 57.6, 3); s.step(6);
    s.lane(0);
    s.run(1, (p) => p.x > 61, 3); s.step(6);
    s.lane(1);
    const lift = () => s.level.mech.platforms.moverPosition('market-lift')!.y;
    for (let i = 0; i < 900 && lift() > 0.05; i++) s.step();
    s.goTo(64, false, 3, 0);
    for (let i = 0; i < 900 && lift() < 4.7; i++) s.step();
    expect(s.level.mech.isDoorOpen('village-gate')).toBe(false);
    expect(s.run(1, (p) => p.x > 67.4, 3, true)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(5);
    expect(seek(s)).toEqual(['lore', 'doorOpened']);
    s.run(1, (p) => p.y < 1, 4);
    expect(s.run(1, (p) => p.x > 76, 4)).toBe(true);
  });

  it('a found child stays found after loading the save', async () => {
    const s = await sim(L);
    s.level.mech.restore({ used: ['mira:0', 'mira:1'], solved: [] });
    expect(s.level.mech.found).toBe(2);
    s.level.mech.restore({ used: [0, 1, 2, 3, 4].map((k) => `mira:${k}`), solved: [] });
    expect(s.level.mech.isDoorOpen('village-gate')).toBe(true);
  });

  it('Aaron crosses the road to the bell', async () => {
    const s = await sim(L);
    place(s, ROADS.l15.at - 0.5);
    expect(s.travelRoad(ROADS.l15)).toBe('crossed');
    const goal = L.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 6)).toBe(true);
  });
});
