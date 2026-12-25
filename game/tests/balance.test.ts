import { describe, expect, it } from 'vitest';
import { battlefield } from './helpers/battle';
import { ROADS } from '../src/levels/data/roads';
import { encountersForLevel } from '../src/levels/data/encounters';
import { FIXED_DT } from '../src/config/physics';
import { CombatManager } from '../src/combat/CombatManager';
import { PRISM_ROAD } from '../src/levels/data/prismRoad';

/** Every fight, fought with strikes, steps and jumps only (no skills, no upgrades). ENCOUNTER_DESIGN.md · Balance. */
const all = Object.values(ROADS).flatMap((r) => encountersForLevel(r.levelId).map((e) => ({ r, e })));
const play = async ({ r, e }: (typeof all)[number], careful: boolean, from = 0.3) => {
  const { s, fight, log } = await battlefield(r);
  let steps = 0;
  const step = s.step.bind(s);
  s.step = (n = 1) => { steps += n; step(n); };
  s.player.teleport(e.trigger.x - e.trigger.w / 2 + from, e.arena.groundY + 0.82);
  s.step(10);
  const falls = fight(e.id, careful);
  return { falls, seconds: steps * FIXED_DT, hits: log.filter((x) => x.type === 'playerHurt').length };
};

describe('Balance', () => {
  it.each(all.map((x) => [x.e.id, x] as const))('%s: a careful player falls at most once and it does not drag on', async (_id, x) => {
    // a single run can be lost to one unlucky step; the middle one of five starts decides
    let g = await play(x, true);
    const worse = (a: typeof g) => (a.falls < 0 ? 99 : a.falls) * 100 + a.seconds;
    if (g.falls !== 0 || g.seconds >= 50) g = [g, await play(x, true, 0.6), await play(x, true, 0.9), await play(x, true, 1.2), await play(x, true, 1.5)].sort((a, b) => worse(a) - worse(b))[2];
    expect(g.falls).toBeGreaterThanOrEqual(0);
    expect(g.falls).toBeLessThanOrEqual(1);
    expect(g.seconds).toBeGreaterThan(2);
    expect(g.seconds).toBeLessThan(50);
  }, 20000);

  it('later chapters are harder, and dodging pays', async () => {
    const sum = async (from: number, to: number, careful: boolean) => {
      const some = all.filter(({ e }) => e.level >= from && e.level <= to);
      let hits = 0;
      for (const x of some) hits += (await play(x, careful)).hits;
      return hits / some.length;
    };
    const early = await sum(3, 6, false), late = await sum(8, 11, false), dodged = await sum(8, 11, true);
    expect(late).toBeGreaterThan(early + 1);
    expect(dodged).toBeLessThan(late * 0.6);
  }, 60000);

  it('hammering the attack button does not freeze an enemy from Level 5 on', () => {
    const level = PRISM_ROAD;
    const cm = new CombatManager(level, encountersForLevel(level.id));
    cm.startLevel();
    const d = cm.encounters.defs.find((x) => x.id === 'l7-glass-pass')!;
    const at = { x: d.arena.minX + 5, y: 0.82, facing: 1 as const, character: 'aaron' as const, era: 'present' as const };
    for (let i = 0; i < 600 && !cm.enemies.active.some((e) => e.state === 'chase'); i++) cm.update(FIXED_DT, { attackPressed: false, player: at, field: null });
    const e = cm.enemies.active.find((x) => x.state === 'chase')!;
    e.hit(1, at.x);
    expect(e.state).toBe('stagger');
    for (let i = 0; i < 60 && e.state === 'stagger'; i++) cm.update(FIXED_DT, { attackPressed: false, player: at, field: null });
    const hp = e.health.hp;
    e.hit(1, at.x);
    expect(e.health.hp).toBe(hp - 1); // it still hurts
    expect(e.state).not.toBe('stagger');
  });
});
