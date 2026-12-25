import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { doorAt, MEMORY_LABYRINTH, ROOMS, TRUE_DOOR } from '../src/levels/data/memoryLabyrinth';
import { SHATTERED_OBSERVATORY } from '../src/levels/data/shatteredObservatory';
import { GATES, HEART_OF_ECHOES } from '../src/levels/data/heartOfEchoes';
import { Rhythm } from '../src/time/Rhythm';
import type { LevelDef } from '../src/levels/LevelData';
import type { RoadDef } from '../src/levels/road';
import type { Sim } from './helpers/sim';
import { look, place, shift, sim, types } from './helpers/play';

/** Levels 16–18: every obstacle crossed by Aaron alone with real physics. */
const up = (s: Sim, y: number, to: number, dir = 1) => s.jumpRun(dir, () => s.player.move.grounded && s.pos.y > y, to);
const wait = (s: Sim, until: () => boolean, seconds = 40) => { for (let i = 0; i < seconds * 60; i++) { if (until()) return true; s.step(); } return false; };

describe.each([[MEMORY_LABYRINTH, ROADS.l16], [SHATTERED_OBSERVATORY, ROADS.l17], [HEART_OF_ECHOES, ROADS.l18]] as [LevelDef, RoadDef][])('$name', (L, road) => {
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

describe('Level 16 · the labyrinth', () => {
  const L = MEMORY_LABYRINTH;
  it('in the first three rooms the true door leads on and the others lead back', async () => {
    const s = await sim(L);
    for (const k of [0, 1, 2]) for (const lane of [0, 1, 2] as const) {
      place(s, doorAt(k) - 3);
      expect(s.lane(lane)).toBe(true);
      s.run(1, (p) => p.x > doorAt(k) + 1.5 || p.x < doorAt(k) - 6, 3);
      if (lane === TRUE_DOOR[k]) expect(s.pos.x, `room ${k + 1}`).toBeGreaterThan(doorAt(k) + 1);
      else expect(s.pos.x, `room ${k + 1} path ${lane}`).toBeLessThan(ROOMS[k] + 3);
    }
  });
  it('the clue of each room points at its true door', () => {
    const gates = L.decor.filter((d) => d.kind === 'gateway');
    expect(gates.filter((g) => g.x === doorAt(0) && g.dark).map((g) => g.lane)).toEqual([TRUE_DOOR[0]]);
    expect(gates.filter((g) => g.x === doorAt(1) && g.presence === 'present').map((g) => g.lane)).toEqual([TRUE_DOOR[1]]);
    const signs = L.echoes!.filter((e) => e.kind === 'symbol' && e.x === doorAt(2)).flatMap((e) => e.lanes!);
    expect([0, 1, 2].filter((l) => !signs.includes(l as 0))).toEqual([TRUE_DOOR[2]]);
  });
  it('the last room: all doors lead back, the way goes over them', async () => {
    const s = await sim(L);
    for (const lane of [0, 1, 2] as const) {
      place(s, doorAt(3) - 3);
      s.lane(lane);
      s.run(1, (p) => p.x < doorAt(3) - 6, 2);
      expect(s.pos.x).toBeLessThan(ROOMS[3] + 3);
    }
    place(s, ROOMS[3] + 9.9);
    look(s);
    expect(up(s, 2, ROOMS[3] + 10.5)).toBe(true);
    expect(up(s, 3.4, ROOMS[3] + 12.6)).toBe(true);
    s.run(1, (p) => p.x > ROOMS[3] + 13.3, 1);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > doorAt(3) + 0.8)).toBe(true);
    expect(s.pos.x).toBeGreaterThan(doorAt(3) + 0.8);
  });
  it('who turns round at the start finds the room before the first', async () => {
    const s = await sim(L);
    place(s, 0);
    s.run(-1, () => false, 1.5);
    expect(s.pos.x).toBeGreaterThan(-4);
    look(s);
    expect(s.run(-1, (p) => p.x < -9, 3)).toBe(true);
  });
});

describe('Level 17 · the wheels', () => {
  const L = SHATTERED_OBSERVATORY;
  const seat = (s: Sim, id: string, k: number) => s.level.mech.platforms.moverPosition(`${id}-${k}`)!;
  const near = (s: Sim, id: string, x: number, y: number) => [0, 1, 2, 3].find((k) => Math.hypot(seat(s, id, k).x - x, seat(s, id, k).y - y) < 0.35);

  it('the great wheel carries him over the deep, and early off it to the observer\'s seat', async () => {
    const s = await sim(L);
    for (const early of [false, true]) {
      place(s, 17);
      let k: number | undefined;
      expect(wait(s, () => (k = near(s, 'wheel', 20.1, 0.4)) !== undefined)).toBe(true);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 19, 20.1)).toBe(true);
      const mine = () => seat(s, 'wheel', k!);
      if (early) {
        expect(wait(s, () => mine().x > 30.4 && mine().y > 0)).toBe(true);
        expect(up(s, 5.4, 34.6)).toBe(true);
        continue;
      }
      expect(wait(s, () => mine().y > 5.5)).toBe(true);
      expect(s.pos.y).toBeGreaterThan(5.8);
      expect(wait(s, () => mine().x > 31.7)).toBe(true);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 34, 35)).toBe(true);
      expect(s.pos.y).toBeGreaterThan(0.6);
    }
  });

  it('the star map: low, high, middle, with the second wheel between them', async () => {
    const s = await sim(L);
    place(s, 39.6);
    expect(types(s.interact())).toEqual(['stone']);
    s.goTo(42.2);
    let k: number | undefined;
    expect(wait(s, () => (k = near(s, 'dial', 46, 0.8)) !== undefined)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 44.4, 45.8)).toBe(true);
    expect(wait(s, () => seat(s, 'dial', k!).x > 53.2 && seat(s, 'dial', k!).y > 4)).toBe(true);
    expect(up(s, 8.8, 57.8)).toBe(true);
    s.goTo(58.4, false, 3);
    expect(types(s.interact())).toEqual(['stone']);
    s.run(1, (p) => p.y < 1.2, 4); // down on the far side of the wheel
    s.goTo(57.8);
    expect(wait(s, () => (k = near(s, 'dial', 54.2, 1)) !== undefined)).toBe(true);
    s.run(-1, (p) => p.x < 57.4, 1);
    expect(s.jumpRun(-1, () => s.player.move.grounded && s.pos.x < 55.4, 54)).toBe(true);
    expect(wait(s, () => seat(s, 'dial', k!).x < 45 && seat(s, 'dial', k!).y > 4)).toBe(true);
    expect(up(s, 5.2, 41.6, -1)).toBe(true);
    s.goTo(41, false, 3);
    expect(types(s.interact())).toEqual(['stone', 'doorOpened']);
  });
});

describe('Level 18 · the beat', () => {
  const L = HEART_OF_ECHOES;
  it('turns on time, warns with three ticks, and gives the Present back outside', () => {
    const r = new Rhythm(L.rhythm!);
    const flips: string[] = [];
    let ticks = 0;
    for (let i = 0; i < 60 * 15 + 2; i++) { const b = r.update(1 / 60, 20); if (b.flip) flips.push(b.flip); if (b.tick) ticks++; }
    expect(flips).toEqual(['past', 'present', 'past']);
    expect(ticks).toBe(9);
    expect(r.update(1 / 60, 70).flip).toBe('present');
    expect(r.update(1 / 60, 70).flip).toBeNull();
  });
  it('the breathing road: wait on what stands, go when the beat has turned', async () => {
    const s = await sim(L);
    place(s, 13);
    s.goTo(15.4);
    for (const [from, over, to, era] of [[15.8, 18.6, 22.4, 'past'], [23.5, 26.2, 30, 'present'], [31.1, 33.8, 37.6, 'past'], [38.7, 41.4, 45.2, 'present']] as const) {
      wait(s, () => s.time.era !== era);
      expect(wait(s, () => s.time.era === era)).toBe(true);
      s.run(1, (p) => p.x > from - 0.2, 1);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > over - 1.2, over - 0.4), `to ${over}`).toBe(true);
      s.run(1, (p) => p.x > over + 0.9, 1);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > to - 1.4, to - 0.2), `to ${to}`).toBe(true);
      expect(s.pos.y).toBeGreaterThan(0.5);
    }
  });
  it('the three gates: in each age one path is open', async () => {
    const s = await sim(L);
    for (const x of GATES) for (const era of ['past', 'present'] as const) {
      const shut = L.blocks.filter((b) => b.x === x && b.presence === era).flatMap((b) => b.lanes!);
      expect(shut.length).toBeLessThan(3);
      place(s, x - 2);
      s.lane(([0, 1, 2] as const).find((l) => !shut.includes(l))!);
      wait(s, () => s.time.era !== era);
      expect(wait(s, () => s.time.era === era)).toBe(true);
      expect(s.run(1, (p) => p.x > x + 1.2, 3)).toBe(true);
    }
    s.run(1, (p) => p.x > 66, 4);
  });
  it('the place between two ticks can be reached', async () => {
    const s = await sim(L);
    place(s, 36.6);
    look(s);
    expect(up(s, 2.4, 35.6, -1)).toBe(true);
    expect(up(s, 4.2, 37.6)).toBe(true);
  });
  void shift;
});
