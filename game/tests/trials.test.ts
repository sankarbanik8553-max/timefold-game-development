import { describe, expect, it } from 'vitest';
import { Sim } from './helpers/sim';
import { WAYSTONE_TRIALS } from '../src/levels/data/waystoneTrials';
import { FOREST_GATE } from '../src/levels/data/forestGatePrototype';
import type { LevelDef } from '../src/levels/LevelData';
import type { CharacterId } from '../src/config/characters';

const L = WAYSTONE_TRIALS;
const STAND = 0.82; // capsule centre above the surface it stands on

async function sim(): Promise<Sim> {
  const s = await Sim.create(L);
  s.level.mech.restore(null);
  s.level.mech.platforms.reset();
  s.echo.unlocked = true; // the trials start with Echo Sight awakened
  return s;
}

function as(s: Sim, c: CharacterId): void {
  s.player.setCharacter(c);
}

/** Stand at x on the ground (y = 0) and let physics settle. */
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}

function useNearest(s: Sim) {
  return s.interact();
}

/** Run right until x, auto-jumping over small steps. */
function runTo(s: Sim, x: number, maxSeconds = 8): boolean {
  return s.goTo(x, true, maxSeconds, 30);
}

describe('Waystone Trials — level data', () => {
  it('is an unnumbered preview level, never part of the campaign', () => {
    expect(L.preview).toBe(true);
    expect(L.number).toBe(0);
    expect(L.objectives.length).toBeGreaterThan(0);
  });

  it('builds (recruitment and mechanism references validate)', async () => {
    await expect(sim()).resolves.toBeTruthy();
  });

  it('refuses a companion recruited in the wrong campaign level', async () => {
    const bad: LevelDef = {
      ...FOREST_GATE,
      id: 'bad',
      interactables: [...(FOREST_GATE.interactables ?? []), { id: 'r', kind: 'recruit', character: 'nyra', x: 2, y: 0 }],
    };
    await expect(Sim.create(bad)).rejects.toThrow(/Level 10/);
  });

  it('refuses a generator naming a missing door', async () => {
    const bad: LevelDef = { ...L, id: 'bad2', interactables: [{ id: 'g', kind: 'generator', x: 2, y: 0, opens: 'nope' }] };
    await expect(Sim.create(bad)).rejects.toThrow(/unknown door/);
  });
});

describe('Waystone Trials — recruitment', () => {
  it('talking to a companion recruits them once', async () => {
    const s = await sim();
    place(s, 6.5);
    const ev = useNearest(s);
    expect(ev).toEqual([expect.objectContaining({ type: 'recruit', character: 'aerin' })]);
    expect(s.level.mech.isUsed('recruit-aerin')).toBe(true);
    s.step(10);
    expect(s.level.mech.nearest(6.5, STAND)).toBeNull(); // she has joined: nothing left to talk to
  });
});

describe('Waystone Trials — Aaron alone completes every obstacle (spec §8 rule 8)', () => {
  it('gap: Time Shift to the Past bridge', async () => {
    const s = await sim();
    place(s, 16);
    expect(s.shift().ok).toBe(true);
    expect(s.time.era).toBe('past');
    expect(runTo(s, 29)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('gap: without a shift or vines Aaron cannot cross (it is a real obstacle)', async () => {
    const s = await sim();
    place(s, 16);
    s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 27, 27.5, 3);
    expect(s.pos.x < 27 || s.pos.y < -1).toBe(true);
  });

  it('rift: in the Past the anomaly stones are whole', async () => {
    const s = await sim();
    place(s, 38);
    expect(s.shift().ok).toBe(true);
    s.step(2);
    for (const id of ['rift-1', 'rift-2', 'rift-3', 'rift-4']) expect(s.level.mech.platforms.isSolid(id)).toBe(true);
    expect(runTo(s, 55)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('rift: in the Present the stones phase out on a fixed, visible cycle', async () => {
    const s = await sim();
    place(s, 30);
    const seen = new Set<boolean>();
    for (let i = 0; i < 200; i++) {
      s.step();
      seen.add(s.level.mech.platforms.isSolid('rift-2'));
    }
    expect([...seen].sort()).toEqual([false, true]);
  });

  it('workshop gate: Echo Sight reveals a path over it', async () => {
    const s = await sim();
    place(s, 69.5);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.level.mech.pathSolid('works-step-1')).toBe(true);
    // step 1 (top 1.3) → step 2 (2.6) → step 3 (3.9) → gate top (4.4)
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 71.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 74.8)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 77.0)).toBe(true);
    // over the gate's top and down the far side
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 80, 79.2)).toBe(true);
    expect(s.level.mech.isDoorOpen('works-gate')).toBe(false);
    expect(runTo(s, 85)).toBe(true);
    expect(s.pos.x).toBeGreaterThan(84);
  });

  it('one continuous run: start → Time Shrine with Aaron only', async () => {
    const s = await sim();
    place(s, 0);
    expect(runTo(s, 16)).toBe(true);
    expect(s.shift().ok).toBe(true); // Past: bridge and whole anomaly stones
    s.step(2);
    expect(runTo(s, 66, 12)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
    expect(runTo(s, 69.5)).toBe(true);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 71.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 74.8)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 77.0)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > 80, 79.2)).toBe(true);
    expect(runTo(s, 92)).toBe(true);
    const goal = L.triggers.find((t) => t.kind === 'goal')!;
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).goal).toBe(goal);
  });

  it('companion mechanisms answer Aaron with a hint, never a dead end', async () => {
    const s = await sim();
    place(s, 19.4);
    expect(useNearest(s)).toEqual([expect.objectContaining({ type: 'needs', character: 'aerin' })]);
    place(s, 73.5);
    expect(useNearest(s)).toEqual([expect.objectContaining({ type: 'needs', character: 'nyra' })]);
    expect(s.level.mech.isPowered('gen-gate')).toBe(false);
  });
});

describe('Waystone Trials — companion routes', () => {
  it('Aerin grows a vine bridge across the gap (Present)', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 19.4);
    expect(useNearest(s)).toEqual([expect.objectContaining({ type: 'grown', id: 'seed-bridge' })]);
    s.step(5);
    expect(s.level.mech.vineSolid('seed-bridge')).toBe(true);
    expect(s.time.era).toBe('present');
    expect(runTo(s, 29)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('Aerin: canopy vines lead to a secret relic', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 13.8);
    expect(useNearest(s)[0]).toMatchObject({ type: 'grown', id: 'seed-canopy' });
    s.step(5);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.5 + STAND - 0.1, 16.0)).toBe(true);
    let got = false;
    s.jumpRun(1, () => {
      if (s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0).some((e) => e.type === 'collected')) got = true;
      return got || (s.player.move.grounded && s.pos.y > 3.1 + STAND - 0.1);
    }, 18.2);
    for (let i = 0; i < 30 && !got; i++) {
      s.step();
      got = s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0).some((e) => e.type === 'collected');
    }
    expect(got).toBe(true);
  });

  it('Kael holds the anomaly stones solid in the Present', async () => {
    const s = await sim();
    as(s, 'kael');
    place(s, 39);
    expect(s.field.toggle().ok).toBe(true);
    s.step(2);
    // the field reaches 9 m from Kael: the stones within it hold for its whole duration
    for (let i = 0; i < 300; i++) {
      s.step();
      for (const id of ['rift-1', 'rift-2', 'rift-3']) expect(s.level.mech.platforms.isSolid(id)).toBe(true);
    }
  });

  it('Kael crosses the rift in the Present inside his field', async () => {
    const s = await sim();
    as(s, 'kael');
    place(s, 39);
    s.field.toggle();
    expect(s.goTo(55, false, 5, 30)).toBe(true); // walks: the field holds the causeway
    expect(s.time.era).toBe('present');
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('Kael slows the Chronari lift to a quarter speed', async () => {
    const s = await sim();
    const lift = () => s.level.mech.platforms.moverPosition('chrono-lift')!.y;
    place(s, 64);
    s.step(30);
    const a = lift();
    s.step(10);
    const fast = Math.abs(lift() - a);
    as(s, 'kael');
    place(s, 60);
    s.field.toggle();
    s.step(2);
    const b = lift();
    s.step(10);
    const slow = Math.abs(lift() - b);
    expect(s.level.mech.platforms.moverSlowed('chrono-lift')).toBe(true);
    expect(fast).toBeGreaterThan(0.05);
    expect(slow).toBeLessThan(fast * 0.6);
  });

  it('the lift carries a rider up to the high ledge', async () => {
    const s = await sim();
    s.level.mech.platforms.reset(); // lift at rest, flush with the ground
    s.player.teleport(57, STAND);
    const start = s.pos.y;
    let top = start;
    for (let i = 0; i < 100; i++) {
      s.step();
      top = Math.max(top, s.pos.y);
    }
    expect(top).toBeGreaterThan(start + 5); // rode most of the 6 m
  });

  it('the lift never comes down onto a player standing in its well', async () => {
    const s = await sim();
    // let the lift rise, then stand in the empty well
    s.player.teleport(64, STAND);
    s.step(60); // ~1 s: the lift is high
    expect(s.level.mech.platforms.moverPosition('chrono-lift')!.y).toBeGreaterThan(2);
    place(s, 57, -0.25);
    for (let i = 0; i < 240; i++) s.step();
    const lift = s.level.mech.platforms.moverPosition('chrono-lift')!;
    const liftBottom = lift.y - 0.125;
    expect(liftBottom).toBeGreaterThan(s.pos.y + 0.6); // waits above the player's head
    expect(s.pos.y).toBeLessThan(1); // the player was not carried or crushed
  });

  it('Nyra repairs the generator and the workshop gate opens', async () => {
    const s = await sim();
    as(s, 'nyra');
    place(s, 73.5);
    const ev = useNearest(s);
    expect(ev.map((e) => e.type)).toEqual(['powered', 'doorOpened', 'lore']);
    expect(s.level.mech.isDoorOpen('works-gate')).toBe(true);
    expect(runTo(s, 85)).toBe(true);
  });

  it('companion progress is part of the saved mechanism state', async () => {
    const s = await sim();
    as(s, 'nyra');
    place(s, 73.5);
    useNearest(s);
    const st = s.level.mech.getState();
    expect(st.used).toContain('gen-gate');
    const t = await sim();
    t.level.mech.restore(st);
    expect(t.level.mech.isPowered('gen-gate')).toBe(true);
    expect(t.level.mech.isDoorOpen('works-gate')).toBe(true);
  });
});

describe('Waystone Trials — safety', () => {
  it('a grown vine never turns solid inside the player', async () => {
    const s = await sim();
    as(s, 'aerin');
    place(s, 19.4);
    // stand where the canopy's first vine step will grow (x 16.2, y 1.2-1.5): jump into it
    place(s, 13.8);
    useNearest(s);
    s.player.teleport(16.2, 1.35);
    s.level.mech.stepPlatforms(1 / 60, 16.2, 1.35, 0);
    expect(s.level.mech.vineSolid('seed-canopy')).toBe(false);
  });

  it('an anomaly stone never materialises inside the player', async () => {
    const s = await sim();
    // wait for rift-1 to phase out, then put the player where it will return
    let guard = 0;
    place(s, 30);
    while (s.level.mech.platforms.isSolid('rift-1') && guard++ < 300) s.step();
    expect(s.level.mech.platforms.isSolid('rift-1')).toBe(false);
    const p = s.level.mech.platforms;
    for (let i = 0; i < 200; i++) {
      p.fixedStep(1 / 60, 41.5, -0.2, 0);
      expect(p.isSolid('rift-1')).toBe(false);
    }
  });
});
