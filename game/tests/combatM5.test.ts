import { describe, expect, it } from 'vitest';
import { CHARACTERS, CHARACTER_ORDER, type CharacterId } from '../src/config/characters';
import { FIXED_DT } from '../src/config/physics';
import { CombatManager, type CombatEvent, type CombatInput } from '../src/combat/CombatManager';
import { lessonFlag, lessonText, pendingLessons, SKILLS, skillFor, skillsOf, storyReached } from '../src/combat/CombatSkills';
import { earnedUpgrades, statsFor, UPGRADES, type UpgradeId } from '../src/combat/CombatUpgrades';
import { HOLD_TIME } from '../src/combat/SkillSystem';
import { WEAPONS } from '../src/combat/WeaponManager';
import { STILLWATER_GUARDIAN } from '../src/bosses/GuardianConfig';
import type { Enemy } from '../src/enemies/EnemyAI';
import { ENCOUNTERS, encounterUpgrade } from '../src/levels/data/encounters';
import { STILLPOINT } from '../src/levels/data/stillpointLaboratory';
import { STILLWATER_VAULT } from '../src/levels/data/stillwaterVault';
import type { Era } from '../src/time/TimeState';

/** Combat Milestone 5: weapons, the twelve combat skills, how they are learned, and upgrades. */
const DT = FIXED_DT;
const DUMMY = { ...ENCOUNTERS[5], trigger: { x: -900, y: 0, w: 1, h: 1 } }; // never starts by itself
const ARENA = { minX: 107.5, maxX: 121.5, groundY: 0 };

/** A fight in Level 8's hall: the player stands still at x 113, enemies are put where a test wants them. */
class Fight {
  m = new CombatManager(STILLPOINT, [DUMMY]);
  x = 113;
  facing = 1;
  era: Era = 'present';
  log: CombatEvent[] = [];
  constructor(readonly who: CharacterId, reached = 20) {
    this.m.reached = reached;
    this.m.startLevel();
  }
  put(id: string, x: number): Enemy {
    return this.m.enemies.spawn(id, x, 0, ARENA, -1, '')!;
  }
  step(over: Partial<CombatInput> = {}): CombatEvent[] {
    const ev = this.m.update(DT, { attackPressed: false, player: { x: this.x, y: 0.82, facing: this.facing, character: this.who, era: this.era }, field: null, ...over });
    this.log.push(...ev);
    return ev;
  }
  run(seconds: number, over: Partial<CombatInput> = {}): void {
    for (let i = 0; i < Math.round(seconds / DT); i++) this.step(over);
  }
  holdStrike(): void {
    this.step({ attackPressed: true, attackHeld: true });
    this.run(HOLD_TIME + 0.05, { attackHeld: true });
  }
  has(type: CombatEvent['type']): boolean {
    return this.log.some((e) => e.type === type);
  }
  casts(id: string): number {
    return this.log.filter((e) => e.type === 'skill' && e.skill.id === id).length;
  }
}
/** Step until an enemy's attack is about to land. */
function untilStrike(f: Fight, e: Enemy): void {
  for (let i = 0; i < 12 / DT && e.state !== 'attack'; i++) {
    if (e.state === 'prepareAttack' && e.fsm.elapsed + DT * 2 >= e.cfg.attack.telegraph) return;
    f.step();
  }
}

describe('Weapons and skills as data', () => {
  it('four distinct weapons, each with a model, a swing, an effect, three skills and upgrades', () => {
    const all = CHARACTER_ORDER.map((c) => WEAPONS[c]);
    for (const key of ['name', 'model', 'attackAnimation', 'color'] as const) expect(new Set(all.map((w) => w[key])).size).toBe(4);
    expect(new Set(all.map((w) => w.basic.range)).size).toBe(4);
    for (const w of all) {
      expect(w.skills.map((k) => k.slot)).toEqual(['skill', 'guard', 'power']);
      expect(w.skills.every((k) => k.character === w.character && k.cooldown > 0 && k.energyCost === 0)).toBe(true);
      expect(w.upgrades).toEqual(Object.values(UPGRADES));
    }
  });

  it('has the names of the brief', () => {
    const names = (c: CharacterId) => skillsOf(c).map((k) => k.name).sort();
    expect(names('aaron')).toEqual(['Temporal Guard', 'Time Pulse', 'Time Strike']);
    expect(names('aerin')).toEqual(['Nature Shield', 'Thorn Burst', 'Vine Snare']);
    expect(names('kael')).toEqual(['Slow Field', 'Temporal Counter', 'Time Slash']);
    expect(names('nyra')).toEqual(['Energy Barrier', 'Shock Pulse', 'Turret Module']);
  });

  it('teaches one move per level, never before the character joins or before Level 4', () => {
    for (const c of CHARACTER_ORDER) {
      const at = skillsOf(c).map((k) => k.unlockLevel);
      expect(new Set(at).size).toBe(3);
      expect(at.every((n) => n >= 4 && n >= CHARACTERS[c].unlockLevel)).toBe(true);
    }
  });

  it('story progress counts the level being played and the levels finished', () => {
    expect(storyReached(3, [1, 2])).toBe(3);
    expect(storyReached(3, [1, 2, 3, 4, 5, 6])).toBe(7); // replaying an early level keeps what was learned
    expect(storyReached(undefined, [])).toBe(0);
  });

  it('lessons come once, in order, and fit the hint strip', () => {
    expect(pendingLessons('aaron', 3, {})).toEqual([]);
    expect(pendingLessons('aaron', 5, {}).map((k) => k.id)).toEqual(['timePulse', 'temporalGuard']);
    expect(pendingLessons('aaron', 5, { [lessonFlag('timePulse')]: true }).map((k) => k.id)).toEqual(['temporalGuard']);
    for (const k of Object.values(SKILLS)) for (const touch of [true, false]) {
      expect(lessonText(k, touch).length, lessonText(k, touch)).toBeLessThanOrEqual(110);
      if (touch) expect(lessonText(k, touch)).not.toMatch(/\b(R|G|F)\b/);
    }
  });
});

describe('Skills are locked until learned', () => {
  it('in Level 3 the buttons do nothing', () => {
    const f = new Fight('aaron', 3);
    f.step({ skillPressed: true, guardPressed: true });
    f.holdStrike();
    expect(f.has('skill')).toBe(false);
    expect(f.m.snapshot().skills).toEqual([]);
    expect(f.has('swing')).toBe(true); // the plain strike still works
  });
  it('Level 4 has only the skill button; Level 7 has all three', () => {
    expect(new Fight('aaron', 4).m.snapshot().skills.map((s) => s.slot)).toEqual(['skill']);
    expect(new Fight('aaron', 7).m.snapshot().skills.map((s) => s.slot)).toEqual(['skill', 'guard', 'power']);
  });
});

describe('Aaron', () => {
  it('Time Pulse stops an attack on its way, hurts and pushes back, then recharges', () => {
    const f = new Fight('aaron');
    const e = f.put('thornCrawler', 114.2);
    for (let i = 0; i < 6 / DT && e.state !== 'prepareAttack'; i++) f.step();
    expect(e.state).toBe('prepareAttack');
    f.step({ skillPressed: true });
    expect(e.state).toBe('stagger');
    expect(e.health.hp).toBe(3);
    f.step({ skillPressed: true });
    expect(f.casts('timePulse')).toBe(1);
    expect(f.has('skillNotReady')).toBe(true);
    f.x = 90; // out of the way
    f.run(SKILLS.timePulse.cooldown);
    f.step({ skillPressed: true });
    expect(f.casts('timePulse')).toBe(2);
  });
  it('Temporal Guard stops the hit and slows the attacker', () => {
    const f = new Fight('aaron');
    const e = f.put('shadowling', 114);
    untilStrike(f, e);
    f.step({ guardPressed: true });
    f.run(0.4);
    expect(f.has('guarded')).toBe(true);
    expect(f.m.vitality.hp).toBe(5);
    expect(e.slowed).toBe(true);
  });
  it('without it the same attack hurts', () => {
    const f = new Fight('aaron');
    untilStrike(f, f.put('shadowling', 114));
    f.run(0.4);
    expect(f.m.vitality.hp).toBe(4);
  });
  it('Time Strike comes from holding, never from a tap, and breaks a shell', () => {
    const f = new Fight('aaron');
    const e = f.put('crystalStalker', 115.5);
    for (let i = 0; i < 6 / DT && !e.shielded; i++) f.step();
    expect(e.shielded).toBe(true);
    f.x = e.x - 2.2;
    f.step({ attackPressed: true, attackHeld: true });
    f.run(0.2);
    expect(f.casts('timeStrike')).toBe(0);
    f.run(0.5);
    f.x = e.x - 2.2;
    f.holdStrike();
    expect(f.casts('timeStrike')).toBe(1);
    expect(f.log.some((v) => v.type === 'shieldDown')).toBe(true);
    expect(e.health.hp).toBeLessThanOrEqual(3);
  });
});

describe('Aerin', () => {
  it('Vine Snare holds the nearest enemy ahead: it neither moves nor attacks', () => {
    const f = new Fight('aerin');
    const e = f.put('shadowling', 116);
    f.step({ skillPressed: true });
    expect(f.has('snared')).toBe(true);
    const x = e.x;
    f.run(SKILLS.vineSnare.duration - 0.1);
    expect(e.x).toBe(x);
    expect(f.has('enemyAttack')).toBe(false);
    f.run(1);
    expect(e.x).not.toBe(x);
  });
  it('pulls a drone down to where a strike reaches it', () => {
    const f = new Fight('aerin');
    const e = f.put('chronariDrone', 117);
    const up = e.hover;
    f.step({ skillPressed: true });
    f.run(1);
    expect(e.hover).toBeLessThan(up / 2);
  });
  it('a snare with nothing ahead is nearly free', () => {
    const f = new Fight('aerin');
    f.put('shadowling', 109); // behind
    f.step({ skillPressed: true });
    expect(f.log.some((e) => e.type === 'skill' && e.missed)).toBe(true);
    f.run(1.05);
    expect(f.m.skills.ready('vineSnare')).toBe(true);
  });
  it('Nature Shield takes one hit and is gone', () => {
    const f = new Fight('aerin');
    untilStrike(f, f.put('shadowling', 114));
    f.step({ guardPressed: true });
    f.run(0.4);
    expect(f.m.vitality.hp).toBe(5);
    expect(f.m.skills.guard).toBeNull();
  });
  it('Thorn Burst strikes both sides', () => {
    const f = new Fight('aerin');
    const [a, b] = [f.put('thornCrawler', 111.5), f.put('thornCrawler', 114.5)];
    f.x = 113;
    f.holdStrike();
    expect(a.health.hp).toBeLessThanOrEqual(2);
    expect(b.health.hp).toBeLessThanOrEqual(2);
  });
});

describe('Kael', () => {
  it('Slow Field stays where it was put and slows what is inside', () => {
    const f = new Fight('kael');
    const e = f.put('shadowling', 116);
    f.run(1.2);
    f.step({ skillPressed: true });
    const at = f.m.skills.field!.x;
    f.x = 111;
    const x0 = e.x;
    f.run(0.5);
    expect(f.m.skills.field!.x).toBe(at);
    expect(Math.abs(e.x - x0)).toBeLessThan(e.cfg.chaseSpeed * 0.5 * 0.4);
    f.run(SKILLS.slowField.duration);
    expect(f.m.skills.field).toBeNull();
  });
  it('Temporal Counter turns a well-timed hit back; too early does nothing', () => {
    const f = new Fight('kael');
    const e = f.put('shadowling', 114);
    untilStrike(f, e);
    f.step({ guardPressed: true });
    f.run(0.4);
    expect(f.m.vitality.hp).toBe(5);
    expect(e.health.hp).toBe(1);

    const g = new Fight('kael');
    const h = g.put('thornCrawler', 114);
    for (let i = 0; i < 6 / DT && h.state !== 'prepareAttack'; i++) g.step();
    g.step({ guardPressed: true }); // 0.9 s before the burst
    g.run(1.2);
    expect(g.m.vitality.hp).toBe(4);
  });
  it('a countered bolt goes back to the drone', () => {
    const f = new Fight('kael');
    const e = f.put('chronariDrone', 118);
    for (let i = 0; i < 15 / DT && !f.has('guarded') && f.m.vitality.hp === 5; i++) {
      const b = f.m.bolts.live[0];
      f.step({ guardPressed: Boolean(b && Math.hypot(b.x - f.x, b.y - 0.82) < 2) });
    }
    expect(f.has('guarded')).toBe(true);
    expect(e.health.hp).toBe(2);
  });
  it('Time Slash flies through everything ahead, once each', () => {
    const f = new Fight('kael');
    const [a, b] = [f.put('thornCrawler', 115.5), f.put('thornCrawler', 118)];
    f.holdStrike();
    f.run(1);
    expect([a.health.hp, b.health.hp]).toEqual([2, 2]);
    expect(f.m.skills.cut).toBeNull();
  });
});

describe('Nyra', () => {
  it('Shock Pulse switches a machine off and stuns the rest', () => {
    const f = new Fight('nyra');
    const drone = f.put('chronariDrone', 114.5);
    const crawler = f.put('thornCrawler', 112);
    f.step({ skillPressed: true });
    expect(drone.disabled).toBe(true);
    expect(crawler.state).toBe('stagger');
  });
  it('Turret Module shoots by itself and ends', () => {
    const f = new Fight('nyra');
    const e = f.put('thornCrawler', 118);
    f.holdStrike();
    f.run(SKILLS.turretModule.duration + 0.2);
    expect(f.log.filter((v) => v.type === 'turretShot').length).toBeGreaterThanOrEqual(3);
    expect(e.health.hp).toBeLessThanOrEqual(1);
    expect(f.m.skills.turret).toBeNull();
  });
  it('Energy Barrier stops bolts from ahead, not a hit from behind', () => {
    const f = new Fight('nyra');
    f.put('chronariDrone', 118);
    for (let i = 0; i < 15 / DT && !f.has('guarded') && f.m.vitality.hp === 5; i++) f.step({ guardPressed: f.m.bolts.live.length > 0 });
    expect(f.has('guarded')).toBe(true);
    expect(f.m.vitality.hp).toBe(5);

    const g = new Fight('nyra');
    untilStrike(g, g.put('shadowling', 112));
    g.step({ guardPressed: true }); // facing right, the enemy is on the left
    g.run(0.4);
    expect(g.m.vitality.hp).toBe(4);
  });
});

describe('Rules skills keep', () => {
  it('an enemy that is not in this age cannot be touched', () => {
    const f = new Fight('aaron');
    const e = f.put('shadowling', 114);
    f.era = 'past';
    f.step();
    f.step({ skillPressed: true });
    f.holdStrike();
    expect(e.health.hp).toBe(3);
  });
  it('the guardian: only while open, one strike at a time', () => {
    const m = new CombatManager(STILLWATER_VAULT, [], new Set(), STILLWATER_GUARDIAN);
    m.reached = 20;
    m.startLevel();
    const g = m.guardian!;
    const go = (over: Partial<CombatInput>, x = g.x - 1.5) => m.update(DT, { attackPressed: false, player: { x, y: 0.82, facing: 1, character: 'aaron', era: 'present' }, field: null, ...over });
    for (let i = 0; i < 60 / DT && g.state !== 'open'; i++) {
      m.vitality.heal();
      if (g.fighting && g.state !== 'reveal') m.skills.clear(); // pulse again and again while it is closed
      go({ skillPressed: g.fighting }, STILLWATER_GUARDIAN.home - 5.6);
    }
    expect(g.state).toBe('open');
    expect(g.hp).toBe(g.maxHp);
    m.skills.clear();
    go({ skillPressed: true });
    expect(g.hp).toBe(g.maxHp - 1);
  });
  it('a respawn clears everything skills left behind', () => {
    const f = new Fight('kael');
    f.step({ skillPressed: true, guardPressed: true });
    f.m.respawn();
    expect(f.m.snapshot().casts).toEqual({ guard: null, held: 0, field: null, cut: null, turret: null, barrier: null });
    expect(f.m.skills.ready('slowField')).toBe(true);
  });
  it('switching character ends the guard but not the cooldown', () => {
    const f = new Fight('aaron');
    f.step({ guardPressed: true });
    (f as { who: CharacterId }).who = 'aerin';
    f.step();
    expect(f.m.skills.guard).toBeNull();
    expect(f.m.skills.ready('temporalGuard')).toBe(false);
  });
});

describe('Weapon effects', () => {
  it('each weapon does its own thing to what it hits', () => {
    const after = (who: CharacterId, id = 'shadowling') => {
      const f = new Fight(who);
      const e = f.put(id, 114);
      if (id === 'chronariDrone') e.disable(2), f.run(1);
      f.step({ attackPressed: true });
      f.run(0.12);
      return e;
    };
    expect(after('kael').slowed).toBe(true);
    expect(after('aaron').slowed).toBe(false);
    expect(Math.abs(after('aerin').vx)).toBeGreaterThan(Math.abs(after('aaron').vx));
  });
});

describe('Upgrades', () => {
  it('each fight that teaches gives a different one; none is a Ruby', () => {
    const teach = ENCOUNTERS.filter((e) => e.reward.kind !== 'none');
    const ups = teach.map(encounterUpgrade);
    expect(new Set(ups).size).toBe(teach.length);
    expect(new Set(ups)).toEqual(new Set(Object.keys(UPGRADES)));
    expect(ENCOUNTERS.every((e) => e.reward.kind !== 'ruby')).toBe(true);
    expect(new Set(Object.values(UPGRADES).map((u) => u.category))).toEqual(new Set(['effect', 'cooldown', 'range', 'environment', 'defence']));
  });
  it('come from fights already in the save, so winning again adds nothing', () => {
    expect(earnedUpgrades(new Set())).toEqual(new Set());
    expect(earnedUpgrades(new Set(['l3-root-yard', 'unknown']))).toEqual(new Set(['quickHands']));
  });
  it('change what they say they change', () => {
    const all = statsFor(new Set(Object.keys(UPGRADES) as UpgradeId[]));
    expect(statsFor(new Set())).toEqual({ recover: 1, cooldown: 1, range: 1, guard: 1, power: 0, skillBreaks: false, post: 1 });
    expect(all.cooldown).toBeLessThan(1);
    const f = new Fight('aaron');
    f.m.setUpgrades(new Set<UpgradeId>(['deepForce', 'shellbreaker', 'swiftRenewal']));
    const e = f.put('crystalStalker', 115.5);
    for (let i = 0; i < 6 / DT && !e.shielded; i++) f.step();
    f.x = e.x - 1.5;
    f.step({ skillPressed: true });
    expect(e.shielded).toBe(false); // Shellbreaker
    f.x = 90;
    f.run(SKILLS.timePulse.cooldown * 0.8 + 0.05);
    expect(f.m.skills.ready('timePulse')).toBe(true); // Swift Renewal
  });
});
it('skillFor finds the one skill of a slot', () => expect(skillFor('nyra', 'guard').id).toBe('energyBarrier'));
