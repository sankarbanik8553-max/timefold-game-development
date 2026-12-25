import { describe, expect, it } from 'vitest';
import { Guardian, SOUND_WALL } from '../src/bosses/Guardian';
import { ECHO_GUARDIAN, WELL_ECHO } from '../src/bosses/GuardianConfig';
import { ROADS } from '../src/levels/data/roads';
import { CARRIES, DOOR_X, GUARDIAN_OF_THE_CAVERNS as L, rowAt, TRUE_DOOR } from '../src/levels/data/guardianOfTheCaverns';
import { LANES } from '../src/config/road';
import { PLAYER_TUNING } from '../src/config/physics';
import { bossRun } from './helpers/bossRun';
import type { Sim } from './helpers/sim';
import { look, sim } from './helpers/play';

const TOP = 8;
const put = (s: Sim, x: number, y = TOP) => { s.player.teleport(x, y + 0.9); s.step(20); };
const wait = (s: Sim, until: () => boolean, seconds = 40) => { for (let i = 0; i < seconds * 60; i++) { if (until()) return true; s.step(); } return false; };
const seat = (s: Sim, k: number) => s.level.mech.platforms.moverPosition(`wheel-${k}`)!;
async function onTheWheel() {
  const s = await sim(L);
  put(s, 12.9, 0);
  let k: number | undefined;
  expect(wait(s, () => (k = [0, 1, 2, 3].find((i) => Math.hypot(seat(s, i).x - 17, seat(s, i).y - 0.8) < 0.35)) !== undefined)).toBe(true);
  expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 15.4, 16.8)).toBe(true);
  return { s, at: () => seat(s, k!) };
}

describe('Level 19 · the last climb', () => {
  it('the wheel carries him up to the ledge', async () => {
    const { s, at } = await onTheWheel();
    expect(wait(s, () => at().x > 24.2 && at().y > 4)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 8.6 && s.pos.x > 28, 29)).toBe(true);
  });
  it('who steps off early finds the singer\'s box', async () => {
    const { s, at } = await onTheWheel();
    expect(wait(s, () => at().y > 6.4)).toBe(true);
    expect(s.jumpRun(-1, () => s.player.move.grounded && s.pos.x < 13.9, 12.6)).toBe(true);
    s.step(10);
    expect(s.pos.y).toBeGreaterThan(7.4);
  });
  it('the floor of light carries over, and only where it is real', async () => {
    const s = await sim(L);
    put(s, 36.5);
    CARRIES.forEach((on, i) => {
      const next = CARRIES[i + 1];
      expect(s.run(1, (p) => p.x >= rowAt(i), 4), `row ${i}`).toBe(true);
      s.step(8);
      const to = next && !next.includes(s.player.lane as 0) ? on.find((l) => next.includes(l)) : next ? s.player.lane : on[0];
      if (to !== undefined) expect(s.lane(to as 0)).toBe(true);
      expect(s.pos.y).toBeGreaterThan(TOP + 0.5);
    });
    expect(s.run(1, (p) => p.x > 55, 4)).toBe(true);
    const w = await sim(L);
    put(w, rowAt(2));
    expect(w.pos.y).toBeLessThan(TOP);
  });
  it('one doorway leads on, the others lead back; the Past shows which', async () => {
    const s = await sim(L);
    for (const lane of [0, 1, 2] as const) {
      put(s, DOOR_X - 3);
      s.lane(lane);
      s.run(1, (p) => p.x > DOOR_X + 1.5 || p.x < DOOR_X - 5, 3);
      if (lane === TRUE_DOOR) expect(s.pos.x).toBeGreaterThan(DOOR_X); else expect(s.pos.x).toBeLessThan(DOOR_X - 5);
    }
    expect(L.decor.filter((d) => d.kind === 'gateway' && d.presence).map((d) => d.lane)).toEqual([TRUE_DOOR]);
  });
  it('the beat carries him over', async () => {
    const s = await sim(L);
    put(s, 65);
    s.goTo(67.4);
    for (const [from, over, to, era] of [[67.8, 70.6, 74.4, 'past'], [75.5, 78.2, 82, 'present']] as const) {
      wait(s, () => s.time.era !== era);
      expect(wait(s, () => s.time.era === era)).toBe(true);
      s.run(1, (p) => p.x > from - 0.2, 1);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > over - 1.2, over - 0.4)).toBe(true);
      s.run(1, (p) => p.x > over + 0.9, 1);
      expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > to - 1.4, to - 0.2)).toBe(true);
      expect(s.pos.y).toBeGreaterThan(TOP + 0.5);
    }
  });
  it('the road is crossed', async () => {
    const s = await sim(L);
    look(s);
    put(s, ROADS.l19.at - 0.5);
    expect(s.travelRoad(ROADS.l19)).toBe('crossed');
  }, 20000);
  it('hints are short and name no keys on a touch screen', () => {
    for (const t of L.triggers) if (t.text) {
      expect(t.text.length, t.id).toBeLessThanOrEqual(110);
      expect(t.touchText ?? t.text, t.id).not.toMatch(/\([A-Z]\)/);
    }
  });
});

describe('The real Echo Guardian', () => {
  const DT = 1 / 60;
  const mid = (ECHO_GUARDIAN.arena.minX + ECHO_GUARDIAN.arena.maxX) / 2;
  const at = (z: number) => ({ player: { x: mid, y: TOP + 0.82, z, alive: true, era: 'present' as const }, timeScale: 1, inField: false });
  function choir(z: number): Guardian {
    const g = new Guardian(ECHO_GUARDIAN);
    const until = (ok: () => boolean) => { for (let i = 0; i < 60 / DT && !ok(); i++) g.update(DT, at(z)); expect(ok()).toBe(true); };
    until(() => g.state === 'approach');
    while (g.phaseIndex < 1) { until(() => g.state === 'open' || g.phaseIndex > 0); while (g.state === 'open') g.hit(1, g.wardEra === 'present' ? 'past' : 'present', false); }
    until(() => g.attack === 'chorus' && g.state === 'strike');
    return g;
  }
  it('is stronger than its echo, and has other phases', () => {
    const sum = (d: typeof WELL_ECHO) => d.phases.reduce((n, p) => n + p.health, 0);
    expect(WELL_ECHO.phases).toHaveLength(2);
    expect(ECHO_GUARDIAN.phases).toHaveLength(4);
    expect(sum(ECHO_GUARDIAN)).toBeGreaterThan(2 * sum(WELL_ECHO));
    for (const p of ECHO_GUARDIAN.phases) {
      expect(WELL_ECHO.phases.map((q) => q.name)).not.toContain(p.name);
      expect(Math.ceil(p.health / p.flinch!), p.name).toBeGreaterThanOrEqual(p.attacks.length);
    }
  });
  it.each([0, 1, 2] as const)('sings on two paths and leaves one quiet, one step away (from path %i)', (lane) => {
    const g = choir(LANES[lane]);
    expect(Math.abs(g.quiet - lane)).toBe(1);
    expect(g.waves.map((w) => w.lane).sort()).toEqual([0, 1, 2].filter((l) => l !== g.quiet));
    const body = { x0: g.waves[0].x - 0.3, x1: g.waves[0].x + 0.3, y0: TOP, y1: TOP + 1.7 };
    expect(g.strikeAt(body, 'present', LANES[g.quiet])).toBeNull();
    expect(g.strikeAt(body, 'past', LANES[lane])).toBeNull();
    expect(g.strikeAt(body, 'present', LANES[lane])).toMatchObject({ damage: 1 });
  });
  it('no jump clears a wall of sound', () => {
    expect(SOUND_WALL).toBeGreaterThan(PLAYER_TUNING.jumpVelocity ** 2 / (2 * Math.abs(PLAYER_TUNING.gravity)) + 0.5);
  });
  it('Aaron wins and takes the third Time Spear', async () => {
    const r = await bossRun(L, ECHO_GUARDIAN, 'aaron', true);
    console.info('aaron', r.falls, r.hurt, Math.round(r.seconds));
    expect(r.falls).toBeLessThanOrEqual(3);
    expect(r.claimed).toBe(true);
    expect(r.seconds).toBeLessThan(300);
  }, 60000);
  it('Kael, who has no Echo Sight, still gets through', async () => {
    const r = await bossRun(L, ECHO_GUARDIAN, 'kael', false);
    expect(r.claimed).toBe(true);
    expect(r.seconds).toBeLessThan(400);
  }, 60000);
});
