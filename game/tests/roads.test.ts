import { describe, expect, it } from 'vitest';
import { battlefield, levelOf } from './helpers/battle';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { ROADS } from '../src/levels/data/roads';
import { roadLength, type RoadDef } from '../src/levels/road';
import { encountersForLevel } from '../src/levels/data/encounters';
import { validateEncounter } from '../src/combat/EncounterManager';
import { CombatManager } from '../src/combat/CombatManager';
import { scaledEnemy, attackersFor, FIGHT_MERCY_AFTER } from '../src/enemies/threat';
import { ENEMIES } from '../src/enemies/EnemyRegistry';
import { MIN_TELEGRAPH } from '../src/enemies/EnemyConfig';
import { FIXED_DT } from '../src/config/physics';

const roads: RoadDef[] = Object.values(ROADS);

describe('Roads', () => {
  it('every built level has one, each at least as long as the one before and long on its own', () => {
    expect(roads.map((r) => r.level)).toEqual(CAMPAIGN_LEVELS.map((l) => l.stage));
    expect(roads.map((r) => r.levelId)).toEqual(CAMPAIGN_LEVELS.map((l) => l.id));
    const lengths = roads.map(roadLength);
    lengths.forEach((n, i) => { expect(n).toBeGreaterThanOrEqual(75); if (i) expect(n).toBeGreaterThan(lengths[i - 1]); });
  });

  it('Levels 1–2 have no enemies; 3 and 4 have 5; from then on at least 7, and never fewer than before', () => {
    const n = CAMPAIGN_LEVELS.map((l) => encountersForLevel(l.id).reduce((k, e) => k + e.spawns.length, 0));
    expect(n).toEqual([0, 0, 5, 5, 7, 7, 8, 9, 9, 10, 11, 12, 13, 14, 15, 16, 16, 16, 16, 17, 18, 18, 18]);
  });

  it('every fight is sound: enemies allowed, spawns inside, sealed just past its arena, no Rubies', () => {
    for (const l of CAMPAIGN_LEVELS) for (const e of encountersForLevel(l.id)) {
      expect(validateEncounter(e, l), e.id).toEqual([]);
      expect(e.required, e.id).toBe(true);
      for (const h of [e.hint?.keyboard, e.hint?.touch]) if (h) expect(h.length, h).toBeLessThanOrEqual(110);
      if (e.hint) expect(e.hint.touch).not.toMatch(/\([A-Z]\)/);
    }
  });

  it('the goal, the end wall and ids survive the cut', () => {
    for (const l of CAMPAIGN_LEVELS) {
      const goal = l.triggers.find((t) => t.kind === 'goal')!;
      expect(goal.x).toBeGreaterThan(roads.find((r) => r.levelId === l.id)!.at + 70);
      expect(goal.x).toBeLessThan(l.bounds.maxX);
      const ids = [...l.triggers, ...(l.doors ?? []), ...(l.movers ?? [])].map((t) => t.id);
      expect(new Set(ids).size, l.id).toBe(ids.length);
    }
  });
});

describe('Threat', () => {
  it('the same creature is never weaker in a later level, and always warns long enough', () => {
    for (const c of Object.values(ENEMIES)) for (let l = c.firstLevel + 1; l <= 15; l++) {
      const [a, b] = [scaledEnemy(c, l - 1), scaledEnemy(c, l)];
      expect(b.health).toBeGreaterThanOrEqual(a.health);
      expect(b.chaseSpeed).toBeGreaterThanOrEqual(a.chaseSpeed);
      expect(b.attack.cooldown).toBeLessThanOrEqual(a.attack.cooldown);
      expect(b.attack.damage).toBeGreaterThanOrEqual(a.attack.damage);
      expect(b.attack.cooldown).toBeGreaterThan(0);
      expect(b.attack.recover).toBeGreaterThan(0.2);
      expect(b.attack.telegraph).toBeGreaterThanOrEqual(MIN_TELEGRAPH);
      expect(b.chaseSpeed).toBeLessThan(6.2); // the player can outrun it
    }
  });
  it('they attack about twice as often as the plain creature from the start', () => {
    const plain = ENEMIES.shadowling;
    const l3 = scaledEnemy(plain, 3);
    const beat = (c: typeof plain) => c.attack.telegraph + c.attack.active + Math.max(c.attack.recover, c.attack.cooldown);
    expect(beat(l3)).toBeLessThan(beat(plain) * 0.65);
    expect(attackersFor(3)).toBe(1);
    expect(attackersFor(5)).toBe(2);
  });
});

describe('Enemies hold the road', () => {
  it('a player who does not fight cannot get past, on foot or by jumping; winning opens the seal', async () => {
    const r = ROADS.l3;
    const { s, cm, fight } = await battlefield(r);
    const d = cm.encounters.defs.find((e) => e.id === 'l3-old-road')!;
    s.player.teleport(d.arena.minX - 1.6, 0.82);
    for (const hop of [false, true]) {
      for (let i = 0; i < 6; i++) { cm.vitality.heal(); s.run(1, (p) => p.x > d.arena.maxX + 2, 2, hop); }
      expect(s.pos.x).toBeLessThan(d.arena.maxX + 1);
    }
    expect(fight('l3-old-road')).toBeGreaterThanOrEqual(0);
    expect(s.run(1, (p) => p.x > d.arena.maxX + 2, 8)).toBe(true);
  });

  it('an enemy on the ground stops the player\'s stride, but walking away always works', async () => {
    const { s, cm } = await battlefield(ROADS.l4);
    const d = cm.encounters.defs[0];
    s.player.teleport(103, 0.82);
    s.step(150);
    const e = cm.enemies.active.find((x) => x.cfg.id === 'thornCrawler')!;
    cm.vitality.heal();
    for (let i = 0; i < 180; i++) { cm.vitality.heal(); s.run(1, () => false, FIXED_DT); }
    expect(s.pos.x).toBeLessThan(e.x);
    const x = s.pos.x;
    s.run(-1, () => false, 0.3);
    expect(s.pos.x).toBeLessThan(x - 0.8);
    expect(d.id).toBe('l4-forest-edge');
  });

  it('after several falls a fight comes back gentler', () => {
    const def = levelOf(ROADS.l7);
    const cm = new CombatManager(def, encountersForLevel(def.id));
    cm.startLevel();
    const d = cm.encounters.defs.find((e) => e.id === 'l7-glass-pass')!;
    const step = () => cm.update(FIXED_DT, { attackPressed: false, player: { x: d.arena.minX + 4, y: 0.82, facing: 1, character: 'aaron', era: 'present' }, field: null });
    const strongest = () => { for (let i = 0; i < 240; i++) { cm.vitality.heal(); step(); } return cm.enemies.active[0].cfg; };
    expect(strongest()).toBe(scaledEnemy(ENEMIES.shadowling, 7));
    for (let i = 0; i < FIGHT_MERCY_AFTER; i++) { cm.respawn(); step(); }
    cm.respawn();
    expect(strongest()).toBe(ENEMIES.shadowling);
  });
});

/** The whole road, start to goal, with real physics and every fight really fought. */
describe('Each road can be played through', () => {
  it.each(roads.map((r) => [r.level, r] as const))('Level %i', async (_n, r) => {
    const { s, cm, fight, def } = await battlefield(r);
    s.player.teleport(r.at - 0.9, r.top + 0.82);
    s.step(20);
    const falls: Record<string, number> = {};
    // the fights before the road are not part of this run
    for (const d of cm.encounters.defs) if (d.arena.minX < r.at) (cm.encounters as unknown as { runs: { def: unknown; state: string }[] }).runs.find((x) => x.def === d)!.state = 'cleared';
    s.step();
    expect(s.travelRoad(r, (id) => { cm.vitality.heal(); falls[id] = fight(id); return falls[id] >= 0; })).toBe('crossed');
    const goal = def.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 6)).toBe(true);
    for (const [id, n] of Object.entries(falls)) expect(n, `${id}: too hard`).toBeLessThanOrEqual(3);
  }, 20000);

  it.each([ROADS.l3, ROADS.l4, ROADS.l5, ROADS.l6, ROADS.l7, ROADS.l8, ROADS.l9, ROADS.l10].flatMap((r) => encountersForLevel(r.levelId).filter((e) => e.arena.minX < r.at).map((e) => [e.id, r] as const)))('the earlier fight %s can be won', async (id, r) => {
    const { s, cm, fight } = await battlefield(r);
    const d = cm.encounters.defs.find((e) => e.id === id)!;
    s.player.teleport(d.trigger.x - d.trigger.w / 2 + 0.5, 0.82);
    s.step(10);
    const falls = fight(id);
    expect(falls).toBeGreaterThanOrEqual(0);
    expect(falls).toBeLessThanOrEqual(3);
  });
});
