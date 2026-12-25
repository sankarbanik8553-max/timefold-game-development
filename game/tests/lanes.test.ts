import { PRISM_ROAD } from '../src/levels/data/prismRoad';
import { describe, expect, it } from 'vitest';
import { LANES } from '../src/config/road';
import { FIXED_DT } from '../src/config/physics';
import { CombatManager } from '../src/combat/CombatManager';
import { resolveEnemyAttacks } from '../src/enemies/EnemyCombat';
import { encountersForLevel } from '../src/levels/data/encounters';
import { CAMPAIGN_LEVELS, campaignLevel } from '../src/levels/campaign';
import { Sim } from './helpers/sim';

const up = (s: Sim, steps: number) => { s.script.y = 1; s.step(steps); s.script.y = 0; };
const down = (s: Sim, steps: number) => { s.script.y = -1; s.step(steps); s.script.y = 0; };

describe('Three paths', () => {
  it('up goes to the path behind, down to the one in front, and no further', async () => {
    const s = await Sim.create(campaignLevel(1)!);
    s.step(60);
    const y = s.pos.y;
    up(s, 4); s.step(40);
    expect(s.pos.z).toBeCloseTo(LANES[0], 1);
    up(s, 4); s.step(40);
    expect(s.pos.z).toBeCloseTo(LANES[0], 1);
    down(s, 4); s.step(40);
    expect(s.pos.z).toBeCloseTo(LANES[1], 1);
    down(s, 4); s.step(40);
    expect(s.pos.z).toBeCloseTo(LANES[2], 1);
    expect(s.pos.y).toBeCloseTo(y, 1);
  });

  it('one push is one path; holding on goes to the next', async () => {
    const s = await Sim.create(campaignLevel(1)!);
    s.step(60);
    down(s, 1); s.step(40);
    up(s, 12); s.step(30);
    expect(s.player.lane).toBe(1);
    up(s, 60);
    expect(s.player.lane).toBe(0);
  });

  it('never leaves the ground sideways: in the air he keeps his path', async () => {
    const s = await Sim.create(campaignLevel(1)!);
    s.step(60);
    s.script.down.add('jump');
    s.step(6);
    up(s, 6);
    expect(s.player.move.grounded).toBe(false);
    expect(s.player.lane).toBe(1);
  });

  it.each(CAMPAIGN_LEVELS.map((l) => [l.name, l] as const))('%s: the start holds on every path', async (_n, l) => {
    const s = await Sim.create(l);
    s.step(60);
    const y = s.pos.y;
    for (const go of [up, down, down]) { go(s, 4); s.step(40); expect(s.pos.y).toBeGreaterThan(y - 0.1); }
  });
});

describe('Enemies on three paths', () => {
  const battle = () => {
    const level = PRISM_ROAD;
    const cm = new CombatManager(level, encountersForLevel(level.id));
    cm.startLevel();
    const d = cm.encounters.defs.find((x) => x.id === 'l7-glass-pass')!;
    const at = { x: d.arena.minX + 5, y: d.arena.groundY + 0.82, z: 0, facing: 1 as const, character: 'aaron' as const, era: 'present' as const };
    const step = (n = 1) => { for (let i = 0; i < n; i++) cm.update(FIXED_DT, { attackPressed: false, player: at, field: null }); };
    return { cm, at, step };
  };

  it('they come to the path he is on, but not at once', () => {
    const { cm, at, step } = battle();
    for (let i = 0; i < 900 && !cm.enemies.active.some((e) => e.state === 'prepareAttack'); i++) step();
    expect(cm.enemies.active.some((e) => e.state === 'prepareAttack')).toBe(true);
    at.z = LANES[0];
    const e = cm.enemies.active.find((x) => x.state === 'prepareAttack')!, z = e.z;
    step(5);
    expect(e.z).toBeCloseTo(z, 1); // a blow under way keeps its line
    let struck = false;
    for (let i = 0; i < 900 && !struck; i++) { step(); struck = cm.enemies.active.some((q) => q.state === 'prepareAttack' && Math.abs(q.z - at.z) < 0.8); }
    expect(struck).toBe(true);
  });

  it.each(CAMPAIGN_LEVELS.flatMap((l) => encountersForLevel(l.id).map((e) => [e.id, l, e] as const)))('%s: whoever is close by comes to his path and can be struck there', (_id, l, d) => {
    const cm = new CombatManager(l, encountersForLevel(l.id));
    cm.startLevel();
    const at = { x: d.arena.minX + 5, y: d.arena.groundY + 0.82, z: LANES[2], facing: 1 as const, character: 'aaron' as const, era: 'present' as const };
    let met = 0, seen = 0;
    for (let i = 0; i < 1500; i++) {
      cm.vitality.heal();
      cm.update(FIXED_DT, { attackPressed: false, player: at, field: null });
      const close = cm.enemies.active.filter((e) => e.alive && !e.phased && !e.cfg.attack.bolt && Math.abs(e.x - at.x) < 2);
      if (i > 600 && close.length) { seen++; if (close.some((e) => Math.abs(e.z - at.z) < 0.7)) met++; }
    }
    if (seen > 120) expect(met / seen).toBeGreaterThan(0.6);
  });

  it('a blow on another path misses', () => {
    const { cm, at, step } = battle();
    for (let i = 0; i < 1200 && !cm.enemies.active.some((e) => e.attackBox() && !e.cfg.attack.bolt && e.cfg.attack.shape !== 'burst'); i++) step();
    const e = cm.enemies.active.find((x) => x.attackBox())!;
    expect(e).toBeDefined();
    const box = { x0: at.x - 50, x1: at.x + 50, y0: at.y - 5, y1: at.y + 5 };
    e.landed = false;
    expect(resolveEnemyAttacks([e], box, e.z + 2.2)).toHaveLength(0);
    e.landed = false;
    expect(resolveEnemyAttacks([e], box, e.z)).toHaveLength(1);
  });
});
