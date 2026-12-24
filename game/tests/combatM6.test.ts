import { describe, expect, it } from 'vitest';
import { Guardian, type GuardianEvent } from '../src/bosses/Guardian';
import { PLATE_PATIENCE, WARDEN, WARD_PATIENCE } from '../src/bosses/GuardianConfig';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { EncounterManager } from '../src/combat/EncounterManager';
import { playerBox } from '../src/combat/DamageSystem';
import { TEMPORAL_FIELD } from '../src/config/abilities';
import type { CharacterId } from '../src/config/characters';
import { FIXED_DT } from '../src/config/physics';
import { MEMORY_PHANTOM, MIN_TELEGRAPH, RIFT_HOUND } from '../src/enemies/EnemyConfig';
import { enemyAllowedIn } from '../src/enemies/EnemyRegistry';
import type { Enemy } from '../src/enemies/EnemyAI';
import { encountersForLevel, GEAR_STREET_HOUNDS, WORKSHOP_PHANTOMS } from '../src/levels/data/encounters';
import { GEAR_STREET } from '../src/levels/data/gearStreet';
import { WARDENS_WORKS } from '../src/levels/data/wardensWorks';
import { WORKSHOP } from '../src/levels/data/workshop';
import type { LevelDef } from '../src/levels/LevelData';
import type { Era } from '../src/time/TimeState';
import { Sim } from './helpers/sim';

/** Enemy Milestone 6: Rift Hound, Memory Phantom, and the Warden. */
const DT = 1 / 60;

/** A combat manager on its own, with a player who stands where told. */
function arena(level: LevelDef, x: number) {
  const cm = new CombatManager(level, encountersForLevel(level.id));
  cm.startLevel();
  const log: CombatEvent[] = [];
  const at = { x, y: 0.82, facing: 1 as 1 | -1, character: 'aaron' as CharacterId, era: 'present' as Era };
  const step = (n = 1, attackPressed = false, revealed = false) => {
    for (let i = 0; i < n; i++) {
      cm.vitality.heal();
      log.push(...cm.update(DT, { attackPressed: attackPressed && i === 0, player: at, field: null, revealed } as Parameters<CombatManager['update']>[1]));
    }
  };
  const until = (ok: () => boolean, max = 20) => {
    for (let i = 0; i < max / DT && !ok(); i++) step();
    expect(ok()).toBe(true);
  };
  return { cm, log, at, step, until, first: () => cm.enemies.active[0] as Enemy };
}

describe('Advanced tier, second half', () => {
  it('the hound appears from Level 9, the phantom from Level 10, with fair warnings and plain damage', () => {
    for (const [c, n] of [[RIFT_HOUND, 9], [MEMORY_PHANTOM, 10]] as const) {
      expect(enemyAllowedIn(c, n - 1)).toBe(false);
      expect(enemyAllowedIn(c, n)).toBe(true);
      expect(c.attack.telegraph).toBeGreaterThanOrEqual(MIN_TELEGRAPH);
      expect(c.attack.damage).toBe(1);
    }
  });
});

describe('Rift Hound (tracker)', () => {
  const hunt = () => {
    const a = arena(GEAR_STREET, 88);
    a.until(() => a.first()?.state === 'chase');
    return a;
  };
  it('turns with the player during the wind-up, but not once the leap is set', () => {
    const a = hunt();
    a.until(() => a.first().state === 'prepareAttack');
    const e = a.first();
    const was = e.facing;
    a.at.x = e.x + was * -2;
    a.step(3);
    expect(e.facing).toBe(-was);
    a.until(() => e.fsm.elapsed > e.cfg.attack.telegraph - e.cfg.turnLock! + 0.02);
    const set = e.facing;
    a.at.x = e.x - set * 2;
    a.step(3);
    expect(e.facing).toBe(set);
  });
  it('the bell draws it away: it runs there, does not attack, and can be struck; then the bell rests', () => {
    const a = hunt();
    const bell = GEAR_STREET_HOUNDS.post!;
    a.at.x = bell.x;
    expect(a.cm.nearPost(bell.x, 0.82)).toBe(bell);
    expect(a.cm.postPrompt(bell)).toEqual({ text: 'Ring the bell', ready: true });
    const ev = a.cm.usePost(bell.x, 0.82);
    expect(ev.map((e) => e.type)).toEqual(['bell', 'distracted']);
    const e = a.first();
    a.at.x = bell.x + 5;
    const from = a.log.length;
    a.step(Math.round((bell.duration - 0.2) / DT));
    expect(e.distracted).toBe(true);
    expect(Math.abs(e.x - bell.x)).toBeLessThan(1);
    expect(a.log.slice(from).some((x) => x.type === 'telegraph')).toBe(false);
    expect(e.vulnerable).toBe(true);
    expect(a.cm.usePost(bell.x, 0.82)).toEqual([]); // it is still humming
    a.step(30);
    expect(e.distracted).toBe(false);
    a.until(() => a.cm.postReady(bell.id));
  });
  it('only creatures with keen ears listen', () => {
    const p = arena(WORKSHOP, 42);
    p.until(() => p.first()?.state === 'chase');
    expect(p.first().distract(45, 3)).toBe(false);
    expect(new EncounterManager([]).defs).toEqual([]);
  });
});

describe('Memory Phantom (mimic)', () => {
  const split = () => {
    const a = arena(WORKSHOP, 42.5);
    a.until(() => a.log.some((e) => e.type === 'split'));
    a.until(() => a.first().decoys.length > 0);
    return a;
  };
  it('vanishes and returns as one of three, some distance from the player, and waits before it strikes', () => {
    const a = split();
    const e = a.first();
    expect(e.decoys).toHaveLength(2);
    for (const x of [e.x, ...e.decoys.map((d) => d.x)]) expect(Math.abs(x - a.at.x)).toBeGreaterThan(3);
    const n = a.log.length;
    a.step(36);
    expect(a.log.slice(n).some((x) => x.type === 'telegraph')).toBe(false);
  });
  it('the echoes never hurt: standing in them costs nothing', () => {
    const a = split();
    const e = a.first();
    a.step(200);
    for (const d of e.decoys) expect(playerBox(d.x, 0.82)).toBeTruthy();
    // every hurt in the whole fight came from the real one
    for (const h of a.log.filter((x) => x.type === 'playerHurt')) expect((h as { fromX: number }).fromX).toBeCloseTo(e.x, 0);
  });
  it('a strike bursts an echo and never harms the real one; finding the real one ends the trick', () => {
    const a = split();
    const e = a.first();
    const hp = e.health.hp;
    a.at.x = e.decoys[0].x - 0.8;
    a.at.facing = 1;
    a.step(1, true);
    a.step(20);
    expect(a.log.filter((x) => x.type === 'echoPopped')).toHaveLength(1);
    expect(e.decoys).toHaveLength(1);
    expect(e.health.hp).toBe(hp);
    e.hit(1, 1);
    expect(e.decoys).toHaveLength(0);
  });
  it('takes a different place from time to time', () => {
    const a = split();
    const sides = new Set<number>();
    for (let i = 0; i < 6; i++) {
      const e = a.first();
      sides.add(Math.round((e.x - a.at.x) * 10));
      e.decoys.forEach((d) => e.popDecoy(d));
      const n = a.log.filter((x) => x.type === 'reappear').length;
      a.until(() => a.log.filter((x) => x.type === 'reappear').length > n, 40);
    }
    expect(sides.size).toBeGreaterThan(1);
  });
});

// ---------------------------------------------------------------- the Warden

const mid = (WARDEN.arena.minX + WARDEN.arena.maxX) / 2;
const at = (x: number, era: Era = 'present') => ({ player: { x, y: 0.82, alive: true, era }, timeScale: 1, inField: false });
function until(g: Guardian, ok: () => boolean, c = at(mid - 4), max = 40): GuardianEvent[] {
  const ev: GuardianEvent[] = [];
  for (let i = 0; i < max / DT && !ok(); i++) ev.push(...g.update(DT, c));
  expect(ok(), `timed out in ${g.state}`).toBe(true);
  return ev;
}
function toPhase(i: number): Guardian {
  const g = new Guardian(WARDEN);
  until(g, () => g.state === 'approach');
  while (g.phaseIndex < i) {
    const p = g.phaseIndex;
    if (g.sealed) g.overload(); else until(g, () => g.state === 'open');
    while (g.state === 'open') g.hit(1, g.wardEra === 'present' ? 'past' : 'present', false);
    until(g, () => g.phaseIndex > p && g.state === 'approach');
  }
  return g;
}

describe('The Warden', () => {
  it('has four phases, each with a name and a short hint for keyboard and touch', () => {
    expect(WARDEN.phases).toHaveLength(4);
    for (const p of WARDEN.phases) for (const h of [p.hint.keyboard, p.hint.touch]) expect(h.length, h).toBeLessThanOrEqual(110);
    for (const p of WARDEN.phases) expect(p.hint.touch).not.toMatch(/\([A-Z]\)/);
    for (const x of [WARDEN.texts.found, WARDEN.texts.closed, WARDEN.texts.plated!, WARDEN.texts.sleeps]) expect(x.length).toBeLessThanOrEqual(90);
  });

  it('steam: only lit grates hurt, there is always room between them, and the sets take turns', () => {
    const v = WARDEN.vents!;
    const gap = v.xs[2] - v.xs[0] - 2 * v.halfWidth; // between two lit grates
    expect(gap).toBeGreaterThan(0.64 + 1.5);
    for (const p of WARDEN.phases) expect(p.telegraph * 6.2).toBeGreaterThan(2 * v.halfWidth + 0.64); // time to step off
    const g = toPhase(0);
    const seen: number[] = [];
    for (let i = 0; i < 2; i++) {
      until(g, () => g.state === 'strike' && g.attack === 'vents');
      seen.push(g.ventSet);
      const lit = g.litVents;
      expect(g.strikeAt(playerBox((lit[0] + lit[1]) / 2, 0.82), 'present')).toBeNull();
      expect(g.strikeAt(playerBox(lit[1], 0.82), 'past')).toMatchObject({ damage: 1 });
      expect(g.strikeAt(playerBox(lit[1], 0.82), 'past')).toBeNull(); // once
      until(g, () => g.state === 'approach');
    }
    expect(new Set(seen).size).toBe(2);
  });

  it('sealed: the hatch stays shut after an attack; an overload opens it at once', () => {
    const g = toPhase(1);
    expect(g.sealed).toBe(true);
    until(g, () => g.state === 'rest');
    expect(g.hit(1, 'present', false)[0]).toMatchObject({ type: 'guardianBlocked', reason: 'plated' });
    expect(g.overload().map((e) => e.type)).toEqual(['guardianOverload', 'guardianOpens']);
    expect(g.hit(1, 'present', false)[0].type).toBe('guardianHit');
    expect(g.overload()).toEqual([]); // already open
  });
  it('no one can be stuck before a sealed hatch: the pressure opens it', () => {
    const g = toPhase(1);
    const ev = until(g, () => g.state === 'open', at(mid - 4), 60).map((e) => e.type);
    expect(ev).toContain('plateBursts');
    expect(PLATE_PATIENCE).toBeGreaterThan(1);
    expect(WARD_PATIENCE).toBeGreaterThan(1);
  });
  it('posts work only in the sealed phase, and only when it stands close', () => {
    const cm = new CombatManager(WARDENS_WORKS, encountersForLevel(WARDENS_WORKS.id), new Set(), WARDEN);
    cm.startLevel();
    const g = cm.guardian!;
    const post = WARDEN.posts![0];
    expect(cm.posts).toContain(post);
    expect(cm.nearPost(post.x, 0.82)).toBeNull();
    Object.assign(g, { phaseIndex: 1, state: 'approach', x: post.x + 8 });
    expect(cm.nearPost(post.x, 0.82)).toBe(post);
    expect(cm.postPrompt(post)).toEqual({ text: 'Lead the Warden closer', ready: false });
    expect(cm.usePost(post.x, 0.82)).toEqual([]);
    g.x = post.x + 2;
    expect(cm.postPrompt(post)).toEqual({ text: 'Overload the Warden', ready: true });
    expect(cm.usePost(post.x, 0.82).map((e) => e.type)).toEqual(['guardianOverload', 'guardianOpens']);
    expect(cm.nearPost(post.x, 0.82)).toBeNull();
    expect(cm.postReady(post.id)).toBe(false);
  });
  it('never leaves its hall and always opens again, wherever the player runs', () => {
    for (const phase of [0, 1, 3]) {
      const g = toPhase(phase);
      let opens = 0;
      for (let i = 0; i < 90 / DT; i++) {
        for (const e of g.update(DT, at(mid + 9 * Math.sin(i / 200)))) if (e.type === 'guardianOpens') opens++;
        expect(g.x).toBeGreaterThanOrEqual(WARDEN.arena.minX);
        expect(g.x).toBeLessThanOrEqual(WARDEN.arena.maxX);
      }
      expect(opens, `phase ${phase}`).toBeGreaterThan(phase === 1 ? 3 : 10);
    }
  });
});

/** The real level, physics and combat manager, played by a simple but honest bot. */
describe('Level 11 played to the Time Spear', () => {
  type Style = 'posts' | 'pulse' | 'patient';
  async function play(character: CharacterId, style: Style) {
    const s = await Sim.create(WARDENS_WORKS);
    s.level.mech.restore(null);
    s.player.setCharacter(character);
    const cm = new CombatManager(WARDENS_WORKS, encountersForLevel(WARDENS_WORKS.id), new Set(), WARDEN);
    cm.startLevel(encountersForLevel(WARDENS_WORKS.id).map((e) => e.id));
    const g = cm.guardian!;
    const v = WARDEN.vents!;
    const log: CombatEvent[] = [];
    const { minX, maxX } = WARDEN.arena;
    s.player.teleport(minX - 2, STAND);
    s.step(20);
    let jump = 0;
    let falls = 0;
    for (let i = 0; i < 400 / FIXED_DT && g.spear !== 'free'; i++) {
      const p = s.pos;
      const dx = g.x - p.x;
      const toward = Math.sign(dx) || 1;
      let x = 0;
      let attackPressed = false;
      let skillPressed = false;
      const wave = g.waves.some((w) => w.era === s.time.era && Math.sign(p.x - w.x) === w.dir && Math.abs(p.x - w.x) < 1.8);
      const lit = g.attack === 'vents' && (g.state === 'windup' || g.state === 'strike') ? g.litVents : [];
      const over = lit.find((c) => Math.abs(c - p.x) < v.halfWidth + 0.45);
      const post = WARDEN.posts!.reduce((a, b) => (Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b));
      if (g.state === 'asleep') x = 1;
      else if (lit.length) {
        if (over !== undefined) x = p.x >= over ? (over + 1.4 < maxX - 0.4 ? 1 : -1) : over - 1.4 > minX - 1 ? -1 : 1;
      } else if (g.state === 'windup' && g.attack !== 'wave' && Math.abs(dx) < 3.4) x = p.x < minX + 1 ? 1 : p.x > maxX - 1 ? -1 : -toward;
      else if (g.sealed && style === 'posts') {
        if (Math.abs(p.x - post.x) > 0.6) x = Math.sign(post.x - p.x);
        else if (cm.nearPost(p.x, p.y) && cm.postPrompt(post).ready) log.push(...cm.usePost(p.x, p.y));
      } else if (g.sealed && style === 'pulse') {
        if (Math.abs(dx) > 2) x = toward; else skillPressed = true;
      } else if (g.state === 'open' && !wave) {
        if (g.warded(s.time.era, false)) s.shift();
        if (Math.abs(dx) > 1.5) x = toward;
        else if (s.player.facing !== toward) x = toward * 0.3;
        else attackPressed = !g.warded(s.time.era, false);
      }
      if (wave && s.player.move.grounded) jump = 20;
      s.script.x = x;
      if (jump-- > 0) s.script.down.add('jump'); else s.script.down.delete('jump');
      s.step();
      const q = s.pos;
      const ev = cm.update(FIXED_DT, {
        attackPressed, skillPressed,
        player: { x: q.x, y: q.y, facing: s.player.facing, character, era: s.time.era },
        field: s.field.active ? { active: true, x: q.x, y: q.y, radius: TEMPORAL_FIELD.radius } : null,
      } as Parameters<CombatManager['update']>[1]);
      log.push(...ev);
      if (ev.some((e) => e.type === 'playerDown')) {
        falls++;
        cm.respawn();
        s.player.teleport(minX - 2, STAND);
      }
    }
    s.script.down.delete('jump');
    s.goTo(WARDEN.spear.x);
    return { log, falls, claimed: g.claim(s.pos.x, s.pos.y), count: (t: string) => log.filter((e) => e.type === t).length };
  }
  const STAND = 0.82;

  it('Aaron alone wins with the posts, and takes the spear', async () => {
    const r = await play('aaron', 'posts');
    expect(r.falls).toBeLessThanOrEqual(3);
    expect(r.count('guardianOverload')).toBeGreaterThan(0);
    expect(r.count('guardianFalls')).toBe(1);
    expect(r.claimed).toBe(true);
  }, 60000);
  it('Nyra\'s Shock Pulse opens the sealed hatch', async () => {
    const r = await play('nyra', 'pulse');
    expect(r.falls).toBeLessThanOrEqual(3);
    expect(r.count('guardianOverload')).toBeGreaterThan(0);
    expect(r.claimed).toBe(true);
  }, 60000);
  it('someone who never finds the posts still gets through', async () => {
    const r = await play('kael', 'patient');
    expect(r.count('plateBursts')).toBeGreaterThan(0);
    expect(r.count('guardianOverload')).toBe(0);
    expect(r.claimed).toBe(true);
  }, 60000);
});

describe('The teaching fights', () => {
  it('never have more creatures out than they say', () => {
    for (const [level, d] of [[GEAR_STREET, GEAR_STREET_HOUNDS], [WORKSHOP, WORKSHOP_PHANTOMS]] as const) {
      const a = arena(level, d.trigger.x);
      let most = 0;
      for (let i = 0; i < 30 / DT; i++) { a.step(); most = Math.max(most, a.cm.enemies.active.length); }
      expect(most).toBe(d.maxActive);
    }
  });
  it('bring one new creature at a time', () => {
    for (const d of [GEAR_STREET_HOUNDS, WORKSHOP_PHANTOMS]) {
      expect(d.maxActive).toBe(1);
      expect(new Set(d.spawns.map((s) => s.enemy)).size).toBe(1);
    }
  });
});
