import { describe, expect, it } from 'vitest';
// @ts-expect-error -- the project has no Node typings; Vitest runs in Node
import { readFileSync } from 'node:fs';
import { ROOTWAY } from '../src/levels/data/rootway';
import { SUNKEN_LIBRARY } from '../src/levels/data/sunkenLibrary';
import { ROADS } from '../src/levels/data/roads';
import { FUTURE_HEROES, futureHeroText } from '../src/config/futureHeroes';
import type { LevelDef } from '../src/levels/LevelData';
import type { RoadDef } from '../src/levels/road';
import type { Sim } from './helpers/sim';
import { look, place, shift, sim } from './helpers/play';

/** Levels added behind the old ones (docs/MORE_LEVELS.md): each obstacle crossed by Aaron alone, with real physics. */
const up = (s: Sim, y: number, to: number, dir = 1) => s.jumpRun(dir, () => s.player.move.grounded && s.pos.y > y, to);
const stuck = (s: Sim, x: number) => { s.run(1, () => false, 1.2); return s.pos.x < x; };

describe.each([[ROOTWAY, ROADS.rootway], [SUNKEN_LIBRARY, ROADS.library]] as [LevelDef, RoadDef][])('$name', (L, road) => {
  it('holds a shard, relic, log, two memories and a hidden place', () => {
    const n = (k: string) => L.collectibles!.filter((c) => c.kind === k).length;
    expect([n('shard'), n('relic'), n('log'), n('memory')]).toEqual([1, 1, 1, 2]);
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

describe('The Rootway', () => {
  const L = ROOTWAY;
  it('between the trunks: one open path each time, and thorns that did not grow in the Past', async () => {
    const s = await sim(L);
    place(s, 6);
    expect(stuck(s, 9)).toBe(true);
    s.lane(0);
    s.goTo(12);
    expect(stuck(s, 14)).toBe(true);
    s.lane(2);
    s.goTo(17.4);
    s.lane(1);
    expect(stuck(s, 20)).toBe(true);
    s.goTo(17.8);
    shift(s);
    expect(s.time.era).toBe('past');
    expect(s.goTo(22.4)).toBe(true);
  });
  it('over the ravine: the giant of today, then the bridge of long ago', async () => {
    const s = await sim(L);
    place(s, 22.4);
    expect(s.run(1, (p) => p.x > 34.6, 6)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.6);
    expect(stuck(s, 36.6)).toBe(true);
    s.goTo(34.6);
    shift(s);
    expect(s.run(1, (p) => p.x > 45.2, 6)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.6);
  });
  it('the root stair up into the hollow tree, and down behind it', async () => {
    const s = await sim(L);
    place(s, 45.4);
    expect(up(s, 1.8, 48)).toBe(true);
    expect(up(s, 3.1, 51)).toBe(true);
    expect(up(s, 4.4, 54)).toBe(true);
    expect(s.run(1, (p) => p.x > 66.8, 6)).toBe(true);
    expect(s.pos.y).toBeLessThan(1.2);
  });
  it('the lantern nest: only a step that Echo Sight shows leads up to it', async () => {
    for (const seen of [false, true]) {
      const s = await sim(L);
      place(s, 58.4, 3.8);
      s.lane(0);
      if (seen) look(s);
      const step = up(s, 5.4, 61.7);
      expect(step).toBe(seen);
      if (seen) { expect(up(s, 6.9, 64.6)).toBe(true); expect(s.pos.y).toBeGreaterThan(6.9); }
    }
  });
  it('the way stones: walked in the order of the lantern bearer the door opens, in the order of the road it does not', async () => {
    for (const [order, opens] of [[[70, 73.5, 77], false], [[73.5, 77, 70], true]] as [number[], boolean][]) {
      const s = await sim(L);
      place(s, 68);
      for (const x of order) { s.goTo(x); s.interact(); }
      s.step(60);
      expect(s.run(1, (p) => p.x > 82.6, 6)).toBe(opens);
    }
  });
});

describe('The Sunken Library', () => {
  const L = SUNKEN_LIBRARY;
  it('the shelves: the third row lets nobody through in the Present, and one shelf was never there', async () => {
    const s = await sim(L);
    place(s, 6);
    expect(stuck(s, 10)).toBe(true);
    s.lane(2);
    s.goTo(13);
    expect(stuck(s, 16)).toBe(true);
    s.lane(0);
    s.goTo(19);
    for (const l of [0, 1, 2] as const) { s.lane(l); s.goTo(19); expect(stuck(s, 22), `path ${l}`).toBe(true); s.goTo(19); }
    s.lane(1);
    shift(s);
    expect(s.goTo(25.4)).toBe(true);
    s.goTo(26.8);
    for (const l of [0, 1] as const) { s.lane(l); expect(stuck(s, 29), `path ${l}`).toBe(true); s.goTo(26.8); }
    s.lane(2);
    look(s);
    expect(s.run(1, (p) => p.x > 31, 4)).toBe(true);
  });
  it('the barge waits, and carries whoever stands on it over the water', async () => {
    const s = await sim(L);
    place(s, 35.4);
    const barge = () => s.level.mech.platforms.moverPosition('barge')!.x;
    const at = barge();
    s.step(300);
    expect(barge()).toBeCloseTo(at, 1);
    s.goTo(38.3);
    for (let i = 0; i < 1200 && barge() < 47.3; i++) s.step();
    expect(s.run(1, (p) => p.x > 51, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.6);
  });
  it('the catalogue: one mark in any age, one in the Past, one in the Present', async () => {
    const s = await sim(L);
    place(s, 53);
    s.goTo(59); s.interact();
    shift(s);
    s.goTo(62.6); s.interact();
    s.goTo(55.6); s.interact(); // not carved yet
    expect(stuck(s, 60) || !s.run(1, (p) => p.x > 67.4, 5)).toBe(true);
    s.goTo(55.6);
    shift(s);
    s.interact();
    s.step(60);
    expect(s.run(1, (p) => p.x > 67.4, 6)).toBe(true);
  });
  it('the gallery of paused minutes is whole in the Past', async () => {
    const s = await sim(L);
    place(s, 70);
    shift(s);
    expect(s.run(1, (p) => p.x > 82, 6)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.6);
  });
  it('the reading nook: two steps that only Echo Sight shows', async () => {
    const s = await sim(L);
    place(s, 81.8);
    s.lane(0);
    look(s);
    expect(up(s, 1.9, 83.4)).toBe(true);
    expect(up(s, 3.2, 85.8)).toBe(true);
    expect(up(s, 4.6, 88.6)).toBe(true);
  });
});

describe('Heroes that are not in the levels yet', () => {
  it('are the same as in the lobby, and say so', () => {
    const reg = readFileSync('../website/src/characters/CharacterRegistry.ts', 'utf8');
    for (const h of FUTURE_HEROES) {
      expect(reg).toContain(`id: '${h.id}', name: '${h.name}', title: '${h.title}'`);
      expect(reg).toMatch(new RegExp(`id: '${h.id}'.*recruitment: \\{ kind: ${h.rubies === null ? "'story'" : `'ruby', cost: ${h.rubies}`}`));
      for (const a of h.abilities) expect(reg).toContain(`name: '${a}'`);
      expect(futureHeroText(h, false)).toMatch(/Not playable in the levels yet/);
      expect(readFileSync(`public/ui/heroes/${h.id}-face.webp`).length).toBeGreaterThan(1000);
    }
  });
});
