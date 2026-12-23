import { describe, expect, it } from 'vitest';
import { ECHO_WISP, THORN_CRAWLER } from '../src/enemies/EnemyConfig';
import { Enemy, type AIContext, type EnemyEvent, type GroundProbe } from '../src/enemies/EnemyAI';
import { EnemyManager } from '../src/enemies/EnemyManager';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { validateEncounter } from '../src/combat/EncounterManager';
import { CAUSEWAY_COURT, ENCOUNTERS, HEARTWOOD_FOREST_EDGE, PRISM_ROAD_CROSSING, VAULT_EXIT, encountersForLevel, type EncounterDef } from '../src/levels/data/encounters';
import { campaignLevel } from '../src/levels/campaign';
import { HEARTWOOD } from '../src/levels/data/heartwood';
import { DROWNED_CAUSEWAY } from '../src/levels/data/drownedCauseway';
import { PRISM_ROAD } from '../src/levels/data/prismRoad';
import { STILLWATER_VAULT } from '../src/levels/data/stillwaterVault';
import { FIXED_DT } from '../src/config/physics';
import type { LevelDef } from '../src/levels/LevelData';
import { Sim } from './helpers/sim';

/**
 * Enemy Milestone 2: the Thorn Crawler (guard) and the Echo Wisp (phaser), and their
 * encounters in Levels 4–6.
 */
const DT = 1 / 60;
const FLAT: GroundProbe = { canStand: () => true, blocked: () => false };
const ctx = (px: number, over: Partial<AIContext> = {}): AIContext => ({
  player: { x: px, y: 0.82, alive: true }, ground: FLAT, mayAttack: () => true, timeScale: 1, dormant: false, ...over,
});
function make(cfg: typeof THORN_CRAWLER, x: number, bounds = { minX: 0, maxX: 40 }): Enemy {
  const e = new Enemy(cfg);
  e.spawn(x, 0, bounds, -1);
  return e;
}
function step(e: Enemy, seconds: number, c: AIContext | (() => AIContext), onEvent?: (ev: EnemyEvent) => void): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) for (const ev of e.update(DT, typeof c === 'function' ? c() : c)) onEvent?.(ev);
}

describe('Thorn Crawler (guard)', () => {
  it('holds its stretch of path: it never strays beyond its leash, however far the player goes', () => {
    const e = make(THORN_CRAWLER, 20);
    let minX = e.x;
    let maxX = e.x;
    for (const px of [17, 12, 5, 24, 30, 38]) {
      step(e, 3, ctx(px));
      minX = Math.min(minX, e.x);
      maxX = Math.max(maxX, e.x);
    }
    expect(minX).toBeGreaterThanOrEqual(20 - THORN_CRAWLER.leash! - 1e-6);
    expect(maxX).toBeLessThanOrEqual(20 + THORN_CRAWLER.leash! + 1e-6);
  });

  it('is slow: much slower than the Shadowling and the player', () => {
    expect(THORN_CRAWLER.chaseSpeed).toBeLessThan(1.5);
    expect(THORN_CRAWLER.patrolSpeed).toBeLessThan(0.6);
  });

  it('its Thorn Burst hits both sides at once, after a long readable bristle', () => {
    const e = make(THORN_CRAWLER, 20);
    let attackBoxSeen = false;
    step(e, 6, ctx(19), (ev) => {
      if (ev.type === 'attack') {
        const b = e.attackBox()!;
        expect(b.x0).toBeCloseTo(e.x - THORN_CRAWLER.attack.reach, 5);
        expect(b.x1).toBeCloseTo(e.x + THORN_CRAWLER.attack.reach, 5);
        attackBoxSeen = true;
      }
    });
    expect(attackBoxSeen).toBe(true);
    expect(THORN_CRAWLER.attack.telegraph).toBeGreaterThanOrEqual(0.8);
    expect(THORN_CRAWLER.attack.recover).toBeGreaterThanOrEqual(1.2); // the punish window
  });

  it('strikes during the bristle count but don\'t interrupt it (steady wind-up)', () => {
    const e = make(THORN_CRAWLER, 20);
    let guard = 0;
    while (e.state !== 'prepareAttack' && guard++ < 600) e.update(DT, ctx(19));
    expect(e.state).toBe('prepareAttack');
    expect(e.hit(1, 19)).toBe(1);
    expect(e.state).toBe('prepareAttack');
    let attacked = false;
    step(e, 1.2, ctx(19), (ev) => { if (ev.type === 'attack') attacked = true; });
    expect(attacked).toBe(true);
  });

  it('a strike while it recovers staggers it; four strikes clear it', () => {
    const e = make(THORN_CRAWLER, 20);
    let guard = 0;
    while (e.state !== 'recover' && guard++ < 900) e.update(DT, ctx(19));
    expect(e.state).toBe('recover');
    expect(e.hit(1, 19)).toBe(1);
    expect(e.state).toBe('stagger');
    for (let i = 0; i < 3; i++) {
      step(e, 0.2, ctx(30)); // hit guard
      e.hit(1, 19);
    }
    expect(e.alive).toBe(false);
  });
});

describe('Echo Wisp (phaser)', () => {
  const engage = (e: Enemy, px: number, c: Partial<AIContext> = {}) => {
    let guard = 0;
    while (e.state !== 'chase' && guard++ < 300) e.update(DT, ctx(px, c));
  };

  it('floats: its body is above the ground, and it drifts over gaps', () => {
    const e = make(ECHO_WISP, 20);
    expect(e.hurtbox().y0).toBeCloseTo(ECHO_WISP.hover!, 5);
    const noGround: GroundProbe = { canStand: () => false, blocked: () => false };
    engage(e, 26, { ground: noGround });
    const x0 = e.x;
    step(e, 1, ctx(26, { ground: noGround }));
    expect(e.x).toBeGreaterThan(x0); // moved toward the player with nothing under it
  });

  it('fades out every few seconds, then reappears beside the player, never inside its own reach', () => {
    const e = make(ECHO_WISP, 25);
    const seen: string[] = [];
    let fadedAt = -1;
    let px = 20;
    engage(e, px);
    for (let i = 0; i < Math.round(9 / DT); i++) {
      for (const ev of e.update(DT, ctx(px))) {
        seen.push(ev.type);
        if (ev.type === 'fade') {
          fadedAt = i;
          expect(e.phased).toBe(true);
          expect(e.blinkTo).not.toBeNull();
          expect(Math.abs(e.blinkTo! - px)).toBeGreaterThan(ECHO_WISP.attack.reach + 0.5);
        }
        if (ev.type === 'reappear') {
          expect(e.phased).toBe(false);
          expect((i - fadedAt) * DT).toBeCloseTo(ECHO_WISP.phase!.duration, 1);
          expect(Math.abs(e.x - px)).toBeGreaterThan(ECHO_WISP.attack.reach + 0.5);
        }
      }
      px = 20; // player holds still
    }
    expect(seen).toContain('fade');
    expect(seen).toContain('reappear');
  });

  it('while faded it cannot be struck, cannot hurt and does not hold the attack token — unless Echo Sight is on', () => {
    const e = make(ECHO_WISP, 25);
    engage(e, 20);
    let guard = 0;
    while (!e.phased && guard++ < 600) e.update(DT, ctx(30)); // far player: chases without attacking
    expect(e.phased).toBe(true);
    expect(e.vulnerable).toBe(false);
    expect(e.hit(1, 24)).toBe(0);
    expect(e.attackBox()).toBeNull();
    // Echo Sight reveals it: the strike lands and knocks it back into time
    e.update(DT, ctx(30, { echoSight: true }));
    expect(e.vulnerable).toBe(true);
    expect(e.hit(1, 24)).toBe(1);
    expect(e.phased).toBe(false);
  });

  it('its pulse hits all around it', () => {
    const e = make(ECHO_WISP, 20);
    let box: ReturnType<Enemy['attackBox']> = null;
    step(e, 6, ctx(20.8), (ev) => { if (ev.type === 'attack') box = e.attackBox(); });
    expect(box).not.toBeNull();
    expect(box!.x0).toBeLessThan(e.x);
    expect(box!.x1).toBeGreaterThan(e.x);
  });

  it('a faded wisp never blocks another enemy from attacking (one attacker at a time still holds)', () => {
    const m = new EnemyManager(FLAT);
    const w = m.spawn('echoWisp', 24, 0, { minX: 0, maxX: 40 }, -1)!;
    const c = m.spawn('thornCrawler', 21, 0, { minX: 0, maxX: 40 }, -1)!;
    let both = 0;
    for (let i = 0; i < Math.round(12 / DT); i++) {
      m.update(DT, { player: { x: 20.5, y: 0.82, alive: true }, timeScaleFor: () => 1, dormantFor: () => false });
      const attacking = [w, c].filter((e) => e.alive && (e.state === 'prepareAttack' || e.state === 'attack'));
      if (attacking.length > 1) both++;
    }
    expect(both).toBe(0);
  });
});

describe('Levels 4–6 encounters', () => {
  const levels: Record<number, LevelDef> = { 4: HEARTWOOD, 5: DROWNED_CAUSEWAY, 6: STILLWATER_VAULT };

  it('every encounter is valid for its level; basic enemies only, introduced in order', () => {
    for (const e of ENCOUNTERS) expect(validateEncounter(e, campaignLevel(e.level)!), e.id).toEqual([]);
    expect(encountersForLevel(HEARTWOOD.id).flatMap((e) => e.spawns.map((s) => s.enemy))).toEqual(['thornCrawler', 'thornCrawler']);
    expect(encountersForLevel(DROWNED_CAUSEWAY.id).flatMap((e) => e.spawns.map((s) => s.enemy))).toEqual(['echoWisp', 'echoWisp']);
    expect(encountersForLevel(STILLWATER_VAULT.id).flatMap((e) => e.spawns.map((s) => s.enemy)).sort()).toEqual(['echoWisp', 'thornCrawler']);
  });

  it('all are optional, give no Rubies, and teach their enemy with a hint', () => {
    for (const e of [HEARTWOOD_FOREST_EDGE, CAUSEWAY_COURT, VAULT_EXIT]) {
      expect(e.required).toBe(false);
      expect(e.reward.kind).toBe('none');
      expect(e.hint?.keyboard.length).toBeGreaterThan(20);
      expect(e.hint?.touch.length).toBeGreaterThan(20);
    }
  });

  it('each arena is free of puzzle mechanisms (no stones, seeds or doors inside it)', () => {
    for (const e of [HEARTWOOD_FOREST_EDGE, CAUSEWAY_COURT, VAULT_EXIT]) {
      const lvl = levels[e.level];
      const inside = (x: number) => x > e.arena.minX && x < e.arena.maxX;
      expect((lvl.interactables ?? []).filter((i) => inside(i.x)).map((i) => i.id), e.id).toEqual([]);
      expect((lvl.doors ?? []).filter((d) => inside(d.x)).map((d) => d.id), e.id).toEqual([]);
    }
  });

  /**
   * The real level and the real player physics with the combat manager stepped
   * together: the player runs from before the arena straight through the active fight
   * to the goal without attacking. Nothing blocks the route.
   */
  async function runThrough(level: LevelDef, def: EncounterDef, startX: number, autoJump: boolean) {
    const s = await Sim.create(level);
    s.level.mech.restore(null);
    const cm = new CombatManager(level, encountersForLevel(level.id));
    cm.startLevel();
    const log: CombatEvent[] = [];
    const orig = s.step.bind(s);
    s.step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        orig(1);
        const p = s.pos;
        log.push(...cm.update(FIXED_DT, {
          attackPressed: false,
          player: { x: p.x, y: p.y, facing: s.player.facing, character: s.player.character, era: s.time.era },
          field: null,
        }));
      }
    };
    s.player.teleport(startX, 0.82);
    s.step(20);
    // linger in the arena long enough for every enemy to appear
    const enter = def.trigger.x + 1;
    s.run(1, (p) => p.x >= enter, 3);
    s.step(Math.round(4 / FIXED_DT));
    const spawned = log.filter((e) => e.type === 'spawned').length;
    const reached = s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 20, autoJump);
    return { log, spawned, reached };
  }

  it('Level 4: the Thorn Crawlers appear, and the player walks past them to the goal', async () => {
    const r = await runThrough(HEARTWOOD, HEARTWOOD_FOREST_EDGE, 99.5, true);
    expect(r.log.some((e) => e.type === 'started')).toBe(true);
    expect(r.spawned).toBe(2);
    expect(r.reached).toBe(true);
    expect(r.log.some((e) => e.type === 'playerDown')).toBe(false);
  });

  it('Level 5: the Echo Wisps appear, and the player climbs on to the goal', async () => {
    const r = await runThrough(DROWNED_CAUSEWAY, CAUSEWAY_COURT, 64.5, true);
    expect(r.log.some((e) => e.type === 'started')).toBe(true);
    expect(r.spawned).toBe(2);
    expect(r.reached).toBe(true);
    expect(r.log.some((e) => e.type === 'playerDown')).toBe(false);
    expect(r.log.some((e) => e.type === 'abandoned')).toBe(true); // left behind past the colonnade
  });

  it('Level 7: never more than two at once; the third comes when one falls', () => {
    const cm = new CombatManager(PRISM_ROAD, [PRISM_ROAD_CROSSING]);
    cm.startLevel();
    const seen: string[] = [];
    let most = 0;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds / FIXED_DT; i++) {
        const ev = cm.update(FIXED_DT, { attackPressed: false, player: { x: 77, y: 0.82, facing: 1, character: 'aaron', era: 'present' }, field: null });
        for (const e of ev) if (e.type === 'spawned') seen.push(e.enemy.cfg.id);
        cm.vitality.heal();
        most = Math.max(most, cm.enemies.alive('l7-open-road').length);
      }
    };
    run(8);
    expect(seen).toEqual(['shadowling', 'thornCrawler']);
    const first = cm.enemies.alive('l7-open-road')[0];
    cm.enemies.despawn(first);
    run(5);
    expect(seen).toEqual(['shadowling', 'thornCrawler', 'echoWisp']);
    expect(most).toBe(2);
  });

  it('Level 7: the player runs on to the goal', async () => {
    const r = await runThrough(PRISM_ROAD, PRISM_ROAD_CROSSING, 72, true);
    expect(r.log.some((e) => e.type === 'started')).toBe(true);
    expect(r.spawned).toBe(2); // two at a time; the third waits for a free place
    expect(r.reached).toBe(true);
    expect(r.log.some((e) => e.type === 'playerDown')).toBe(false);
  });

  it('Level 6: the mixed group appears, and the player runs on to the goal', async () => {
    const r = await runThrough(STILLWATER_VAULT, VAULT_EXIT, 79.6, true);
    expect(r.log.some((e) => e.type === 'started')).toBe(true);
    expect(r.spawned).toBe(2);
    expect(r.reached).toBe(true);
    expect(r.log.some((e) => e.type === 'playerDown')).toBe(false);
  });
});
