import { describe, expect, it } from 'vitest';
import { CHRONARI_DRONE, CRYSTAL_STALKER, MIN_TELEGRAPH, type EnemyConfig } from '../src/enemies/EnemyConfig';
import { Enemy, type AIContext, type EnemyEvent, type GroundProbe } from '../src/enemies/EnemyAI';
import { ENEMIES, enemyAllowedIn, PLANNED_ENEMIES } from '../src/enemies/EnemyRegistry';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { weaponFor } from '../src/combat/WeaponManager';
import { validateEncounter } from '../src/combat/EncounterManager';
import { encountersForLevel, LOADING_DOCK_DRONE, LOADING_HALL_STALKER } from '../src/levels/data/encounters';
import { STILLPOINT } from '../src/levels/data/stillpointLaboratory';
import { FIXED_DT } from '../src/config/physics';
import type { CharacterId } from '../src/config/characters';
import type { Era } from '../src/time/TimeState';
import { Sim } from './helpers/sim';

/** Enemy Milestone 4: the Crystal Stalker (shielder) and the Chronari Drone (gunner) in Level 8. */
const DT = FIXED_DT;
const FLAT: GroundProbe = { canStand: () => true, blocked: () => false };
const ctx = (px: number, over: Partial<AIContext> = {}): AIContext => ({
  player: { x: px, y: 0.82, alive: true }, ground: FLAT, mayAttack: () => true, timeScale: 1, dormant: false, ...over,
});
function make(cfg: EnemyConfig, x = 20): Enemy {
  const e = new Enemy(cfg);
  e.spawn(x, 0, { minX: 0, maxX: 40 }, -1);
  return e;
}
/** Step until `done`; fails the test if it never comes. */
function until(e: Enemy, c: AIContext, done: () => boolean, seconds = 15): EnemyEvent['type'][] {
  const seen: EnemyEvent['type'][] = [];
  for (let i = 0; i < seconds / DT && !done(); i++) for (const ev of e.update(DT, c)) seen.push(ev.type);
  expect(done(), `never happened (state ${e.state})`).toBe(true);
  return seen;
}

describe('Advanced tier', () => {
  it('both are advanced, appear from Level 8, and never in the basic levels', () => {
    for (const c of [CRYSTAL_STALKER, CHRONARI_DRONE]) {
      expect(ENEMIES[c.id]).toBe(c);
      expect([3, 7].some((n) => enemyAllowedIn(c, n))).toBe(false);
      expect([8, 15].every((n) => enemyAllowedIn(c, n))).toBe(true);
      expect(enemyAllowedIn(c, 16)).toBe(false);
      expect(c.attack.telegraph).toBeGreaterThanOrEqual(MIN_TELEGRAPH);
      expect(c.attack.damage).toBe(1); // new behaviour, not bigger numbers
    }
    expect(PLANNED_ENEMIES.map((p) => p.id)).toEqual(['riftHound', 'memoryPhantom']);
  });
});

describe('Crystal Stalker (shielder)', () => {
  it('raises its shell when the player comes close; strikes are turned aside', () => {
    const e = make(CRYSTAL_STALKER);
    expect(until(e, ctx(16), () => e.shielded)).toContain('shieldUp');
    expect(e.hit(1, 16)).toBe(0);
    expect(e.health.hp).toBe(CRYSTAL_STALKER.health);
    expect(e.state).not.toBe('stagger');
  });

  it('its own pounce shatters the shell and leaves it open', () => {
    const e = make(CRYSTAL_STALKER);
    const seen = until(e, ctx(18), () => e.state === 'recover');
    expect(seen.indexOf('shieldDown')).toBeGreaterThan(seen.indexOf('attack'));
    expect(e.shielded).toBe(false);
    expect(e.hit(1, 18)).toBe(1);
    expect(CRYSTAL_STALKER.attack.recover).toBeGreaterThanOrEqual(1.2);
  });

  it('the crystal does not exist in the Past: a Time Shift strips it, and none grows there', () => {
    const e = make(CRYSTAL_STALKER);
    until(e, ctx(16), () => e.shielded);
    expect(e.update(DT, ctx(16, { era: 'past' })).map((v) => v.type)).toContain('shieldDown');
    expect(e.hit(1, 16)).toBe(1);
    for (let i = 0; i < 12 / DT; i++) {
      e.update(DT, ctx(16, { era: 'past' }));
      expect(e.shielded).toBe(false);
    }
  });

  it('the shell falls by itself, and returns only after it was hurt and has rested', () => {
    const e = make(CRYSTAL_STALKER);
    const c = ctx(16, { mayAttack: () => false });
    until(e, c, () => e.shielded);
    until(e, c, () => !e.shielded, CRYSTAL_STALKER.shield!.duration + 0.1);
    for (let i = 0; i < 6 / DT; i++) e.update(DT, c);
    expect(e.shielded).toBe(false);
    e.hit(1, 16);
    until(e, c, () => e.shielded);
  });
});

describe('Chronari Drone (gunner)', () => {
  it('hovers out of a standing strike and keeps its distance', () => {
    const e = make(CHRONARI_DRONE);
    expect(e.hurtbox().y0).toBeGreaterThan(0.82 + 0.65); // top of a swing from the ground
    const c = ctx(18, { mayAttack: () => false });
    for (let i = 0; i < 6 / DT; i++) e.update(DT, c);
    expect(Math.abs(e.x - 18)).toBeGreaterThanOrEqual(CHRONARI_DRONE.keepAway! - 0.6);
  });

  it('follows with its aim, then locks it at least half a second before it fires', () => {
    const e = make(CHRONARI_DRONE);
    const p = { x: 15, y: 0.82, alive: true };
    until(e, ctx(0, { player: p }), () => e.state === 'prepareAttack');
    p.x = 14;
    e.update(DT, ctx(0, { player: p }));
    expect(e.aim!.x).toBe(14);
    let last = 14;
    let still = 0;
    while (e.state === 'prepareAttack') {
      p.x += 0.02;
      e.update(DT, ctx(0, { player: p }));
      if (e.aim && e.aim.x === last) still += DT;
      if (e.aim) last = e.aim.x;
    }
    expect(still).toBeGreaterThanOrEqual(MIN_TELEGRAPH - 2 * DT);
  });

  it('a strike during the aim stops the shot', () => {
    const e = make(CHRONARI_DRONE);
    until(e, ctx(15), () => e.telegraph > 0.5);
    expect(e.hit(1, 15)).toBe(1);
    expect(e.state).toBe('stagger');
    expect(e.aim).toBeNull();
  });

  it('switched off it drops within reach, stays down for its time however often it is hit, then wakes', () => {
    const e = make(CHRONARI_DRONE);
    until(e, ctx(15), () => e.state === 'chase');
    expect(e.disable(5)).toBe(true);
    expect(e.disable(5)).toBe(false);
    for (let i = 0; i < 1 / DT; i++) e.update(DT, ctx(15));
    expect(e.hurtbox().y0).toBeLessThan(0.2);
    e.hit(1, 15);
    const seen = until(e, ctx(15), () => !e.disabled, 4.1);
    expect(seen).toContain('rebooted');
    until(e, ctx(15), () => e.hover > 2.15, 1);
  });

  it('only machines can be switched off', () => {
    const e = make(CRYSTAL_STALKER);
    expect(e.disable(5)).toBe(false);
  });
});

/** The Level 8 fights with a standing (or scripted) player. */
function fight(def: typeof LOADING_DOCK_DRONE, x: number) {
  const cm = new CombatManager(STILLPOINT, [def]);
  cm.startLevel();
  const p = { x, y: 0.82, facing: 1, character: 'aaron' as CharacterId, era: 'present' as Era };
  const log: CombatEvent[] = [];
  const step = (seconds: number, over: { attack?: boolean; field?: boolean; each?: () => void } = {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      over.each?.();
      log.push(...cm.update(DT, { attackPressed: over.attack ?? false, player: p, field: over.field ? { active: true, x: p.x, y: p.y, radius: 4 } : null }));
    }
  };
  const types = () => log.map((e) => e.type);
  return { cm, p, log, step, types };
}

describe('Level 8 encounters', () => {
  it('are valid, optional and unrewarded, one enemy at a time; hints fit a phone', () => {
    expect(encountersForLevel(STILLPOINT.id)).toEqual([LOADING_HALL_STALKER, LOADING_DOCK_DRONE]);
    for (const d of encountersForLevel(STILLPOINT.id)) {
      expect(validateEncounter(d, STILLPOINT)).toEqual([]);
      expect(d.required).toBe(false);
      expect(d.reward.kind).toBe('none');
      expect(d.spawns).toHaveLength(1);
      for (const h of [d.hint!.keyboard, d.hint!.touch]) expect(h.length, h).toBeLessThanOrEqual(110);
      expect(d.hint!.touch).not.toMatch(/\([A-Z]\)/); // no keys on a phone
      const inside = (x: number) => x > d.arena.minX && x < d.arena.maxX;
      expect([...STILLPOINT.interactables!, ...STILLPOINT.doors!].filter((i) => inside(i.x))).toEqual([]);
    }
    // the first ends before the second begins
    expect(LOADING_HALL_STALKER.arena.maxX + LOADING_HALL_STALKER.leaveDistance).toBeLessThanOrEqual(LOADING_DOCK_DRONE.trigger.x - LOADING_DOCK_DRONE.trigger.w / 2);
  });

  it('a control post without a machine, or outside the arena, is refused', () => {
    expect(validateEncounter({ ...LOADING_HALL_STALKER, post: LOADING_DOCK_DRONE.post }, STILLPOINT).join()).toMatch(/outside the arena.*needs a machine/);
  });

  it('a strike on the shell reports a block, not a hit', () => {
    const f = fight(LOADING_HALL_STALKER, 111);
    f.step(12, { each: () => {
      const e = f.cm.enemies.active[0];
      f.cm.vitality.heal();
      if (e) f.p.facing = e.x > f.p.x ? 1 : -1;
    }, attack: true });
    expect(f.types()).toContain('enemyBlocked');
    expect(f.types()).toContain('enemyHit');
  });

  it('a standing player is hit by the bolt', () => {
    const f = fight(LOADING_DOCK_DRONE, 127);
    f.step(9);
    expect(f.types()).toContain('playerHurt');
  });

  it.each([['away from it', -1, 128], ['underneath it', 1, 128], ['underneath it (starting further off)', 1, 126]])('running %s 0.25 s after the aim locks dodges the bolt', (_n, dir, from) => {
    const f = fight(LOADING_DOCK_DRONE, from);
    const lockAt = CHRONARI_DRONE.attack.telegraph - CHRONARI_DRONE.attack.bolt!.lock;
    let fired = false;
    // until the first bolt is gone (running far away ends the fight, which removes it too)
    for (let i = 0; i < 12 / DT && !(fired && f.cm.bolts.live.length === 0); i++) {
      const e = f.cm.enemies.active[0];
      if (f.cm.bolts.live.length) fired = true;
      if (fired || (e?.state === 'prepareAttack' && e.fsm.elapsed > lockAt + 0.25)) f.p.x += dir * 6.2 * DT; // Aaron's running speed
      f.step(DT);
    }
    expect(fired).toBe(true);
    expect(f.types()).not.toContain('playerHurt');
  });

  it('real physics: a jump reaches the drone while it hovers', async () => {
    const s = await Sim.create(STILLPOINT);
    s.player.teleport(130, 0.82);
    s.step(20);
    let top = 0;
    s.jumpRun(1, () => { top = Math.max(top, s.pos.y); return false; }, 130.2);
    const swingTop = top + weaponFor('aaron').basic.height / 2;
    expect(swingTop).toBeGreaterThan(CHRONARI_DRONE.hover! + 0.2);
  });

  it('Kael\'s field slows bolts', () => {
    const time = (field: boolean) => {
      const f = fight(LOADING_DOCK_DRONE, 127);
      f.step(20, { each: () => f.cm.vitality.heal() });
      while (f.cm.bolts.live.length === 0) f.step(DT);
      f.log.length = 0;
      let n = 0;
      while (f.cm.bolts.live.length && n++ < 1000) f.step(DT, { field });
      return n;
    };
    expect(time(true)).toBeGreaterThan(time(false) * 1.3);
  });

  it('the post works for anyone, only during the fight, and recharges', () => {
    const f = fight(LOADING_DOCK_DRONE, 127);
    const post = LOADING_DOCK_DRONE.post!;
    expect(f.cm.nearPost(post.x, 0.82)).toBeNull(); // nothing to switch off yet
    f.step(3);
    f.p.x = post.x;
    f.p.character = 'aerin';
    expect(f.cm.usePost(127, 0.82)).toEqual([]); // too far
    expect(f.cm.usePost(post.x, 0.82).map((e) => e.type)).toEqual(['disabled']);
    expect(f.cm.usePost(post.x, 0.82)).toEqual([]);
    expect(f.cm.postReady(post.id)).toBe(false);
    f.step(post.duration + 0.1);
    expect(f.types()).toContain('rebooted');
    expect(f.cm.postReady(post.id)).toBe(false);
    f.step(post.recharge);
    expect(f.cm.postReady(post.id)).toBe(true);
  });

  it('the drone can be beaten: switch it off, walk over, strike', () => {
    const f = fight(LOADING_DOCK_DRONE, 127);
    f.step(3);
    f.p.x = LOADING_DOCK_DRONE.post!.x;
    f.cm.usePost(f.p.x, f.p.y);
    f.step(5, { attack: true, each: () => {
      const e = f.cm.enemies.active[0];
      if (!e) return;
      f.p.facing = e.x > f.p.x ? 1 : -1;
      if (Math.abs(e.x - f.p.x) > 1.2) f.p.x += f.p.facing * 6.2 * DT;
    } });
    expect(f.types()).toContain('cleared');
  });

  it('a respawn removes bolts and enemies and resets the post', () => {
    const f = fight(LOADING_DOCK_DRONE, 127);
    f.step(3);
    f.cm.usePost(LOADING_DOCK_DRONE.post!.x, 0.82);
    f.cm.respawn();
    expect(f.cm.enemies.count + f.cm.bolts.live.length).toBe(0);
    expect(f.cm.postReady('dock-post')).toBe(true);
  });

  it('real physics: the player runs through both fights to the goal without striking', async () => {
    const s = await Sim.create(STILLPOINT);
    s.level.mech.restore(null);
    const cm = new CombatManager(STILLPOINT, encountersForLevel(STILLPOINT.id));
    cm.startLevel();
    const log: CombatEvent[] = [];
    const orig = s.step.bind(s);
    s.step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        orig(1);
        log.push(...cm.update(DT, { attackPressed: false, player: { x: s.pos.x, y: s.pos.y, facing: s.player.facing, character: s.player.character, era: s.time.era }, field: null }));
      }
    };
    s.player.teleport(105, 0.82);
    s.step(20);
    let most = 0;
    for (const x of [111, 127]) {
      expect(s.run(1, (p) => p.x >= x, 6)).toBe(true);
      s.step(Math.round(3 / DT)); // linger until the enemy is there
      most = Math.max(most, cm.enemies.alive().length);
    }
    expect(s.run(1, () => s.level.query(s.pos.x, s.pos.y, s.time.era).goal !== undefined, 10)).toBe(true);
    expect(log.filter((e) => e.type === 'spawned').map((e) => (e.type === 'spawned' ? e.enemy.cfg.id : ''))).toEqual(['crystalStalker', 'chronariDrone']);
    expect(most).toBe(1);
    expect(log.some((e) => e.type === 'abandoned')).toBe(true);
    expect(log.some((e) => e.type === 'playerDown')).toBe(false);
  });
});
