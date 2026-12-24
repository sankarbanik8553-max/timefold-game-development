import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { GEAR_STREET } from '../src/levels/data/gearStreet';
import { WORKSHOP } from '../src/levels/data/workshop';
import { WARDENS_WORKS } from '../src/levels/data/wardensWorks';
import type { LevelDef } from '../src/levels/LevelData';
import type { MechEvent } from '../src/levels/Mechanisms';
import { CHARACTERS, type CharacterId } from '../src/config/characters';

/**
 * Chapter 4 (Levels 9–11): a headless playthrough of every mandatory obstacle with real
 * physics — Aaron alone, plus each companion's alternative (spec §8 rule 8).
 */
const STAND = 0.82;
const LEVELS = [GEAR_STREET, WORKSHOP, WARDENS_WORKS];

async function sim(def: LevelDef, state: { used?: string[]; solved?: string[] } = {}): Promise<Sim> {
  const s = await Sim.create(def);
  s.level.mech.restore({ used: state.used ?? [], solved: state.solved ?? [] });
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
function shift(s: Sim): MechEvent[] {
  for (let i = 0; i < 200; i++) {
    if (s.shift().ok) return s.level.mech.takePending();
    s.step();
  }
  throw new Error('Time Shift never became possible');
}
const open = (s: Sim, id: string) => s.level.mech.isDoorOpen(id);
/** Ride a lift up from the ground at its left, then walk off onto its ledge. */
function rideLift(s: Sim, id: string, x: number, ledge: number): boolean {
  const lift = () => s.level.mech.platforms.moverPosition(id)!;
  s.goTo(x - 1.9);
  for (let i = 0; i < 900 && lift().y > 0; i++) s.step();
  s.goTo(x - 0.1, false, 3, 5);
  for (let i = 0; i < 900 && lift().y < 5.8; i++) s.step();
  return s.run(1, (p) => p.x > ledge && p.y > 6, 3);
}

describe('Chapter 4 level data', () => {
  it('each level holds one shard, relic, log and hidden place, and two memories', () => {
    for (const def of LEVELS) {
      const n = (k: string) => def.collectibles!.filter((c) => c.kind === k).length;
      expect([n('shard'), n('relic'), n('log'), n('memory')]).toEqual([1, 1, 1, 2]);
      expect(def.triggers.filter((t) => t.kind === 'secret')).toHaveLength(1);
    }
  });
  it('Nyra joins in Level 10, and nobody else in the chapter', () => {
    const joins = LEVELS.flatMap((d) => d.interactables!.filter((i) => i.kind === 'recruit').map((i) => [d.number, i.character]));
    expect(joins).toEqual([[CHARACTERS.nyra.unlockLevel, 'nyra']]);
  });
  it('hints are short, and name no keys on a touch screen', () => {
    for (const def of LEVELS) for (const t of def.triggers) {
      if (!t.text) continue;
      expect(t.text.length, t.id).toBeLessThanOrEqual(110);
      expect(t.touchText ?? t.text, t.id).not.toMatch(/\([A-Z]\)/);
    }
  });
});

describe('Generators', () => {
  it('broken in the Present, started in the Past by anyone, running ever since', async () => {
    const s = await sim(GEAR_STREET);
    place(s, 9);
    expect(types(s.interact())).toEqual(['dormant']);
    expect(open(s, 'works-gate')).toBe(false);
    shift(s);
    expect(types(s.interact())).toEqual(expect.arrayContaining(['powered', 'doorOpened']));
    expect(open(s, 'works-gate')).toBe(true);
    shift(s);
    expect(s.level.mech.isPowered('gen-street')).toBe(true);
    expect(types(s.interact())).toEqual(['info']);
  });
  it('Nyra repairs the same one in the Present', async () => {
    const s = await sim(GEAR_STREET);
    as(s, 'nyra');
    place(s, 9);
    expect(types(s.interact())).toContain('powered');
    expect(open(s, 'works-gate')).toBe(true);
  });
  it('a door with two generators needs both, also after a checkpoint', async () => {
    for (const [used, is] of [[['gen-ledge'], false], [['gen-yard'], false], [['gen-ledge', 'gen-yard'], true]] as const) {
      const s = await sim(GEAR_STREET, { used: [...used] });
      expect(open(s, 'court-door'), used.join()).toBe(is);
    }
  });
});

describe('Level 9 · The Street of Gears', () => {
  const L = GEAR_STREET;

  it('the works gate holds until its generator runs', async () => {
    const s = await sim(L);
    place(s, 14);
    s.run(1, () => false, 1.5);
    expect(s.pos.x).toBeLessThan(16.4);
    const t = await sim(L, { used: ['gen-street'] });
    place(t, 14);
    expect(t.run(1, (p) => p.x > 20, 3)).toBe(true);
  });

  it('Aaron rides the tram car over the canal', async () => {
    const s = await sim(L);
    place(s, 22.8);
    const car = () => s.level.mech.platforms.moverPosition('canal-tram')!;
    for (let i = 0; i < 900 && !(Math.abs(car().x - 25.6) < 0.05); i++) s.step();
    s.run(1, (p) => p.x > 25.2, 1);
    for (let i = 0; i < 900 && car().x < 32.3; i++) s.step();
    expect(s.run(1, (p) => p.x > 35 && s.player.move.grounded, 2)).toBe(true);
  });

  it('Aerin grows a root bridge over it', async () => {
    const s = await sim(L);
    as(s, 'aerin');
    place(s, 23.2);
    expect(types(s.interact())).toContain('grown');
    s.step(5);
    expect(s.run(1, (p) => p.x > 35, 3)).toBe(true);
  });

  it('the power court, Aaron alone: up the lift, past where the wall will fall, through the door', async () => {
    const s = await sim(L);
    place(s, 54.5);
    s.run(1, () => false, 1.2);
    expect(s.pos.x).toBeLessThan(56.2); // rubble in the Present
    place(s, 45);
    shift(s);
    expect(rideLift(s, 'court-lift', 48.2, 51)).toBe(true);
    s.settle();
    expect(types(s.interact())).toEqual(['powered']);
    expect(open(s, 'court-door')).toBe(false);
    expect(s.run(1, (p) => p.x > 60, 4)).toBe(true); // down again and through
    s.settle();
    expect(types(s.interact())).toEqual(expect.arrayContaining(['powered', 'doorOpened']));
    expect(s.run(1, (p) => p.x > 68, 3)).toBe(true);
  });

  it('the Watchmaker\'s Room is reached over Echo Sight steps', async () => {
    const s = await sim(L);
    place(s, 69);
    s.echo.toggle();
    s.step(20);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.8, 71.5)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.1, 74)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 4.4, 76.8)).toBe(true);
  });

  it('Aaron crosses the road to the goal', async () => {
    const s = await sim(L, { solved: [] });
    const r = ROADS.l9;
    place(s, r.at - 0.5);
    expect(s.travelRoad(r)).toBe('crossed');
  });
});

describe('Level 10 · The Engineer\'s Workshop', () => {
  const L = WORKSHOP;

  it('the shift clock: Star, then Moon in the Past, then Sun in the Present', async () => {
    const s = await sim(L);
    place(s, 11);
    expect(types(s.interact())).toEqual(['dormant']); // the Moon stone is asleep in the Present
    place(s, 6);
    s.interact();
    s.goTo(11);
    shift(s);
    s.interact();
    s.goTo(16);
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    expect(types(s.interact())).toEqual(expect.arrayContaining(['doorOpened']));
    expect(s.run(1, (p) => p.x > 21.5, 3)).toBe(true);
  });

  it('the assembly line falls away in the Present and holds in the Past', async () => {
    const p = await sim(L);
    place(p, 22.4);
    shift(p);
    expect(p.run(1, (q) => q.x > 37, 4)).toBe(true);
    expect(p.pos.y).toBeGreaterThan(0.5);
  });

  it('Kael holds the line in the Present; Aerin bridges it', async () => {
    const k = await sim(L);
    as(k, 'kael');
    place(k, 22.4);
    k.field.toggle();
    k.step(20);
    expect(k.run(1, (q) => q.x > 37, 4)).toBe(true);
    expect(k.pos.y).toBeGreaterThan(0.5);
    const a = await sim(L);
    as(a, 'aerin');
    place(a, 23.2);
    expect(types(a.interact())).toContain('grown');
    a.step(5);
    expect(a.run(1, (q) => q.x > 37, 4)).toBe(true);
    expect(a.pos.y).toBeGreaterThan(0.5);
  });

  it('Nyra joins, then repairs both generators here and now', async () => {
    const s = await sim(L);
    place(s, 57.4);
    expect(s.interact().find((e) => e.type === 'recruit')).toMatchObject({ character: 'nyra' });
    as(s, 'nyra');
    s.goTo(65.6);
    expect(types(s.interact())).toEqual(['powered']);
    expect(rideLift(s, 'crane-lift', 69.2, 72)).toBe(true);
    s.settle();
    expect(types(s.interact())).toEqual(['powered', 'doorOpened']);
    expect(s.run(1, (p) => p.x > 81, 4)).toBe(true);
  });

  it('Aaron does the same through the Past', async () => {
    const s = await sim(L);
    place(s, 65.6);
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    expect(types(s.interact())).toEqual(['powered']);
    expect(rideLift(s, 'crane-lift', 69.2, 72)).toBe(true);
    s.settle();
    expect(types(s.interact())).toEqual(['powered', 'doorOpened']);
  });

  it('the Drawing Room is reached over Echo Sight steps', async () => {
    const s = await sim(L);
    place(s, 83);
    s.echo.toggle();
    s.step(20);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.8, 85.4)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.1, 87.9)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 4.4, 90.7)).toBe(true);
  });
});

describe('Level 11 · The Warden\'s Works', () => {
  const L = WARDENS_WORKS;

  it('the coal gate: the crates of the Past stand in the way, so walk first and shift after', async () => {
    const s = await sim(L);
    place(s, 3);
    shift(s);
    s.run(1, () => false, 1.5);
    expect(s.pos.x).toBeLessThan(6.1);
    shift(s);
    expect(s.goTo(12)).toBe(true);
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    expect(types(s.interact())).toEqual(['powered', 'doorOpened']);
    expect(s.run(1, (p) => p.x > 20, 3)).toBe(true);
  });

  it('Aaron crosses the gantry in the Past and rides the hook', async () => {
    const s = await sim(L);
    place(s, 20.4);
    shift(s);
    const hook = () => s.level.mech.platforms.moverPosition('gantry-hook')!;
    s.goTo(30.2);
    for (let i = 0; i < 900 && !(hook().x < 32.3); i++) s.step();
    s.run(1, (p) => p.x > 32, 1);
    for (let i = 0; i < 900 && hook().x < 36.7; i++) s.step();
    expect(s.run(1, (p) => p.x > 39 && s.player.move.grounded, 2)).toBe(true);
  });

  it('Aerin\'s roots carry her over the whole gap', async () => {
    const s = await sim(L);
    as(s, 'aerin');
    place(s, 21.3);
    expect(types(s.interact())).toContain('grown');
    s.step(5);
    expect(s.run(1, (p) => p.x > 39, 4, false)).toBe(true);
  });

  it('the furnace lamp: only in the Past, only over the coal', async () => {
    const s = await sim(L);
    const beam = () => s.level.mech.beams.all.find((b) => b.def.id === 'beam-furnace')!;
    expect(beam().trace.points).toEqual([]);
    place(s, 44);
    shift(s);
    expect(types(s.interact())).toEqual(['turned']); // up
    expect(s.run(1, (p) => p.x > 53.6, 8, true)).toBe(true); // over the heap
    s.goTo(55);
    for (let i = 0; i < 3 && !open(s, 'furnace-door'); i++) s.interact();
    expect(open(s, 'furnace-door')).toBe(true);
    expect(s.run(1, (p) => p.x > 64, 4)).toBe(true);
  });

  it('straight ahead the coal stops the light', async () => {
    const s = await sim(L);
    place(s, 55);
    shift(s);
    for (let i = 0; i < 3; i++) s.interact();
    expect(open(s, 'furnace-door')).toBe(false);
  });

  it('the coal can be climbed from both sides', async () => {
    const s = await sim(L);
    place(s, 55);
    expect(s.run(-1, (p) => p.x < 47, 8, true)).toBe(true);
  });

  it('the twin generators: one in each age', async () => {
    const s = await sim(L);
    place(s, 71);
    expect(types(s.interact())).toEqual(['powered']); // rebuilt since: runs now
    s.goTo(67.6);
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    expect(types(s.interact())).toEqual(['powered', 'doorOpened']);
    expect(s.run(1, (p) => p.x > 76, 4)).toBe(true);
  });

  it('the Foreman\'s Office is reached over Echo Sight steps', async () => {
    const s = await sim(L);
    place(s, 78);
    s.echo.toggle();
    s.step(20);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.8, 80.4)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.1, 82.9)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 4.4, 85.7)).toBe(true);
  });
});
