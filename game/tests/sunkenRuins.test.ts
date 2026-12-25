import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { DROWNED_CAUSEWAY } from '../src/levels/data/drownedCauseway';
import { STILLWATER_VAULT } from '../src/levels/data/stillwaterVault';
import type { LevelDef } from '../src/levels/LevelData';
import type { CharacterId } from '../src/config/characters';
import { CHARACTERS } from '../src/config/characters';

/**
 * Headless traversal of Chapter 2 (Milestone 5): every mandatory obstacle is
 * played through with real Rapier physics — Aaron alone, plus each companion
 * alternative (spec §8 rule 8).
 */
const STAND = 0.82;

async function sim(def: LevelDef): Promise<Sim> {
  const s = await Sim.create(def);
  s.level.mech.restore(null);
  s.level.mech.platforms.reset();
  s.echo.unlocked = true; // awakened in Level 2
  return s;
}
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}
const as = (s: Sim, c: CharacterId) => s.player.setCharacter(c);
const types = (ev: { type: string }[]) => ev.map((e) => e.type);
const outcomes = (ev: { type: string; outcome?: string }[]) => ev.filter((e) => e.type === 'stone').map((e) => e.outcome);

describe('Level 5 · The Drowned Causeway', () => {
  const L = DROWNED_CAUSEWAY;

  it('opens Chapter 2 in the Sunken Ruins with no recruit and no chapter ending', () => {
    expect([L.number, L.stage]).toEqual([6, 5]);
    expect(L.chapter).toBe(2);
    expect(L.environment).toBe('sunkenRuins');
    expect(L.chapterEnding).toBeUndefined();
    expect(L.interactables!.some((i) => i.kind === 'recruit')).toBe(false);
  });

  it('the broken causeway: water in the Present, the whole bridge in the Past', async () => {
    const s = await sim(L);
    place(s, 17);
    expect(s.run(1, (p) => p.x > 29 && p.y > -0.5, 3, true)).toBe(false); // falls into the flood
    const p = await sim(L);
    place(p, 17);
    expect(p.shift().ok).toBe(true);
    expect(p.run(1, (q) => q.x > 29, 3)).toBe(true);
    expect(p.pos.y).toBeGreaterThan(0.5);
  });

  it('Aerin grows a lily bridge over the causeway gap in the Present', async () => {
    const a = await sim(L);
    as(a, 'aerin');
    place(a, 18.6);
    expect(types(a.interact())).toEqual(['grown']);
    a.step(5);
    expect(a.run(1, (q) => q.x > 29, 3)).toBe(true);
    expect(a.time.era).toBe('present');
  });

  it('the tide door: Sun first, then the Moon stone in the Past', async () => {
    const s = await sim(L);
    place(s, 44);
    s.run(1, () => false, 1.2);
    expect(s.pos.x).toBeLessThan(45.6); // the door holds
    place(s, 33);
    expect(outcomes(s.interact())).toEqual(['progress']);
    place(s, 39);
    expect(types(s.interact())).toEqual(['dormant']);
    expect(s.shift().ok).toBe(true);
    expect(outcomes(s.interact())).toContain('solved');
    expect(s.level.mech.isDoorOpen('tide-door')).toBe(true);
    expect(s.run(1, (q) => q.x > 48, 3)).toBe(true);
  });

  it('the Moon stone first is the wrong order', async () => {
    const s = await sim(L);
    place(s, 39);
    s.shift();
    expect(outcomes(s.interact())).toEqual(['wrong']);
    expect(s.level.mech.isDoorOpen('tide-door')).toBe(false);
  });

  it('the temporal chamber: whole in the Past, Aaron walks across', async () => {
    const s = await sim(L);
    place(s, 50);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (q) => q.x > 62.5, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('Echo Sight steps lead to the hidden Tide Alcove (relic + secret)', async () => {
    const s = await sim(L);
    place(s, 64.6);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 66.1)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 68.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 71.8)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-alcove');
    s.goTo(73.4);
    expect(types(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0))).toContain('collected');
  });

  it('the fallen colonnade: the toppled column is the step in the Present only', async () => {
    const s = await sim(L);
    place(s, 81);
    expect(s.run(1, (q) => q.x > 88, 4, true)).toBe(true);
    const p = await sim(L);
    place(p, 81);
    expect(p.shift().ok).toBe(true);
    p.run(1, () => false, 3, true);
    expect(p.pos.x).toBeLessThan(85.2); // the column still stands: the wall is too high
  });

  it('Aerin grows vine steps up the colonnade wall even in the Past', async () => {
    const a = await sim(L);
    as(a, 'aerin');
    place(a, 79);
    expect(a.shift().ok).toBe(true);
    place(a, 80.2);
    expect(types(a.interact())).toEqual(['grown']);
    a.step(5);
    expect(a.run(1, (q) => q.x > 88, 4, true)).toBe(true);
  });

  it('the temple steps reach the goal', async () => {
    const s = await sim(L);
    place(s, 92);
    expect(s.travelRoad(ROADS.l5)).toBe('crossed');
    expect(s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 4)).toBe(true);
  });
});

describe('Level 6 · The Stillwater Vault (chapter finale)', () => {
  const L = STILLWATER_VAULT;

  /** Wait until the raft is at rest beside the antechamber, ride it across the hall. */
  function rideRaft(s: Sim): boolean {
    for (let i = 0; i < 600; i++) {
      const m = s.level.mech.platforms.moverPosition('hall-raft')!;
      if (Math.abs(m.x - 25.6) < 0.05) break;
      s.step();
    }
    s.run(1, (p) => p.x > 25, 1); // step on
    s.script.x = 0;
    for (let i = 0; i < 600; i++) {
      s.step();
      const m = s.level.mech.platforms.moverPosition('hall-raft')!;
      if (m.x > 32.3) break;
    }
    return s.run(1, (p) => p.x > 35 && s.player.move.grounded, 2);
  }

  it('recruits Kael in Level 6 and ends Chapter 2 (no boss)', () => {
    expect([L.number, L.stage]).toEqual([7, 6]);
    expect(L.chapter).toBe(2);
    expect(CHARACTERS.kael.unlockLevel).toBe(6);
    const r = L.interactables!.filter((i) => i.kind === 'recruit');
    expect(r.map((i) => i.character)).toEqual(['kael']);
    expect(L.chapterEnding?.text).toContain('Chapter 3');
  });

  it('the vault gate follows the Echo ghost: Star, Sun, Moon', async () => {
    const s = await sim(L);
    expect(L.echoes!.find((e) => e.kind === 'ghost')!.route!.filter((w) => w.touch).map((w) => w.touch))
      .toEqual(['gate-star', 'gate-sun', 'gate-moon']);
    place(s, 6);
    expect(outcomes(s.interact())).toEqual(['progress']);
    place(s, 11);
    expect(outcomes(s.interact())).toEqual(['progress']);
    place(s, 16);
    expect(outcomes(s.interact())).toContain('solved');
    expect(s.level.mech.isDoorOpen('vault-gate')).toBe(true);
    expect(s.run(1, (q) => q.x > 22, 2)).toBe(true);
  });

  it('the vault gate refuses the wrong order', async () => {
    const s = await sim(L);
    place(s, 11);
    expect(outcomes(s.interact())).toEqual(['wrong']);
    expect(s.level.mech.isDoorOpen('vault-gate')).toBe(false);
  });

  it('Aaron rides the drifting raft over the flooded hall', async () => {
    const s = await sim(L);
    place(s, 23.2);
    expect(rideRaft(s)).toBe(true);
  });

  it('Aerin grows a lily bridge over the hall instead', async () => {
    const a = await sim(L);
    as(a, 'aerin');
    place(a, 23);
    expect(types(a.interact())).toEqual(['grown']);
    a.step(5);
    expect(a.run(1, (q) => q.x > 35, 3)).toBe(true);
  });

  it('talking to Kael recruits him once', async () => {
    const s = await sim(L);
    place(s, 41);
    expect(s.interact()).toEqual([expect.objectContaining({ type: 'recruit', character: 'kael' })]);
    expect(s.level.mech.isUsed('recruit-kael')).toBe(true);
    expect(s.interact()).toEqual([]);
  });

  it('the Rift: Aaron crosses in the Past', async () => {
    const s = await sim(L);
    place(s, 46);
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (q) => q.x > 61, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the Rift: Kael holds the stones and crosses in the Present', async () => {
    const s = await sim(L);
    as(s, 'kael');
    place(s, 47);
    expect(s.field.toggle().ok).toBe(true);
    expect(s.goTo(57, false, 5, 30)).toBe(true);
    expect(s.time.era).toBe('present');
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the tide seal: Sun, lift to the Moon ledge, Star in the Past → the vault door opens', async () => {
    const s = await sim(L);
    place(s, 63);
    expect(outcomes(s.interact())).toEqual(['progress']);
    // ride the lift
    s.level.mech.platforms.reset();
    s.player.teleport(66, STAND);
    let top = 0;
    for (let i = 0; i < 100; i++) {
      s.step();
      top = Math.max(top, s.pos.y);
      if (s.pos.y > 5.5 + STAND) break;
    }
    expect(top).toBeGreaterThan(5);
    expect(s.run(1, (q) => q.x > 68.9 && s.player.move.grounded && q.y > 6, 2)).toBe(true);
    s.settle();
    expect(outcomes(s.interact())).toEqual(['progress']);
    // drop down and wake the Star stone in its own era
    expect(s.run(1, (q) => q.x > 71.5 && q.y < 1.2, 3)).toBe(true);
    s.goTo(73);
    expect(types(s.interact())).toEqual(['dormant']);
    expect(s.shift().ok).toBe(true);
    expect(outcomes(s.interact())).toContain('solved');
    expect(s.level.mech.isDoorOpen('vault-door')).toBe(true);
    expect(s.run(1, (q) => q.x > 80, 3)).toBe(true);
  });

  it('the vault door holds until the seal is solved', async () => {
    const s = await sim(L);
    place(s, 76);
    s.run(1, () => false, 1.2);
    expect(s.pos.x).toBeLessThan(77.6);
  });

  it('Echo Sight steps lead to Kael\'s old cell (secret + relic)', async () => {
    const s = await sim(L);
    place(s, 79.8);
    expect(s.echo.toggle().ok).toBe(true);
    s.step(25);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 1.3 + STAND - 0.1, 81.1)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 2.6 + STAND - 0.1, 83.6)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 3.9 + STAND - 0.1, 86.8)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-cell');
    s.goTo(88.4);
    expect(types(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, 0))).toContain('collected');
  });

  it('reaches the goal', async () => {
    const s = await sim(L);
    place(s, 88);
    expect(s.travelRoad(ROADS.l6)).toBe('crossed');
    expect(s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 4)).toBe(true);
  });
});
