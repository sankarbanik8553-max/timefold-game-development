import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { PRISM_ROAD } from '../src/levels/data/prismRoad';
import { STILLPOINT } from '../src/levels/data/stillpointLaboratory';
import { ENEMIES } from '../src/enemies/EnemyRegistry';
import { encountersForLevel, PRISM_ROAD_CROSSING } from '../src/levels/data/encounters';
import { validateEncounter } from '../src/combat/EncounterManager';
import { dirBetween, traceBeam, MAX_RANGE, MAX_TURNS } from '../src/puzzles/LightBeam';
import type { LevelDef } from '../src/levels/LevelData';
import type { MechEvent } from '../src/levels/Mechanisms';
import type { CharacterId } from '../src/config/characters';

/**
 * Chapter 3: the light-beam rules, and a headless playthrough of every mandatory obstacle
 * with real physics — Aaron alone, plus each companion alternative (spec §8 rule 8).
 */
const STAND = 0.82;

async function sim(def: LevelDef, solved: string[] = []): Promise<Sim> {
  const s = await Sim.create(def);
  s.level.mech.restore(solved.length ? { used: [], solved } : null);
  s.level.mech.platforms.reset();
  s.level.mech.takePending();
  s.echo.unlocked = true;
  return s;
}
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}
const as = (s: Sim, c: CharacterId) => s.player.setCharacter(c);
const types = (ev: MechEvent[]) => ev.map((e) => e.type);
/** Time Shift, including what the light does because of it. */
function shift(s: Sim): MechEvent[] {
  for (let i = 0; i < 200; i++) {
    if (s.shift().ok) return s.level.mech.takePending();
    s.step();
  }
  throw new Error('Time Shift never became possible');
}

describe('Light beams (pure rules)', () => {
  const at = (id: string, x: number, y: number) => ({ id, x, y });
  it('runs straight to a receiver, and stops at rock before it', () => {
    expect(traceBeam({ x: 0, y: 0 }, 'right', [], [at('r', 5, 0)], []).hit).toBe('r');
    const t = traceBeam({ x: 0, y: 0 }, 'right', [], [at('r', 5, 0)], [{ x: 3, y: 0, w: 1, h: 1 }]);
    expect(t.hit).toBeNull();
    expect(t.points[1]).toEqual({ x: 2.5, y: 0 });
  });
  it('turns at a prism the way the prism points', () => {
    const t = traceBeam({ x: 0, y: 0 }, 'right', [{ ...at('p', 4, 0), dir: 'up' }], [at('r', 4, 6)], []);
    expect(t).toMatchObject({ via: ['p'], hit: 'r' });
  });
  it('misses what is off its line or behind it, and fades at its range', () => {
    const t = traceBeam({ x: 0, y: 0 }, 'right', [], [at('a', 5, 1), at('b', -3, 0)], [{ x: -2, y: 0, w: 1, h: 1 }]);
    expect(t.hit).toBeNull();
    expect(t.points[1].x).toBe(MAX_RANGE);
  });
  it('ends when two prisms face each other', () => {
    const t = traceBeam({ x: 0, y: 0 }, 'right', [{ ...at('a', 2, 0), dir: 'right' }, { ...at('b', 4, 0), dir: 'left' }], [], []);
    expect(t.hit).toBeNull();
    expect(t.via.length).toBeLessThanOrEqual(MAX_TURNS);
  });
  it('dirBetween names the four directions only', () => {
    expect(dirBetween({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe('right');
    expect(dirBetween({ x: 0, y: 5 }, { x: 0, y: 0 })).toBe('down');
    expect(dirBetween({ x: 0, y: 0 }, { x: 3, y: 3 })).toBeNull();
  });
});

describe('Chapter 3 level data', () => {
  it('no beam is solved before the player touches anything, in either age', async () => {
    for (const def of [PRISM_ROAD, STILLPOINT]) {
      const s = await sim(def);
      expect(s.level.mech.beams.solvedIds()).toEqual([]);
      expect(shift(s)).toEqual([]);
      expect(s.level.mech.beams.solvedIds()).toEqual([]);
    }
  });
  it('each level holds one shard, relic, log and hidden place, and two memories', () => {
    for (const def of [PRISM_ROAD, STILLPOINT]) {
      const n = (k: string) => def.collectibles!.filter((c) => c.kind === k).length;
      expect([n('shard'), n('relic'), n('log'), n('memory')]).toEqual([1, 1, 1, 2]);
      expect(def.triggers.filter((t) => t.kind === 'secret')).toHaveLength(1);
    }
  });
  it('recruits nobody: Nyra joins in Chapter 4', () => {
    for (const def of [PRISM_ROAD, STILLPOINT]) expect(def.interactables!.some((i) => i.kind === 'recruit')).toBe(false);
  });
});

describe('Level 7 · The Prism Road', () => {
  const L = PRISM_ROAD;

  it('one turn of the first prism opens the light door', async () => {
    const s = await sim(L);
    place(s, 15);
    s.run(1, () => false, 1.2);
    expect(s.pos.x).toBeLessThan(17.6); // the door holds
    place(s, 9);
    expect(types(s.interact())).toEqual(['turned', 'charged', 'doorOpened']);
    expect(s.level.mech.isDoorOpen('light-door')).toBe(true);
    // settled light can't be broken again
    expect(types(s.interact())).toEqual(['info']);
    expect(s.run(1, (q) => q.x > 20, 3)).toBe(true);
  });

  it('Aaron rides the floating rock over the broken road', async () => {
    const s = await sim(L);
    place(s, 21.2);
    const rock = () => s.level.mech.platforms.moverPosition('road-rock')!;
    for (let i = 0; i < 700 && !(Math.abs(rock().x - 23.6) < 0.05); i++) s.step();
    s.run(1, (p) => p.x > 23, 1);
    for (let i = 0; i < 700 && rock().x < 30.3; i++) s.step();
    expect(s.run(1, (p) => p.x > 33 && s.player.move.grounded, 2)).toBe(true);
  });

  it('Aerin grows a root bridge over the broken road', async () => {
    const s = await sim(L);
    as(s, 'aerin');
    place(s, 21.3);
    expect(types(s.interact())).toEqual(['grown']);
    s.step(5);
    expect(s.run(1, (q) => q.x > 33, 3)).toBe(true);
  });

  it('the crystal wall: light over it, Aaron through it in the Past, solved in the Present', async () => {
    const s = await sim(L);
    place(s, 43);
    s.run(1, () => false, 1.2);
    expect(s.pos.x).toBeLessThan(45.2); // crystal in the Present
    place(s, 40);
    expect(types(s.interact())).toEqual(['turned']);
    expect(shift(s)).toEqual([]);
    expect(s.level.mech.beams.all.find((b) => b.def.id === 'beam-wall')!.trace.points).toEqual([]); // no lamp yet
    expect(s.run(1, (q) => q.x > 52, 4)).toBe(true);
    s.settle();
    expect(shift(s)).toEqual([]);
    expect(types(s.interact())).toEqual(['turned']);
    expect(types(s.interact())).toEqual(['turned', 'charged', 'doorOpened']);
    expect(s.run(1, (q) => q.x > 58, 3)).toBe(true);
  });

  it('the light can also be freed by the shift itself', async () => {
    const s = await sim(L);
    place(s, 40);
    s.interact();
    shift(s);
    place(s, 52);
    s.interact();
    s.interact();
    expect(s.level.mech.isDoorOpen('wall-door')).toBe(false);
    expect(types(shift(s))).toEqual(['charged', 'doorOpened']);
  });

  it('the hanging stones: whole in the Past', async () => {
    const s = await sim(L);
    place(s, 58.6);
    shift(s);
    expect(s.run(1, (q) => q.x > 71.5 && s.player.move.grounded, 6, true)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the hanging stones: Kael holds them in the Present', async () => {
    const s = await sim(L);
    as(s, 'kael');
    place(s, 59);
    expect(s.field.toggle().ok).toBe(true);
    expect(s.run(1, (q) => q.x > 71.5 && s.player.move.grounded, 6, true)).toBe(true);
    expect(s.time.era).toBe('present');
  });

  it('Echo Sight steps lead to the Lamplighter\'s Rest (secret + relic)', async () => {
    const s = await sim(L);
    place(s, 88.8);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 90.1)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 92.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 95.8)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-rest');
    s.goTo(97.4);
    expect(types(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0))).toContain('collected');
  });

  it('runs on to the goal', async () => {
    const s = await sim(L);
    place(s, 72);
    expect(s.travelRoad(ROADS.l7)).toBe('crossed');
    expect(s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 8)).toBe(true);
  });

  it('the open-road fight: all three basic enemies, holds the road, no mechanism in the arena', () => {
    const e = PRISM_ROAD_CROSSING;
    expect(validateEncounter(e, L)).toEqual([]);
    expect(new Set(e.spawns.map((s) => s.enemy))).toEqual(new Set(Object.values(ENEMIES).filter((c) => c.tier === 'basic').map((c) => c.id)));
    expect(e.required).toBe(true);
    expect(e.reward.kind).toBe('upgrade');
    const inside = (x: number) => x > e.arena.minX && x < e.arena.maxX;
    expect(L.interactables!.filter((i) => inside(i.x))).toEqual([]);
    expect(L.doors!.filter((d) => inside(d.x))).toEqual([]);
  });
});

describe('Level 8 · The Stillpoint (chapter finale)', () => {
  const L = STILLPOINT;

  it('ends Chapter 3 and teaches both advanced enemies first; every fight is after the last door', () => {
    expect(L.chapterEnding?.text).toContain('Chapter 4');
    const fights = encountersForLevel(L.id);
    expect(fights.slice(0, 2).flatMap((e) => e.spawns).every((s) => ENEMIES[s.enemy].tier === 'advanced')).toBe(true);
    expect(fights.every((e) => e.arena.minX > L.doors!.find((d) => d.id === 'last-door')!.x)).toBe(true);
  });

  it('the light bridge: up, over in the Past, and down to the receiver', async () => {
    const s = await sim(L);
    place(s, 6);
    expect(types(s.interact())).toEqual(['turned']); // up, against the hanging crystal
    expect(s.run(1, (q) => q.x > 10.4, 4, true)).toBe(true); // over the boulder
    s.settle();
    s.goTo(11.2);
    expect(types(s.interact())).toEqual(['turned']);
    expect(s.level.mech.isSolved('beam-bridge')).toBe(false);
    expect(types(shift(s))).toEqual(['charged']);
    s.step(5);
    expect(s.level.mech.beams.bridgeSolid('beam-bridge')).toBe(true);
    expect(s.run(1, (q) => q.x > 25, 3)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('without light there is no bridge', async () => {
    const s = await sim(L);
    place(s, 13);
    expect(s.run(1, (q) => q.x > 24 && q.y > 0.5, 3, true)).toBe(false);
  });

  it('Aerin grows a root bridge instead', async () => {
    const s = await sim(L);
    as(s, 'aerin');
    place(s, 13.4);
    expect(types(s.interact())).toEqual(['grown']);
    s.step(5);
    expect(s.run(1, (q) => q.x > 25, 3)).toBe(true);
  });

  it('the gallery: lift up, turn the light down, then right', async () => {
    const s = await sim(L);
    place(s, 45);
    s.run(1, () => false, 0.8);
    expect(s.pos.x).toBeLessThan(45.6);
    s.level.mech.platforms.reset();
    s.player.teleport(33, STAND);
    for (let i = 0; i < 100; i++) {
      s.step();
      if (s.pos.y > 5.5 + STAND) break;
    }
    expect(s.run(1, (q) => q.x > 35.6 && s.player.move.grounded && q.y > 6, 2)).toBe(true);
    s.settle();
    expect(s.level.mech.nearest(s.pos.x, s.pos.y)?.id).toBe('p-high');
    expect(types(s.interact())).toEqual(['turned']);
    expect(s.run(1, (q) => q.x > 37.6 && q.y < 1.2, 3)).toBe(true);
    s.goTo(37.6);
    expect(types(s.interact())).toEqual(['turned', 'charged', 'doorOpened']);
    expect(s.run(1, (q) => q.x > 48, 3)).toBe(true);
  });

  /** From the third stone: wait for the drifting rock, ride it, step off. */
  function rideRock(s: Sim): boolean {
    const rock = () => s.level.mech.platforms.moverPosition('span-rock')!;
    for (let i = 0; i < 700 && !(Math.abs(rock().x - 60.2) < 0.05); i++) s.step();
    s.run(1, (p) => p.x > 60, 1);
    for (let i = 0; i < 700 && rock().x < 64.7; i++) s.step();
    return s.run(1, (p) => p.x > 67 && s.player.move.grounded, 2);
  }

  it('the broken span: Aaron crosses in the Past and rides the rock', async () => {
    const s = await sim(L);
    place(s, 48.5);
    shift(s);
    s.goTo(57.8);
    expect(s.player.move.grounded).toBe(true);
    expect(rideRock(s)).toBe(true);
  });

  it('the broken span: Aerin grows the long root', async () => {
    const s = await sim(L);
    as(s, 'aerin');
    place(s, 49.3);
    expect(types(s.interact())).toEqual(['grown']);
    s.step(5);
    expect(s.run(1, (q) => q.x > 67, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the Stillpoint chamber: one lamp in each age, and the door needs both', async () => {
    const s = await sim(L);
    place(s, 78);
    expect(types(s.interact())).toEqual(['turned']);
    const first = s.interact();
    expect(first).toEqual([{ type: 'turned', id: 'p-present' }, expect.objectContaining({ type: 'charged', waiting: true })]);
    expect(s.level.mech.isDoorOpen('last-door')).toBe(false);
    s.goTo(72);
    s.interact();
    s.goTo(83);
    s.interact();
    expect(types(s.interact())).toEqual(['turned']);
    expect(types(shift(s))).toEqual(['charged', 'doorOpened']);
    expect(s.run(1, (q) => q.x > 92, 4)).toBe(true);
  });

  it('either lamp may be lit first', async () => {
    const s = await sim(L);
    shift(s);
    for (const [x, turns] of [[72, 1], [83, 2]]) { place(s, x); for (let i = 0; i < turns; i++) s.interact(); }
    expect(s.level.mech.beams.solvedIds()).toEqual(['beam-past']);
    shift(s);
    place(s, 78);
    s.interact();
    expect(types(s.interact())).toEqual(['turned', 'charged', 'doorOpened']);
  });

  it('charged lights are saved and restored, one at a time', async () => {
    const s = await sim(L, ['beam-bridge', 'beam-past']);
    const m = s.level.mech;
    expect(m.beams.bridgeSolid('beam-bridge')).toBe(true);
    expect(m.isDoorOpen('last-door')).toBe(false);
    expect(m.beams.facing('p-past')).toBe('up'); // prisms stand as they were left
    expect(m.getState().solved.sort()).toEqual(['beam-bridge', 'beam-past']);
    m.restore({ used: [], solved: ['beam-past', 'beam-present', 'beam-gallery'] });
    expect(m.isDoorOpen('last-door')).toBe(true);
    expect(m.isDoorOpen('gallery-door')).toBe(true);
    m.restore(null);
    expect(m.isDoorOpen('last-door')).toBe(false);
    expect(m.beams.solvedIds()).toEqual([]);
  });

  it('Echo Sight steps lead to the Sealed Office (secret + relic)', async () => {
    const s = await sim(L);
    place(s, 93.8);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 95.1)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 97.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 100.8)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-office');
    s.goTo(102.4);
    expect(types(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0))).toContain('collected');
  });

  it('reaches the goal', async () => {
    const s = await sim(L);
    place(s, 92);
    expect(s.travelRoad(ROADS.l8)).toBe('crossed');
    expect(s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 11)).toBe(true);
  });
});

describe('Clear view', () => {
  it('Chapter 3 hints stay short enough for a phone (three lines at most)', () => {
    const texts = [PRISM_ROAD, STILLPOINT].flatMap((d) => d.triggers.flatMap((t) => [t.text, t.touchText])).concat(PRISM_ROAD_CROSSING.hint!.touch);
    for (const t of texts) if (t) expect(t.length, t).toBeLessThanOrEqual(110);
  });
});
