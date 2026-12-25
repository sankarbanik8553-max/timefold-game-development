import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { HEARTWOOD } from '../src/levels/data/heartwood';
import type { CharacterId } from '../src/config/characters';

const STAND = 0.82;

async function sim(): Promise<Sim> {
  const s = await Sim.create(HEARTWOOD);
  s.level.mech.restore(null);
  s.level.mech.platforms.reset();
  s.echo.unlocked = true;
  return s;
}
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}
const as = (s: Sim, c: CharacterId) => s.player.setCharacter(c);
const types = (ev: { type: string }[]) => ev.map((e) => e.type);

/** Wait on anchor B until the drifting stone is back at rest, then ride it to anchor C. */
function rideDrift(s: Sim): boolean {
  for (let i = 0; i < 400; i++) {
    const m = s.level.mech.platforms.moverPosition('rift-drift')!;
    if (Math.abs(m.x - 85.3) < 0.05) break;
    s.step();
  }
  s.run(1, (p) => p.x > 85.5, 1); // step on
  s.script.x = 0;
  for (let i = 0; i < 300; i++) {
    s.step();
    const m = s.level.mech.platforms.moverPosition('rift-drift')!;
    if (m.x > 90.3) break;
  }
  return s.run(1, (p) => p.x > 92.4 && s.player.move.grounded, 2);
}

describe('Level 4 · The Heartwood (chapter finale)', () => {
  it('is the last level of Chapter 1 and has a chapter ending, no boss', () => {
    expect(HEARTWOOD.number).toBe(4);
    expect(HEARTWOOD.chapterEnding?.text.length).toBeGreaterThan(50);
    expect(HEARTWOOD.interactables!.some((i) => i.kind === 'recruit')).toBe(false);
  });

  it('the Sun rock is too high without stairs or vines', async () => {
    const s = await sim();
    place(s, 15);
    s.run(1, () => false, 3, true);
    expect(s.pos.y).toBeLessThan(3);
  });

  it('Aaron: Past stairs to the Sun root; Aerin: vine steps in the Present', async () => {
    const s = await sim();
    place(s, 15);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 23 && p.y > 4.5, 4, true)).toBe(true);
    s.settle();
    expect(s.goTo(25)).toBe(true);
    expect(s.interact()).toEqual([{ type: 'stone', id: 'root-sun', outcome: 'progress' }]);

    const a = await sim();
    as(a, 'aerin');
    place(a, 14.4);
    expect(types(a.interact())).toEqual(['grown']);
    a.step(5);
    expect(a.jumpRun(1, () => a.player.move.grounded && a.pos.y > 1.8, 16.9)).toBe(true);
    expect(a.jumpRun(1, () => a.player.move.grounded && a.pos.y > 3.2, 18.7)).toBe(true);
    expect(a.run(1, (p) => p.x > 23 && p.y > 4.5, 4, true)).toBe(true);
    expect(a.time.era).toBe('present');
  });

  it('the Sunroot Hollow opens only in the Past', async () => {
    const s = await sim();
    place(s, 21.2);
    s.run(1, () => false, 1.5);
    expect(s.pos.x).toBeLessThan(22);
    place(s, 21.2);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 26.4, 3)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-hollow');
    expect(types(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0))).toEqual(['collected']);
  });

  it('the Moon root wakes only in the Past, after the Sun root', async () => {
    const s = await sim();
    place(s, 44);
    expect(types(s.interact())).toEqual(['dormant']);
    expect(s.shift().ok).toBe(true);
    expect(s.interact()).toEqual([{ type: 'stone', id: 'root-moon', outcome: 'wrong' }]);
  });

  it('the moon pit: log in the Present, nothing in the Past, roots for Aerin', async () => {
    const s = await sim();
    place(s, 30);
    expect(s.run(1, (p) => p.x > 41, 3)).toBe(true);
    const p = await sim();
    place(p, 30);
    p.shift();
    expect(p.run(1, (q) => q.x > 41 && q.y > -0.5, 3, true)).toBe(false);
    const a = await sim();
    as(a, 'aerin');
    place(a, 30);
    a.shift(); // even in the Past the living bridge holds
    place(a, 30.6);
    expect(types(a.interact())).toEqual(['grown']);
    a.step(5);
    expect(a.run(1, (q) => q.x > 41, 3)).toBe(true);
  });

  it('the Star door: Echo path over it (Aaron) or roots heave it open (Aerin)', async () => {
    const s = await sim();
    place(s, 41.6);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 42.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 45.8)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 48.0)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 51, 50.2)).toBe(true);
    expect(s.level.mech.isDoorOpen('star-door')).toBe(false);

    const a = await sim();
    as(a, 'aerin');
    place(a, 41.2);
    expect(types(a.interact())).toEqual(['grown', 'doorOpened']);
    a.step(150);
    expect(a.run(1, (q) => q.x > 54, 3)).toBe(true);
  });

  it('waking the three roots in order opens the Heartwood door', async () => {
    const s = await sim();
    s.level.mech.restore({ used: ['seed-star'], solved: [] });
    place(s, 25, 4.0);
    expect(s.interact()[0]).toMatchObject({ outcome: 'progress' });
    place(s, 44);
    s.shift();
    expect(s.interact()[0]).toMatchObject({ outcome: 'progress' });
    place(s, 56);
    expect(types(s.interact())).toEqual(['stone', 'doorOpened']);
    expect(s.level.mech.isDoorOpen('heart-door')).toBe(true);
  });

  it('the Heartwood door blocks until the roots wake', async () => {
    const s = await sim();
    place(s, 57);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(59.5);
  });

  it('the Fracture Rift: in the Present the anomaly stones phase out', async () => {
    const s = await sim();
    const seen = new Set<boolean>();
    for (let i = 0; i < 200; i++) {
      s.step();
      seen.add(s.level.mech.platforms.isSolid('rift-1'));
    }
    expect([...seen].sort()).toEqual([false, true]);
    s.shift();
    s.step(5);
    expect(s.level.mech.platforms.isSolid('rift-1')).toBe(true);
  });

  it('the Fracture Rift: the ward blocks the Past, the drift and crystal force two more shifts', async () => {
    const s = await sim();
    place(s, 72.5);
    expect(s.shift().ok).toBe(true); // Past: stones whole
    expect(s.run(1, () => false, 3)).toBe(false);
    expect(s.pos.x).toBeLessThan(83.2);
    expect(s.pos.x).toBeGreaterThan(81);
    s.step(60);
    expect(s.shift().ok).toBe(true); // Present: ward gone
    expect(rideDrift(s)).toBe(true);
    s.settle();
    // the crystal wall stops the Present
    s.run(1, () => false, 2, true);
    expect(s.pos.x).toBeLessThan(94.4);
    expect(s.shift().ok).toBe(true); // Past: crystal not yet grown
    expect(s.run(1, (p) => p.x > 100, 3)).toBe(true);
  });

  it('full solution: Aaron alone completes the chapter finale', async () => {
    const s = await sim();
    const goal = HEARTWOOD.triggers.find((t) => t.kind === 'goal')!;
    place(s, 0);
    expect(s.goTo(15)).toBe(true);
    expect(s.shift().ok).toBe(true); // Past: stairs
    expect(s.run(1, (p) => p.x > 23 && p.y > 4.5, 4, true)).toBe(true);
    s.settle();
    expect(s.goTo(25)).toBe(true);
    expect(s.interact()[0]).toMatchObject({ id: 'root-sun', outcome: 'progress' });
    expect(s.goTo(30.5)).toBe(true);
    s.step(60);
    expect(s.shift().ok).toBe(true); // Present: log
    expect(s.goTo(44)).toBe(true);
    s.step(60);
    expect(s.shift().ok).toBe(true); // Past: moon root
    expect(s.interact()[0]).toMatchObject({ id: 'root-moon', outcome: 'progress' });
    expect(s.goTo(41.6)).toBe(true);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 42.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 45.8)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 48.0)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 51, 50.2)).toBe(true);
    expect(s.goTo(56)).toBe(true);
    expect(types(s.interact())).toEqual(['stone', 'doorOpened']);
    s.step(150);
    expect(s.goTo(66)).toBe(true);
    expect(types(s.interact())).toEqual(['lore']);
    // the rift (arrives in the Past)
    expect(s.time.era).toBe('past');
    s.run(1, () => false, 3);
    expect(s.pos.x).toBeGreaterThan(81);
    s.step(60);
    expect(s.shift().ok).toBe(true);
    expect(rideDrift(s)).toBe(true);
    s.settle();
    s.step(60);
    expect(s.shift().ok).toBe(true);
    expect(s.travelRoad(ROADS.l4)).toBe('crossed');
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 6)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).goal?.id).toBe('goal');
    expect(s.time.shiftsThisLevel).toBe(7); // two for the road: back to the Present for its fight, to the Past for its bridge
  });

  it('the Time Shard at the rift edge is reachable with a jump', async () => {
    const s = await sim();
    place(s, 92.6, 0);
    const got: string[] = [];
    s.jumpRun(0, () => {
      for (const e of s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0)) if (e.type === 'collected') got.push(e.def.id);
      return got.length > 0;
    });
    expect(got).toContain('shard-rift');
  });
});
