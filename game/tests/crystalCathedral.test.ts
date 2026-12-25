import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { CATHEDRAL_SONG, CRYSTAL_CATHEDRAL as L, GLASS_FROM, PANE } from '../src/levels/data/crystalCathedral';
import { look, place, shift, sim, types } from './helpers/play';

/** Level 14: every obstacle on the way, crossed by Aaron alone with real physics. */
describe('Level 14 · The Crystal Cathedral', () => {
  it('holds a shard, relic, log and hidden place, a Ruby and two memories', () => {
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

  it('the window shows the very song the floor is made of', () => {
    expect(L.decor.find((d) => d.kind === 'songWindow')!.notes).toEqual(CATHEDRAL_SONG);
  });
  it('who follows the song crosses the glass; who runs straight on falls and comes back', async () => {
    const s = await sim(L);
    place(s, 20);
    for (const [i, to] of CATHEDRAL_SONG.entries()) {
      expect(s.run(1, (p) => p.x >= GLASS_FROM + PANE * (i + 0.4), 5), `pane ${i}`).toBe(true);
      s.step(6);
      expect(s.lane(to)).toBe(true);
    }
    expect(s.run(1, (p) => p.x > 41, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);

    place(s, 20);
    s.run(1, (p) => p.x > 41 || p.y < -2, 5);
    expect(s.pos.y).toBeLessThan(-1);
  });

  const lifts = async (s: Awaited<ReturnType<typeof sim>>) => {
    const at = (id: string) => s.level.mech.platforms.moverPosition(id)!;
    place(s, 49);
    for (let i = 0; i < 900 && at('lift-low').y > 0.1; i++) s.step();
    s.goTo(51.2, false, 3, 0);
    for (let i = 0; i < 900 && at('lift-low').y < 3.95; i++) s.step();
    expect(s.pos.y).toBeGreaterThan(4);
    s.goTo(54.6, false, 3, 10);
    expect(s.pos.y).toBeGreaterThan(4.5);
    for (let i = 0; i < 900 && at('lift-high').y > 4.2; i++) s.step();
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 56.6, 57.4)).toBe(true);
    for (let i = 0; i < 900 && at('lift-high').y < 7.8; i++) s.step();
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 59.9, 61)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(8.5);
  };
  it('two lifts go up to the choir', async () => { await lifts(await sim(L)); });

  it('the lamp of the Past: its light goes up, and to the door', async () => {
    const s = await sim(L);
    place(s, 48);
    expect(types(s.interact())).toContain('turned');
    place(s, 67, 8);
    s.interact();
    expect(s.level.mech.isDoorOpen('choir-door')).toBe(false); // the lamp is dead in the Present
    shift(s);
    s.step(10);
    expect(s.level.mech.isDoorOpen('choir-door')).toBe(true);
    shift(s);
    expect(s.run(1, (p) => p.x > 74, 4)).toBe(true);
  });

  it('two pipes are real; the one behind gives way to Echo Sight', async () => {
    const s = await sim(L);
    for (const lane of [0, 1, 2] as const) {
      place(s, 75, 8);
      s.lane(lane);
      s.run(1, () => false, 1.2);
      expect(s.pos.x).toBeLessThan(77.2);
      if (lane) { look(s); s.run(1, () => false, 1); expect(s.pos.x).toBeLessThan(77.2); }
    }
    place(s, 75, 8);
    s.lane(0);
    look(s);
    expect(s.run(1, (p) => p.x > 80, 3)).toBe(true);
  });

  it('the loft can be reached', async () => {
    const s = await sim(L);
    place(s, 60.5, 8);
    look(s);
    const up = (y: number, to: number) => s.jumpRun(1, () => s.player.move.grounded && s.pos.y > y, to);
    expect(up(9.9, 61.9)).toBe(true);
    expect(up(11.4, 63.4)).toBe(true);
    expect(up(13, 65.4)).toBe(true);
  });

  it('the Ruby lies on the front path only', async () => {
    const s = await sim(L);
    place(s, 47);
    const got = () => s.level.mech.checkPickups(s.pos.x, s.pos.y, 'present', 0, s.pos.z).length;
    expect(got()).toBe(0);
    s.lane(2);
    expect(got()).toBe(1);
  });

  it('Aaron crosses the road to the goal', async () => {
    const s = await sim(L);
    place(s, ROADS.l14.at - 0.5, 8);
    expect(s.travelRoad(ROADS.l14)).toBe('crossed');
    const goal = L.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 6)).toBe(true);
  });
});
