import { describe, expect, it } from 'vitest';
import { ECHO_WISP, SHADOWLING, MIN_TELEGRAPH, THORN_CRAWLER } from '../src/enemies/EnemyConfig';
import { ENEMIES, PLANNED_ENEMIES, enemyAllowedIn, getEnemy, tierForLevel } from '../src/enemies/EnemyRegistry';
import { EnemyStateMachine } from '../src/enemies/EnemyStateMachine';
import { Enemy, type AIContext, type GroundProbe } from '../src/enemies/EnemyAI';
import { EnemyManager, MAX_ACTIVE_ENEMIES } from '../src/enemies/EnemyManager';
import { EnemySpawner, MIN_SPAWN_DISTANCE, WARNING_TIME, groundProbeForLevel } from '../src/enemies/EnemySpawner';
import { resolveEnemyAttacks } from '../src/enemies/EnemyCombat';
import { AttackSystem } from '../src/combat/AttackSystem';
import { PlayerVitality, playerBox } from '../src/combat/DamageSystem';
import { WEAPONS } from '../src/combat/WeaponManager';
import { FIELD_ENEMY_TIME_SCALE, enemyExistsIn, fieldTimeScale } from '../src/combat/AbilityCombat';
import { EncounterManager, validateEncounter } from '../src/combat/EncounterManager';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { BOSSES } from '../src/combat/BossManager';
import { ENCOUNTERS, RUBY_FIRST_LEVEL, THORNWOOD_ROOT_YARD, encountersForLevel, type EncounterDef } from '../src/levels/data/encounters';
import { CAMPAIGN_LEVELS, campaignLevel } from '../src/levels/campaign';
import { THORNWOOD } from '../src/levels/data/thornwood';
import { CHARACTERS } from '../src/config/characters';

const DT = 1 / 60;
const FLAT: GroundProbe = { canStand: () => true, blocked: () => false };

function ctx(px: number, over: Partial<AIContext> = {}): AIContext {
  return { player: { x: px, y: 0.82, alive: true }, ground: FLAT, mayAttack: () => true, timeScale: 1, dormant: false, ...over };
}
function shadowling(x = 10, bounds = { minX: 0, maxX: 30 }): Enemy {
  const e = new Enemy(SHADOWLING);
  e.spawn(x, 0, bounds, -1);
  return e;
}
/** Step an enemy for `seconds`, returning every state it was in. */
function run(e: Enemy, seconds: number, c: AIContext | (() => AIContext)): string[] {
  const seen: string[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    e.update(DT, typeof c === 'function' ? c() : c);
    if (seen[seen.length - 1] !== e.state) seen.push(e.state);
  }
  return seen;
}

describe('Enemy registry and progression', () => {
  it('Levels 1–2 have no enemy tier; Levels 3–7 are basic; later bands are reserved', () => {
    expect(tierForLevel(1)).toBeNull();
    expect(tierForLevel(2)).toBeNull();
    for (const n of [3, 4, 5, 6, 7]) expect(tierForLevel(n)).toBe('basic');
    expect(tierForLevel(8)).toBe('advanced');
    expect(tierForLevel(16)).toBe('elite');
    expect(tierForLevel(31)).toBe('legendary');
    expect(tierForLevel(50)).toBe('legendary');
  });

  it('three basic enemies are playable: Shadowling from L3, Thorn Crawler from L4, Echo Wisp from L5', () => {
    const basic = Object.values(ENEMIES).filter((c) => c.tier === 'basic');
    expect(basic.map((c) => c.id)).toEqual(['shadowling', 'thornCrawler', 'echoWisp']);
    expect(enemyAllowedIn(SHADOWLING, 2)).toBe(false);
    expect(enemyAllowedIn(SHADOWLING, 3)).toBe(true);
    expect(enemyAllowedIn(SHADOWLING, 8)).toBe(true); // earlier tiers may still join later fights
    expect(enemyAllowedIn(THORN_CRAWLER, 3)).toBe(false);
    expect(enemyAllowedIn(THORN_CRAWLER, 4)).toBe(true);
    expect(enemyAllowedIn(ECHO_WISP, 4)).toBe(false);
    expect(enemyAllowedIn(ECHO_WISP, 5)).toBe(true);
    expect(enemyAllowedIn(ECHO_WISP, 7)).toBe(true);
    expect(enemyAllowedIn(ECHO_WISP, 8)).toBe(true);
    // distinct behaviours, not just different numbers
    expect(new Set(Object.values(ENEMIES).map((c) => c.behavior)).size).toBe(Object.keys(ENEMIES).length);
  });

  it('the elite enemies are not built yet: reserved for Level 16+ and cannot spawn', () => {
    expect(PLANNED_ENEMIES.map((p) => p.name)).toEqual(['Fracture Beast', 'Temporal Sentinel', 'Void Stalker', 'Chrono Warden']);
    expect(PLANNED_ENEMIES.every((p) => p.tier === 'elite' && p.firstLevel === 16)).toBe(true);
    for (const p of PLANNED_ENEMIES) expect(getEnemy(p.id)).toBeUndefined();
    const m = new EnemyManager(FLAT);
    expect(m.spawn('fractureBeast', 5, 0, { minX: 0, maxX: 10 }, 1)).toBeNull();
  });

  it('every attack telegraph is at least the fairness floor', () => {
    for (const c of Object.values(ENEMIES)) expect(c.attack.telegraph).toBeGreaterThanOrEqual(MIN_TELEGRAPH);
  });

  it('bosses belong to Chapters 4, 5, 7 and 8; the Warden and the Echo Guardian are built', () => {
    expect(BOSSES.map((b) => [b.name, b.chapter])).toEqual([['Warden', 4], ['Echo Guardian', 5], ['Collapsed Core', 7], ['The Keeper', 8]]);
    expect(BOSSES.filter((b) => b.implemented).map((b) => b.name)).toEqual(['Warden', 'Echo Guardian']);
  });
});

describe('Enemy state machine', () => {
  it('refuses transitions that would skip the telegraph', () => {
    expect(EnemyStateMachine.canGo('patrol', 'attack')).toBe(false);
    expect(EnemyStateMachine.canGo('chase', 'attack')).toBe(false);
    expect(EnemyStateMachine.canGo('chase', 'prepareAttack')).toBe(true);
    expect(EnemyStateMachine.canGo('prepareAttack', 'attack')).toBe(true);
  });

  it('a hit can interrupt any living state; defeated is final', () => {
    for (const s of ['idle', 'patrol', 'detect', 'chase', 'prepareAttack', 'attack', 'recover', 'stagger'] as const) {
      expect(EnemyStateMachine.canGo(s, 'stagger')).toBe(true);
      expect(EnemyStateMachine.canGo(s, 'defeated')).toBe(true);
    }
    const f = new EnemyStateMachine();
    f.go('defeated');
    expect(f.go('patrol')).toBe(false);
    expect(f.state).toBe('defeated');
  });
});

describe('Shadowling AI', () => {
  it('patrols, then detects a player in range with a visible pause before chasing', () => {
    const e = shadowling(10);
    expect(run(e, 1.2, ctx(30))).toEqual(['idle', 'patrol']);
    const seen = run(e, 0.3, ctx(e.x + 5));
    expect(seen[0]).toBe('detect');
    expect(e.vx).toBe(0);
    run(e, SHADOWLING.detectTime, ctx(e.x + 5));
    expect(e.state).toBe('chase');
  });

  it('does not notice a player beyond its detection range', () => {
    const e = shadowling(10);
    run(e, 3, ctx(10 + SHADOWLING.detectRange + 1));
    expect(['idle', 'patrol']).toContain(e.state);
  });

  it('winds up for the full telegraph before the hit box goes live', () => {
    const e = shadowling(10);
    const px = 11.2;
    let windup = 0;
    let attackSeenAfter = -1;
    for (let i = 0; i < 240; i++) {
      e.update(DT, ctx(px));
      if (e.state === 'prepareAttack') windup += DT;
      if (e.attackBox() && attackSeenAfter < 0) attackSeenAfter = windup;
    }
    expect(attackSeenAfter).toBeGreaterThanOrEqual(SHADOWLING.attack.telegraph - 1e-6);
    expect(attackSeenAfter).toBeGreaterThanOrEqual(MIN_TELEGRAPH);
  });

  it('an attack lands once; stepping out of reach during the wind-up dodges it', () => {
    const e = shadowling(10);
    const near = () => ctx(11.1);
    let hits = 0;
    for (let i = 0; i < 120; i++) {
      e.update(DT, near());
      hits += resolveEnemyAttacks([e], playerBox(11.1, 0.82)).length;
    }
    expect(hits).toBe(1);

    const d = shadowling(10);
    let px = 11.1;
    let dodged = 0;
    for (let i = 0; i < 120; i++) {
      if (d.state === 'prepareAttack') px = 14; // the player reacts to the glow
      d.update(DT, ctx(px));
      dodged += resolveEnemyAttacks([d], playerBox(px, 0.82)).length;
    }
    expect(dodged).toBe(0);
  });

  it('a hit staggers it out of a wind-up and knocks it back; three hits defeat it', () => {
    const e = shadowling(10);
    while (e.state !== 'prepareAttack') e.update(DT, ctx(11.1));
    expect(e.hit(1, 11.1)).toBe(1);
    expect(e.state).toBe('stagger');
    expect(e.vx).toBeLessThan(0); // pushed away from the player on its right
    expect(e.hit(1, 11.1)).toBe(0); // hit guard: one swing can't count twice
    run(e, 0.2, ctx(11.1));
    expect(e.hit(1, 11.1)).toBe(1);
    run(e, 0.2, ctx(11.1));
    expect(e.hit(1, 11.1)).toBe(1);
    expect(e.state).toBe('defeated');
    expect(e.hit(1, 11.1)).toBe(0);
    run(e, SHADOWLING.defeatTime + 0.05, ctx(11.1));
    expect(e.finished).toBe(true);
  });

  it('never leaves its arena while chasing', () => {
    const e = shadowling(10, { minX: 5, maxX: 15 });
    run(e, 6, ctx(25));
    expect(e.x).toBeLessThanOrEqual(15);
    run(e, 6, ctx(-10));
    expect(e.x).toBeGreaterThanOrEqual(5);
  });

  it('gives up the chase when the player gets away', () => {
    const e = shadowling(10, { minX: 0, maxX: 40 });
    run(e, 1, ctx(14));
    expect(e.state).toBe('chase');
    // the player outruns it (6.2/s against its 3.1/s chase): always well out of range
    const seen = run(e, SHADOWLING.loseTime + 0.5, () => ctx(e.x + SHADOWLING.loseRange + 2));
    expect(seen).toContain('patrol');
  });

  it('is dormant in the Past: frozen, harmless and untouchable (Time Shift)', () => {
    expect(enemyExistsIn(SHADOWLING, 'present')).toBe(true);
    expect(enemyExistsIn(SHADOWLING, 'past')).toBe(false);
    const e = shadowling(10);
    while (e.state !== 'attack') e.update(DT, ctx(11.1));
    const x = e.x;
    e.update(DT, ctx(11.1, { dormant: true }));
    expect(e.attackBox()).toBeNull();
    expect(resolveEnemyAttacks([e], playerBox(11.1, 0.82))).toHaveLength(0);
    expect(e.hit(1, 11.1)).toBe(0);
    run(e, 2, ctx(11.1, { dormant: true }));
    expect(e.x).toBe(x);
  });

  it("Kael's temporal field slows enemies inside it", () => {
    const f = { active: true, x: 10, y: 1, radius: 3 };
    expect(fieldTimeScale(f, 11, 0.5)).toBe(FIELD_ENEMY_TIME_SCALE);
    expect(fieldTimeScale(f, 20, 0.5)).toBe(1);
    expect(fieldTimeScale({ ...f, active: false }, 11, 0.5)).toBe(1);
    const slow = shadowling(10);
    const fast = shadowling(10);
    run(slow, 0.5, ctx(30, { timeScale: FIELD_ENEMY_TIME_SCALE }));
    run(fast, 0.5, ctx(30));
    expect(slow.fsm.elapsed).toBeLessThan(fast.fsm.elapsed);
  });
});

describe('Level 3 ground awareness', () => {
  const g = groundProbeForLevel(THORNWOOD, 'present');
  it('stands on the root yard and the Present log, not over the bramble gap', () => {
    expect(g.canStand(70, 0)).toBe(true);
    expect(g.canStand(50, 0)).toBe(false); // bramble gap
    expect(g.canStand(83, 0)).toBe(true); // fallen log (Present)
    expect(groundProbeForLevel(THORNWOOD, 'past').canStand(83, 0)).toBe(false);
  });
  it('treats the root-bound door as a wall', () => {
    expect(g.blocked(62, 0, 0.85)).toBe(true);
    expect(g.blocked(70, 0, 0.85)).toBe(false);
  });
  it('a Shadowling chasing in the root yard never walks into the door or the sinkhole', () => {
    const e = new Enemy(SHADOWLING);
    const a = THORNWOOD_ROOT_YARD.arena;
    e.spawn(72, 0, a, -1);
    const c = (px: number): AIContext => ({ ...ctx(px), ground: g });
    run(e, 6, c(90));
    expect(e.x).toBeLessThanOrEqual(a.maxX);
    run(e, 8, c(55));
    expect(e.x).toBeGreaterThanOrEqual(a.minX);
  });
});

describe('Spawning, pooling and fairness', () => {
  const req = { enemy: 'shadowling', x: 12, y: 0, encounter: 'e', arena: { minX: 0, maxX: 30 }, delay: 0 };

  it('announces every spawn with a warning cue before the enemy appears', () => {
    const s = new EnemySpawner(FLAT);
    s.enqueue(req);
    const ev = s.update(DT, 0);
    expect(ev.map((e) => e.type)).toEqual(['warning']);
    let spawnedAfter = 0;
    for (let t = 0; t < 3; t += DT) {
      spawnedAfter += DT;
      if (s.update(DT, 0).some((e) => e.type === 'spawn')) break;
    }
    expect(spawnedAfter).toBeGreaterThanOrEqual(WARNING_TIME - DT);
  });

  it('never spawns within the minimum distance of the player', () => {
    const s = new EnemySpawner(FLAT);
    for (const px of [12, 10, 14, 2, 28]) {
      const at = s.placeAway(req, px)!;
      expect(at).not.toBeNull();
      expect(Math.abs(at.x - px)).toBeGreaterThanOrEqual(MIN_SPAWN_DISTANCE);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.x).toBeLessThanOrEqual(30);
    }
    // a tiny arena with the player in it: nowhere fair → the spawn waits
    expect(s.placeAway({ ...req, arena: { minX: 10, maxX: 14 } }, 12)).toBeNull();
  });

  it('caps simultaneous enemies and reuses pooled objects', () => {
    const m = new EnemyManager(FLAT);
    const made = [];
    for (let i = 0; i < MAX_ACTIVE_ENEMIES + 2; i++) made.push(m.spawn('shadowling', 5 + i, 0, { minX: 0, maxX: 30 }, 1));
    expect(made.filter(Boolean)).toHaveLength(MAX_ACTIVE_ENEMIES);
    const first = made[0]!;
    m.despawn(first);
    expect(m.pooled('shadowling')).toBe(1);
    const again = m.spawn('shadowling', 20, 0, { minX: 0, maxX: 30 }, 1);
    expect(again).toBe(first); // same object, reset
    expect(again!.health.hp).toBe(SHADOWLING.health);
    expect(m.pooled('shadowling')).toBe(0);
  });

  it('only one enemy winds up or attacks at a time (attack token)', () => {
    const m = new EnemyManager(FLAT);
    m.spawn('shadowling', 9, 0, { minX: 0, maxX: 30 }, 1);
    m.spawn('shadowling', 13, 0, { minX: 0, maxX: 30 }, -1);
    let maxAttacking = 0;
    for (let i = 0; i < 600; i++) {
      m.update(DT, { player: { x: 11, y: 0.82, alive: true }, timeScaleFor: () => 1, dormantFor: () => false });
      maxAttacking = Math.max(maxAttacking, m.active.filter((e) => e.state === 'prepareAttack' || e.state === 'attack').length);
    }
    expect(maxAttacking).toBe(1);
  });
});

describe('Player combat', () => {
  it('every character has a weapon with a basic attack; three skills and the shared upgrades', () => {
    for (const id of Object.keys(CHARACTERS) as (keyof typeof CHARACTERS)[]) {
      const w = WEAPONS[id];
      expect(w.character).toBe(id);
      expect(w.basic.damage).toBeGreaterThan(0);
      expect(w.basic.energyCost).toBe(0);
      expect(w.skills.map((k) => k.slot)).toEqual(['skill', 'guard', 'power']);
      expect(w.upgrades.length).toBeGreaterThan(0);
    }
    expect(WEAPONS.aaron.name).toBe('Chrono Blade');
    expect(WEAPONS.aerin.name).toBe('Living Vine Staff');
    expect(WEAPONS.kael.name).toBe('Temporal Twin Blades');
    expect(WEAPONS.nyra.name).toBe('Energy Gauntlets');
  });

  it('a swing has wind-up, a live window and recovery; no spamming', () => {
    const a = new AttackSystem();
    expect(a.start(WEAPONS.aaron.basic, 1)).toBe(true);
    expect(a.start(WEAPONS.aaron.basic, 1)).toBe(false);
    expect(a.hitbox(0, 1)).toBeNull();
    a.update(WEAPONS.aaron.basic.windup + 0.001);
    const hb = a.hitbox(0, 1)!;
    expect(hb.x1).toBeCloseTo(WEAPONS.aaron.basic.range);
    a.update(1);
    a.update(1);
    expect(a.phase).toBe('ready');
    expect(a.start(WEAPONS.aaron.basic, -1)).toBe(true);
    a.update(WEAPONS.aaron.basic.windup + 0.001);
    expect(a.hitbox(10, 1)!.x0).toBeCloseTo(10 - WEAPONS.aaron.basic.range);
  });

  it('vitality: mercy time after a hit, full reset on respawn', () => {
    const v = new PlayerVitality(5);
    expect(v.hurt(1)).toBe(1);
    expect(v.hurt(1)).toBe(0);
    v.tick(PlayerVitality.MERCY + 0.01);
    expect(v.hurt(1)).toBe(1);
    expect(v.hp).toBe(3);
    v.reset();
    expect(v.hp).toBe(5);
  });
});

describe('Encounters', () => {
  it('every encounter respects the progression rules', () => {
    for (const e of ENCOUNTERS) {
      const lvl = CAMPAIGN_LEVELS.find((l) => l.id === e.levelId);
      expect(validateEncounter(e, lvl)).toEqual([]);
    }
  });

  it('Levels 1–2 have no encounters; the first enemy appears in Level 3', () => {
    expect(encountersForLevel(campaignLevel(1)!.id)).toHaveLength(0);
    expect(encountersForLevel(campaignLevel(2)!.id)).toHaveLength(0);
    const first = Math.min(...ENCOUNTERS.map((e) => e.level));
    expect(first).toBe(3);
    expect(encountersForLevel(THORNWOOD.id).map((e) => e.id)).toEqual(['l3-root-yard', 'l3-old-road']);
  });

  it('Level 3–7 encounters use only beginner enemies', () => {
    for (const e of ENCOUNTERS.filter((x) => x.level >= 3 && x.level <= 7)) {
      for (const s of e.spawns) expect(getEnemy(s.enemy)?.tier).toBe('basic');
    }
  });

  it('the Level 3 encounters hold the road and give no Rubies', () => {
    expect(encountersForLevel(THORNWOOD.id).every((e) => e.required && e.reward.kind !== 'ruby')).toBe(true);
    expect(THORNWOOD_ROOT_YARD.reward.kind).toBe('upgrade');
  });

  it('validation refuses enemies in Levels 1–2, early Rubies and unbuilt enemies', () => {
    const lvl1 = campaignLevel(1)!;
    const bad: EncounterDef = { ...THORNWOOD_ROOT_YARD, level: 1, levelId: lvl1.id, reward: { kind: 'ruby', amount: 5 } };
    const problems = validateEncounter(bad, lvl1).join(' | ');
    expect(problems).toContain('Levels 1–2 have no enemies');
    expect(problems).toContain(`Rubies only from Level ${RUBY_FIRST_LEVEL}`);
    const planned: EncounterDef = { ...THORNWOOD_ROOT_YARD, spawns: [{ enemy: 'fractureBeast', x: 70, y: 0 }] };
    expect(validateEncounter(planned, THORNWOOD).join()).toContain("'fractureBeast' is not implemented");
    // an enemy too early for the level is refused too
    const early: EncounterDef = { ...THORNWOOD_ROOT_YARD, spawns: [{ enemy: 'echoWisp', x: 70, y: 0 }] };
    expect(validateEncounter(early, THORNWOOD).length).toBeGreaterThan(0);
  });

  it('starts only in an era its enemies exist in, clears once, and rewards once', () => {
    const claimed = new Set<string>();
    const m = new EncounterManager([THORNWOOD_ROOT_YARD], claimed);
    expect(m.update(70, 0.82, 'past')).toHaveLength(0);
    expect(m.update(70, 0.82, 'present').map((e) => e.type)).toEqual(['started']);
    expect(m.noteDefeated('l3-root-yard')).toBeNull();
    expect(m.noteDefeated('l3-root-yard')).toEqual(expect.objectContaining({ type: 'cleared', firstTime: true }));
    expect(m.stateOf('l3-root-yard')).toBe('cleared');
    expect(m.update(70, 0.82, 'present')).toHaveLength(0);
    // replaying the level: the fight is back, the one-time reward is not
    const replay = new EncounterManager([THORNWOOD_ROOT_YARD], claimed);
    replay.update(70, 0.82, 'present');
    replay.noteDefeated('l3-root-yard');
    expect(replay.noteDefeated('l3-root-yard')).toEqual(expect.objectContaining({ firstTime: false }));
  });

  it('walking away abandons it (it re-arms); a resumed run keeps it cleared', () => {
    const m = new EncounterManager([THORNWOOD_ROOT_YARD]);
    m.update(70, 0.82, 'present');
    expect(m.update(95, 0.82, 'present').map((e) => e.type)).toEqual(['abandoned']);
    m.update(95, 0.82, 'present');
    expect(m.stateOf('l3-root-yard')).toBe('armed');
    m.reset(['l3-root-yard']);
    expect(m.stateOf('l3-root-yard')).toBe('cleared');
  });
});

describe('CombatManager · Level 3 fight', () => {
  /** A simple player stand-in: faces the nearest Shadowling, swings when it is close, backs off from wind-ups. */
  function fight(cm: CombatManager, startX: number, seconds: number, opts: { swing?: boolean; dodge?: boolean } = {}) {
    let x = startX;
    let facing = 1;
    const log: CombatEvent[] = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const alive = cm.enemies.alive();
      const t = alive.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      let press = false;
      if (t) {
        facing = t.x >= x ? 1 : -1;
        const d = Math.abs(t.x - x);
        if (opts.dodge && t.state === 'prepareAttack' && d < 2.5) x -= facing * 6 * DT;
        else if (d > 1.2) x += facing * 4 * DT;
        press = opts.swing !== false && d < 1.6 && i % 12 === 0;
      }
      x = Math.max(THORNWOOD_ROOT_YARD.arena.minX, Math.min(THORNWOOD_ROOT_YARD.arena.maxX, x));
      log.push(...cm.update(DT, { attackPressed: press, player: { x, y: 0.82, facing, character: 'aaron', era: 'present' }, field: null }));
      if (cm.encounters.stateOf('l3-root-yard') === 'cleared') break;
    }
    return log;
  }

  it('Levels 1–2 get a disabled combat manager', () => {
    for (const n of [1, 2]) {
      const def = campaignLevel(n)!;
      const cm = new CombatManager(def, encountersForLevel(def.id));
      expect(cm.enabled).toBe(false);
      expect(cm.update(DT, { attackPressed: true, player: { x: 0, y: 1, facing: 1, character: 'aaron', era: 'present' }, field: null })).toEqual([]);
    }
  });

  it('entering the root yard warns, spawns two Shadowlings, and they can be defeated', () => {
    const cm = new CombatManager(THORNWOOD, encountersForLevel(THORNWOOD.id));
    cm.startLevel();
    const log = fight(cm, 64.5, 40, { dodge: true });
    const types = log.map((e) => e.type);
    expect(types.filter((t) => t === 'warning')).toHaveLength(2);
    expect(types.filter((t) => t === 'spawned')).toHaveLength(2);
    expect(types.indexOf('warning')).toBeLessThan(types.indexOf('spawned'));
    expect(types).toContain('telegraph');
    expect(types.filter((t) => t === 'enemyDefeated')).toHaveLength(2);
    expect(log.find((e) => e.type === 'cleared')).toEqual(expect.objectContaining({ firstTime: true }));
    // spawns happened away from the player
    for (const e of log) if (e.type === 'warning') expect(e.x).toBeGreaterThan(64.5 + 5.9);
  });

  it('standing still without fighting, the player is eventually knocked down', () => {
    const cm = new CombatManager(THORNWOOD, encountersForLevel(THORNWOOD.id));
    cm.startLevel();
    const log = fight(cm, 64.5, 60, { swing: false });
    expect(log.filter((e) => e.type === 'playerHurt').length).toBeGreaterThanOrEqual(5);
    expect(log.some((e) => e.type === 'playerDown')).toBe(true);
    // respawn: enemies gone, encounter re-armed, full vitality
    cm.respawn();
    expect(cm.enemies.count).toBe(0);
    expect(cm.encounters.stateOf('l3-root-yard')).toBe('armed');
    expect(cm.vitality.hp).toBe(cm.vitality.max);
  });

  it('in the Past the encounter does not start and swings hit nothing', () => {
    const cm = new CombatManager(THORNWOOD, encountersForLevel(THORNWOOD.id));
    cm.startLevel();
    for (let i = 0; i < 300; i++) cm.update(DT, { attackPressed: i % 20 === 0, player: { x: 70, y: 0.82, facing: 1, character: 'aaron', era: 'past' }, field: null });
    expect(cm.encounters.stateOf('l3-root-yard')).toBe('armed');
    expect(cm.enemies.count).toBe(0);
  });
});
