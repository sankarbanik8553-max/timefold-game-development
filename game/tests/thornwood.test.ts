import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { THORNWOOD } from '../src/levels/data/thornwood';
import type { CharacterId } from '../src/config/characters';

const STAND = 0.82;

async function sim(): Promise<Sim> {
  const s = await Sim.create(THORNWOOD);
  s.level.mech.restore(null);
  s.echo.unlocked = true; // Echo Sight was awakened in Level 2
  return s;
}
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}
const as = (s: Sim, c: CharacterId) => s.player.setCharacter(c);

/** Chapter 1 · Level 3 — Aerin's recruitment level, headless. */
describe('Level 3 · The Thornwood', () => {
  it('recruits Aerin in Level 3 of the Ancient Forest (spec §7.2)', () => {
    expect(THORNWOOD.number).toBe(3);
    expect(THORNWOOD.chapter).toBe(1);
    const r = THORNWOOD.interactables!.find((i) => i.kind === 'recruit')!;
    expect(r.character).toBe('aerin');
  });

  it('the grove gate and thorns block both eras until the key-stone is used', async () => {
    const s = await sim();
    place(s, 22);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(25.5);
    s.step(60);
    expect(s.shift().ok).toBe(true);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(25.5);
  });

  it('the key-stone is dormant in the Present and opens the gate in the Past', async () => {
    const s = await sim();
    place(s, 20);
    expect(s.interact()[0].type).toBe('dormant');
    expect(s.shift().ok).toBe(true);
    expect(s.interact().map((e) => e.type)).toEqual(['stone', 'doorOpened']);
    s.step(150);
    expect(s.run(1, (p) => p.x > 31, 4)).toBe(true);
  });

  it('the thorns still block the Present after the gate opens', async () => {
    const s = await sim();
    s.level.mech.restore({ used: [], solved: ['grove-gate'] });
    s.step(150);
    place(s, 24);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(27);
  });

  it('talking to Aerin recruits her once', async () => {
    const s = await sim();
    place(s, 37);
    expect(s.interact()).toEqual([expect.objectContaining({ type: 'recruit', character: 'aerin' })]);
    expect(s.interact()).toEqual([]);
  });

  it('the bramble gap is a real obstacle for a plain jump', async () => {
    const s = await sim();
    place(s, 44);
    expect(s.run(1, (p) => p.x > 54 && p.y > -0.5, 4, true)).toBe(false);
  });

  it('Aaron: Echo Sight reveals stepping stones over the bramble gap', async () => {
    const s = await sim();
    place(s, 45.4);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.level.mech.pathSolid('gap-step-1')).toBe(true);
    expect(s.run(1, (p) => p.x > 54, 4, true)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('Aerin: grows a root bridge over the gap', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 44.6);
    expect(s.interact()).toEqual([expect.objectContaining({ type: 'grown', id: 'seed-bridge' })]);
    s.step(5);
    expect(s.run(1, (p) => p.x > 54, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the root-bound door blocks in both eras without help', async () => {
    const s = await sim();
    place(s, 63.5 - 10);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(61.5);
  });

  it('Aerin: roots heave the door open (plant mechanism)', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 54.9);
    expect(s.interact().map((e) => e.type)).toEqual(['grown', 'doorOpened']);
    expect(s.level.mech.isDoorOpen('root-door')).toBe(true);
    s.step(150);
    expect(s.run(1, (p) => p.x > 66, 4)).toBe(true);
  });

  it('Aaron: Past stairs climb over the root-bound door', async () => {
    const s = await sim();
    place(s, 55.2);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 64 && s.player.move.grounded && p.y < 1, 6, true)).toBe(true);
    expect(s.level.mech.isDoorOpen('root-door')).toBe(false);
  });

  it('the sinkhole log exists only in the Present', async () => {
    const s = await sim();
    place(s, 78.5);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 87 && p.y > -0.5, 4, true)).toBe(false);
    const t = await sim();
    place(t, 78.5);
    expect(t.run(1, (p) => p.x > 88, 4)).toBe(true);
  });

  it('Aerin-only canopy vines lead to the hidden nest (relic + data log)', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 66.2);
    expect(s.interact()).toEqual([expect.objectContaining({ type: 'grown', id: 'seed-canopy' })]);
    s.step(5);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.7 + STAND - 0.1, 67.8)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.4 + STAND - 0.1, 70.2)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 5.1 + STAND - 0.1, 72.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 6.6 + STAND - 0.1, 75.2)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-nest');
    const got = new Set<string>();
    for (const x of [75.4, 77.8]) {
      s.goTo(x, false, 3, 20);
      for (const e of s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0)) if (e.type === 'collected') got.add(e.def.id);
    }
    expect([...got].sort()).toEqual(['log-thorns', 'relic-lantern']);
  });

  it('Aaron cannot reach the nest without Aerin (it is optional)', async () => {
    const s = await sim();
    place(s, 70);
    s.run(1, () => false, 3, true);
    expect(s.pos.y).toBeLessThan(3);
  });

  it('the Time Shard on the Past stairs is reachable', async () => {
    const s = await sim();
    place(s, 55.2);
    s.shift();
    s.run(1, (p) => p.x > 60 && p.y > 4.5, 4, true);
    s.settle();
    const got: string[] = [];
    s.jumpRun(0, () => {
      for (const e of s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0)) if (e.type === 'collected') got.push(e.def.id);
      return got.length > 0;
    });
    expect(got).toContain('shard-stairs');
  });

  it('full solution: Aaron alone, after recruiting Aerin, reaches the edge', async () => {
    const s = await sim();
    const goal = THORNWOOD.triggers.find((t) => t.kind === 'goal')!;
    place(s, 0);
    expect(s.goTo(20, true)).toBe(true);
    s.step(60);
    expect(s.shift().ok).toBe(true); // Past
    expect(s.interact().map((e) => e.type)).toEqual(['stone', 'doorOpened']);
    s.step(150);
    expect(s.goTo(37, true)).toBe(true);
    expect(s.interact().map((e) => e.type)).toEqual(['recruit']);
    expect(s.goTo(45.4)).toBe(true);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.run(1, (p) => p.x > 55.2, 5, true)).toBe(true);
    s.settle();
    // still in the Past: stairs over the root-bound door
    expect(s.time.era).toBe('past');
    expect(s.run(1, (p) => p.x > 64 && s.player.move.grounded && p.y < 1, 6, true)).toBe(true);
    expect(s.goTo(78.5)).toBe(true);
    s.step(60);
    expect(s.shift().ok).toBe(true); // Present: fallen log
    expect(s.travelRoad(ROADS.l3)).toBe('crossed');
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 8)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).goal?.id).toBe('goal');
  });
});
