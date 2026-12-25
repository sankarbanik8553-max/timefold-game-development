import type { CharacterId } from '../config/characters';
import type { Era } from '../time/TimeState';
import { overlaps, type Box2, type Enemy } from '../enemies/EnemyAI';
import { resolveEnemyAttacks } from '../enemies/EnemyCombat';
import { EnemyManager, MAX_ACTIVE_ENEMIES } from '../enemies/EnemyManager';
import { EnemySpawner, groundProbeForLevel } from '../enemies/EnemySpawner';
import type { LevelDef } from '../levels/LevelData';
import type { EncounterDef } from '../levels/data/encounters';
import { enemyExistsIn, fieldTimeScale, type FieldState } from './AbilityCombat';
import { AttackSystem } from './AttackSystem';
import { Bolts } from './Bolts';
import type { ControlPostDef } from '../levels/data/encounters';
import { PlayerVitality, playerBox } from './DamageSystem';
import { EncounterManager, type EncounterEvent } from './EncounterManager';
import { weaponFor, type WeaponConfig } from './WeaponManager';
import { SKILLS, type CombatSkill, type SkillId, type SkillSlot } from './CombatSkills';
import { statsFor, type UpgradeId } from './CombatUpgrades';
import { SkillSystem } from './SkillSystem';
import { Guardian, type GuardianEvent } from '../bosses/Guardian';
import type { GuardianDef } from '../bosses/GuardianConfig';

/** Swings remember what they hit by uid; enemies count up from 1. */
const GUARDIAN_UID = -1;
/** Kael's field slows a guardian less than a small creature. */
const GUARDIAN_FIELD_SCALE = 0.6;
/** A blocked attacker is slowed this much, for this long (Temporal Guard). */
const GUARD_SLOW = { scale: 0.5, seconds: 2 };
const PULSE_PUSH = 7;
/** Seconds between a turret's shots. */
const TURRET_EVERY = 1.2;
const CUT_SPEED = 11;
/** How far to each side a swing reaches. */
const SWING_ACROSS = 1.5;
/** Is this enemy no further than `reach` to the side? Without a side (tests on a line) it always is. */
const level = (e: { z: number }, z: number | undefined, reach: number): boolean => z === undefined || Math.abs(e.z - z) <= reach;

export interface CombatInput {
  attackPressed: boolean;
  /** Strike button still down (holding it charges the power skill). */
  attackHeld?: boolean;
  skillPressed?: boolean;
  guardPressed?: boolean;
  player: { x: number; y: number; z?: number; facing: number; character: CharacterId; era: Era };
  field: FieldState | null;
  /** Aaron's Echo Sight is on (faded Echo Wisps can be seen and struck). */
  echoSight?: boolean;
}

export type CombatEvent =
  | { type: 'swing'; weapon: WeaponConfig; x: number; y: number; facing: 1 | -1 }
  | { type: 'warning'; enemy: string; x: number; y: number }
  | { type: 'spawned'; enemy: Enemy }
  | { type: 'detected' | 'telegraph' | 'enemyAttack' | 'fade' | 'reappear' | 'shieldUp' | 'shieldDown' | 'enemyBlocked' | 'disabled' | 'rebooted' | 'split' | 'distracted'; enemy: Enemy }
  /** A strike burst a false echo. */
  | { type: 'echoPopped'; enemy: Enemy; x: number; y: number }
  | { type: 'bell'; x: number; y: number }
  | { type: 'skill'; skill: CombatSkill; x: number; y: number; facing: 1 | -1; range: number; missed: boolean }
  | { type: 'skillNotReady'; skill: CombatSkill }
  | { type: 'snared'; enemy: Enemy }
  /** A guard stopped a hit. */
  | { type: 'guarded'; skill: CombatSkill; x: number; y: number }
  | { type: 'turretShot'; x: number; y: number; tx: number; ty: number }
  | { type: 'boltEnded'; x: number; y: number }
  | { type: 'enemyHit'; enemy: Enemy; dealt: number }
  | { type: 'enemyDefeated'; enemy: Enemy }
  | { type: 'despawned'; enemy: Enemy }
  | { type: 'playerHurt'; dealt: number; hp: number; fromX: number }
  | { type: 'playerDown' }
  | EncounterEvent
  | GuardianEvent;

export interface CombatSnapshot {
  enabled: boolean;
  hp: number;
  maxHp: number;
  invulnerable: boolean;
  swing: string;
  swings: number;
  enemies: { uid: number; id: string; state: string; x: number; y: number; hp: number; telegraph: number; dormant: boolean; phased: boolean; blinkTo: number | null; encounter: string; shielded: boolean; disabled: boolean; snared: boolean; slowed: boolean; hover: number; distracted: boolean; decoys: number[] }[];
  bolts: { x: number; y: number }[];
  posts: { id: string; x: number; ready: boolean }[];
  encounters: { id: string; state: string; remaining: number }[];
  pending: number;
  pooled: number;
  skills: { slot: SkillSlot; id: SkillId; name: string; ready: number }[];
  /** What skills have standing in the world. */
  casts: { guard: string | null; held: number; field: number | null; cut: number | null; turret: number | null; barrier: number | null };
  upgrades: string[];
  guardian: {
    id: string; state: string; x: number; phase: number; hp: number; maxHp: number; telegraph: number; attack: string;
    warded: boolean; wardEra: Era; waves: { x: number; era: Era; lane?: number }[]; quiet: number; spear: string; falls: number;
    sealed: boolean; lit: number[]; marks: number[]; decoys: number[];
  } | null;
}

/**
 * Combat glue: the player's weapon and vitality, the enemies, spawning and the
 * level's encounters, advanced once per fixed step. Pure logic — the Game turns its
 * events into sound, effects and HUD, and the enemy views mirror `enemies.active`.
 *
 * Levels without encounters (Levels 1–2, …) get a disabled manager: no attack input,
 * no vitality, nothing on screen.
 */
export class CombatManager {
  readonly enemies: EnemyManager;
  readonly spawner: EnemySpawner;
  readonly encounters: EncounterManager;
  readonly vitality = new PlayerVitality(5);
  readonly attack = new AttackSystem();
  readonly enabled: boolean;
  /** The keeper of this level's Time Spear, if it has one. */
  readonly guardian: Guardian | null;
  private lastEra: Era = 'present';
  readonly bolts = new Bolts();
  readonly skills = new SkillSystem();
  /** How far the story has come: decides which skills are learned (CombatSkills.storyReached). */
  reached: number;
  /** Campaign level: how strong its enemies are. */
  private readonly threat: number;
  private owned: ReadonlySet<UpgradeId> = new Set();
  /** What the upgrades add up to. */
  stats = statsFor(this.owned);
  private character: CharacterId = 'aaron';
  /** Control posts still recharging: seconds left, by id. */
  private postCd = new Map<string, number>();

  constructor(level: LevelDef, defs: readonly EncounterDef[], claimed: Set<string> = new Set(), guardian: GuardianDef | null = null) {
    const ground = groundProbeForLevel(level, 'present');
    this.enemies = new EnemyManager(ground, MAX_ACTIVE_ENEMIES);
    this.spawner = new EnemySpawner(ground);
    this.encounters = new EncounterManager(defs, claimed);
    this.guardian = guardian ? new Guardian(guardian) : null;
    this.enabled = defs.length > 0 || guardian !== null;
    this.reached = level.number ?? 0;
    this.threat = level.number ?? 0;
  }

  get upgrades(): UpgradeId[] {
    return [...this.owned];
  }

  setUpgrades(owned: ReadonlySet<UpgradeId>): void {
    this.owned = owned;
    this.stats = statsFor(owned);
  }

  /** A fresh run of the level. Encounters in `cleared` (resumed run) stay cleared; `spearFree`: the guardian already fell in this run. */
  startLevel(cleared: Iterable<string> = [], spearFree = false): void {
    if (this.guardian) {
      this.guardian.falls = 0;
      this.guardian.reset(spearFree);
    }
    this.enemies.despawnAll();
    this.bolts.clear();
    this.postCd.clear();
    this.spawner.clear();
    this.encounters.reset(cleared);
    this.vitality.reset();
    this.attack.reset();
    this.skills.clear();
  }

  /** The Time Core pulled the player back: enemies vanish, unfinished encounters re-arm. */
  respawn(): Enemy[] {
    const gone = this.enemies.despawnAll();
    this.bolts.clear();
    this.postCd.clear();
    this.spawner.clear();
    this.encounters.rearm(true);
    this.guardian?.respawn();
    this.vitality.reset();
    this.attack.reset();
    this.skills.clear();
    return gone;
  }

  /** Bodies in the player's way: enemies on the ground can't be walked through (they can be jumped). */
  bodies(): (Box2 & { z: number })[] {
    return this.enemies.active.filter((e) => e.alive && !e.dormant && !e.phased && e.hover < 0.6).map((e) => ({ ...e.hurtbox(), z: e.z }));
  }

  get posts(): ControlPostDef[] {
    return [...this.encounters.defs.flatMap((d) => (d.post ? [d.post] : [])), ...(this.guardian?.def.posts ?? [])];
  }

  postReady(id: string): boolean {
    return (this.postCd.get(id) ?? 0) <= 0;
  }

  /** The post in reach, while there is something out there that it works on. */
  nearPost(px: number, py: number): ControlPostDef | null {
    const g = this.guardian;
    if (g?.sealed) {
      const post = g.def.posts?.find((c) => Math.abs(px - c.x) <= 1.2 && Math.abs(py - c.y) <= 2);
      if (post) return post;
    }
    for (const d of this.encounters.defs) {
      if (!d.post || Math.abs(px - d.post.x) > 1.2 || Math.abs(py - d.post.y) > 2) continue;
      if (this.enemies.alive(d.id).some((e) => (d.post!.kind === 'bell' ? e.cfg.keenEars : e.cfg.machine))) return d.post;
    }
    return null;
  }

  /** What the prompt at a post says, and whether using it would do anything. */
  postPrompt(post: ControlPostDef): { text: string; ready: boolean } {
    const g = this.guardian;
    const ready = this.postReady(post.id);
    if (post.kind === 'bell') return { text: ready ? 'Ring the bell' : 'The bell is still humming', ready };
    if (!ready) return { text: 'Post recharging', ready };
    if (!g?.def.posts?.includes(post)) return { text: 'Switch the drone off', ready };
    return g.inPostReach(post.x) ? { text: `Overload the ${g.def.name}`, ready } : { text: `Lead the ${g.def.name} closer`, ready: false };
  }

  /** Use the post in reach on everything of its encounter. Nothing happens while it recharges. */
  usePost(px: number, py: number): CombatEvent[] {
    const post = this.nearPost(px, py);
    const g = this.guardian;
    if (post && g?.def.posts?.includes(post)) {
      if (!this.postPrompt(post).ready) return [];
      const ev = g.overload();
      if (ev.length) this.postCd.set(post.id, post.recharge);
      return ev;
    }
    const def = this.encounters.defs.find((d) => d.post === post);
    if (!post || !def || !this.postReady(post.id)) return [];
    if (post.kind === 'bell') {
      this.postCd.set(post.id, post.duration + post.recharge);
      const heard = this.enemies.alive(def.id).filter((e) => e.distract(post.x, post.duration));
      return [{ type: 'bell', x: post.x, y: post.y }, ...heard.map((enemy) => ({ type: 'distracted' as const, enemy }))];
    }
    const off = this.enemies.alive(def.id).filter((e) => e.disable(post.duration * this.stats.post));
    if (off.length) this.postCd.set(post.id, post.duration * this.stats.post + post.recharge);
    return off.map((enemy) => ({ type: 'disabled', enemy }));
  }

  update(dt: number, inp: CombatInput): CombatEvent[] {
    const ev: CombatEvent[] = [];
    if (!this.enabled) return ev;
    const p = inp.player;
    this.vitality.tick(dt);
    this.attack.update(dt);
    for (const [id, left] of this.postCd) this.postCd.set(id, Math.max(0, left - dt));

    if (inp.attackPressed && this.vitality.alive) {
      const w = weaponFor(p.character);
      const basic = { ...w.basic, recover: w.basic.recover * this.stats.recover, range: w.basic.range * this.stats.range };
      if (this.attack.start(basic, p.facing)) ev.push({ type: 'swing', weapon: w, x: p.x, y: p.y, facing: this.attack.facing });
    }

    // skills: tick what is running, then see what was pressed
    const sk = this.skills;
    sk.tick(dt);
    if (p.character !== this.character) {
      this.character = p.character;
      sk.guard = null;
      sk.held = 0;
    }
    if (this.vitality.alive) {
      const learned = (slot: SkillSlot) => SkillSystem.unlocked(p.character, slot, this.reached);
      const power = learned('power');
      if (sk.hold(dt, Boolean(inp.attackHeld), inp.attackPressed, power !== null && sk.ready(power.id))) this.cast(power!, inp, ev);
      for (const [slot, pressed] of [['skill', inp.skillPressed], ['guard', inp.guardPressed]] as const) {
        const k = pressed ? learned(slot) : null;
        if (!k) continue;
        if (sk.ready(k.id)) this.cast(k, inp, ev);
        else ev.push({ type: 'skillNotReady', skill: k });
      }
    }
    const slowAt = (x: number, y: number) => Math.min(fieldTimeScale(inp.field, x, y), fieldTimeScale(sk.field, x, y));

    // the Time Spear's guardian: once it wakes no other encounter runs,
    // not even after it falls: nothing should interrupt taking the spear
    const g = this.guardian;
    this.lastEra = p.era;
    const inField = g ? fieldTimeScale(inp.field, g.x, g.y + 1) < 1 : false;
    if (g) {
      for (const e of g.update(dt, { player: { x: p.x, y: p.y, z: p.z, alive: this.vitality.alive, era: p.era }, timeScale: slowAt(g.x, g.y + 1) < 1 ? GUARDIAN_FIELD_SCALE : 1, inField })) {
        ev.push(e);
        if (e.type === 'spearFound') {
          this.spawner.clear();
          this.encounters.rearm();
          for (const gone of this.enemies.despawnAll()) ev.push({ type: 'despawned', enemy: gone });
        }
      }
    }
    const spearStarted = g !== null && g.state !== 'asleep';

    // encounters → spawn queue
    for (const e of spearStarted ? [] : this.encounters.update(p.x, p.y, p.era)) {
      ev.push(e);
      if (e.type === 'started') {
        for (const s of e.def.spawns) {
          this.spawner.enqueue({ enemy: s.enemy, x: s.x, y: s.y, encounter: e.def.id, arena: e.def.arena, delay: s.delay ?? 0 });
        }
      } else if (e.type === 'abandoned') {
        this.spawner.clear(e.def.id);
        this.bolts.clear(e.def.id);
        for (const gone of this.enemies.despawnAll(e.def.id)) ev.push({ type: 'despawned', enemy: gone });
      }
    }
    const room = (r: { encounter: string }) => {
      const max = this.encounters.defs.find((d) => d.id === r.encounter)?.maxActive ?? Infinity;
      return max - this.enemies.alive(r.encounter).length;
    };
    for (const s of this.spawner.update(dt, p.x, room)) {
      if (s.type === 'warning') {
        ev.push({ type: 'warning', enemy: s.req.enemy, x: s.x, y: s.y });
        continue;
      }
      const def = this.encounters.defs.find((d) => d.id === s.req.encounter);
      this.enemies.level = this.encounters.gentle(s.req.encounter) ? 0 : this.threat;
      const enemy = this.enemies.spawn(s.req.enemy, s.x, s.y, s.req.arena, s.facing, s.req.encounter);
      if (enemy) {
        this.encounters.noteSpawned(s.req.encounter);
        ev.push({ type: 'spawned', enemy });
      } else if (def) {
        // cap reached: try again shortly (never dropped, so the encounter can still be cleared)
        this.spawner.enqueue({ ...s.req, x: s.x, delay: 0.8 });
      }
    }

    // enemies think and move
    const alive = this.vitality.alive;
    for (const m of this.enemies.update(dt, {
      player: { x: p.x, y: p.y, z: p.z, alive },
      timeScaleFor: (e) => slowAt(e.x, e.y + e.hover + e.cfg.height / 2),
      dormantFor: (e) => !enemyExistsIn(e.cfg, p.era),
      echoSight: inp.echoSight,
      era: p.era,
    })) {
      if (m.type === 'attack' && m.enemy.cfg.attack.bolt) this.bolts.fire(m.enemy);
      if (m.type === 'attack') ev.push({ type: 'enemyAttack', enemy: m.enemy });
      else if (m.type !== 'lostTarget') ev.push({ type: m.type, enemy: m.enemy });
    }

    // the player's swing
    const hb = this.attack.hitbox(p.x, p.y);
    if (hb) {
      const fx = weaponFor(p.character).specialEffect;
      for (const e of this.enemies.active) {
        if (!e.vulnerable || this.attack.hitThisSwing.has(e.uid) || !overlaps(hb, e.hurtbox()) || !level(e, p.z, SWING_ACROSS)) continue;
        this.attack.hitThisSwing.add(e.uid);
        if (!this.strike(e, this.attack.damage, p.x, ev) || !e.alive) continue;
        const delay = (fx.delayAttack ?? 0) + (e.cfg.machine ? fx.jamMachines ?? 0 : 0);
        if (delay > 0) e.delayAttack(delay);
        if (fx.slow) e.slow(fx.slow.scale, fx.slow.seconds);
        if (fx.push && e.state === 'stagger') e.knock(e.x >= p.x ? 1 : -1, fx.push);
      }
    }

    if (hb) this.popEchoes(hb, ev, p.z);

    if (hb && g && !this.attack.hitThisSwing.has(GUARDIAN_UID)) {
      const hits = g.strikeBox(hb, this.attack.damage, p.era, inField);
      if (hits.length) this.attack.hitThisSwing.add(GUARDIAN_UID);
      ev.push(...hits);
    }

    this.stepCasts(dt, p, inField, ev);

    // bolts in the air
    for (const b of this.bolts.update(dt, slowAt)) ev.push({ type: 'boltEnded', x: b.x, y: b.y });

    // enemy attacks
    if (alive) {
      const bolt = this.bolts.touching(playerBox(p.x, p.y), p.z);
      if (bolt) {
        this.bolts.remove(bolt);
        ev.push({ type: 'boltEnded', x: bolt.x, y: bolt.y });
        const gunner = this.enemies.active.filter((e) => e.alive && e.cfg.attack.bolt && e.encounter === bolt.encounter)
          .sort((a, b) => Math.abs(a.x - bolt.x) - Math.abs(b.x - bolt.x))[0] ?? null;
        this.hurtPlayer(bolt.damage, bolt.x - bolt.vx, gunner, p, ev);
      }
      const s = this.vitality.invulnerable > 0 ? null : g?.strikeAt(playerBox(p.x, p.y), p.era, p.z);
      if (s) this.hurtPlayer(s.damage, s.fromX, null, p, ev);
      for (const h of resolveEnemyAttacks(this.enemies.active, playerBox(p.x, p.y), p.z)) this.hurtPlayer(h.damage, h.fromX, h.enemy, p, ev);
    }
    return ev;
  }

  /** False echoes in `box` burst. They have no health and count for nothing. */
  private popEchoes(box: Box2, ev: CombatEvent[], z?: number): void {
    for (const e of this.enemies.active) {
      if (!level(e, z, 2.2)) continue;
      for (const d of e.decoys) {
        if (!overlaps(box, e.decoyBox(d))) continue;
        e.popDecoy(d);
        ev.push({ type: 'echoPopped', enemy: e, x: d.x, y: e.y + e.cfg.height / 2 });
      }
    }
  }

  /** One hit on an enemy, with everything that follows from it. False if it did no damage. */
  private strike(e: Enemy, damage: number, fromX: number, ev: CombatEvent[], breaks = false): boolean {
    if (!e.vulnerable) return false;
    if (e.shielded) {
      if (!breaks) {
        ev.push({ type: 'enemyBlocked', enemy: e });
        return false;
      }
      e.breakShield();
      ev.push({ type: 'shieldDown', enemy: e });
    }
    const dealt = e.hit(damage, fromX);
    if (dealt <= 0) return false;
    ev.push({ type: 'enemyHit', enemy: e, dealt });
    if (!e.alive) {
      ev.push({ type: 'enemyDefeated', enemy: e });
      const done = this.encounters.noteDefeated(e.encounter);
      if (done) ev.push(done);
    }
    return true;
  }

  /** Something would hurt the player. A guard may stop it. */
  private hurtPlayer(damage: number, fromX: number, by: Enemy | null, p: CombatInput['player'], ev: CombatEvent[]): void {
    if (!this.vitality.alive || this.vitality.invulnerable > 0) return;
    const sk = this.skills;
    const wall = sk.barrier;
    if (wall && (p.x - wall.x) * wall.side < 0 && (fromX - wall.x) * wall.side > 0) {
      ev.push({ type: 'guarded', skill: SKILLS.energyBarrier, x: wall.x, y: p.y });
      return;
    }
    const g = sk.guard;
    if (g) {
      ev.push({ type: 'guarded', skill: g.skill, x: p.x, y: p.y });
      if (g.skill.id === 'temporalGuard') by?.slow(GUARD_SLOW.scale, GUARD_SLOW.seconds);
      else sk.guard = null; // the leaf shield and the counter each take one hit
      if (g.skill.id === 'temporalCounter') {
        sk.refund('temporalCounter', 0.75);
        if (by) this.strike(by, g.skill.damage, p.x, ev);
      }
      return;
    }
    const dealt = this.vitality.hurt(damage);
    if (dealt <= 0) return;
    ev.push({ type: 'playerHurt', dealt, hp: this.vitality.hp, fromX });
    if (!this.vitality.alive) ev.push({ type: 'playerDown' });
  }

  /** Hit every enemy in `box`. The guardian obeys its own rules and always takes a single strike. */
  private strikeBox(box: Box2, damage: number, breaks: boolean, inp: CombatInput, ev: CombatEvent[], also?: (e: Enemy) => void): void {
    const p = inp.player;
    for (const e of this.enemies.active) {
      if (!e.vulnerable || !overlaps(box, e.hurtbox())) continue;
      this.strike(e, damage, p.x, ev, breaks);
      if (e.alive) also?.(e);
    }
    this.popEchoes(box, ev);
    const g = this.guardian;
    if (g) ev.push(...g.strikeBox(box, 1, p.era, fieldTimeScale(inp.field, g.x, g.y + 1) < 1));
  }

  private cast(k: CombatSkill, inp: CombatInput, ev: CombatEvent[]): void {
    const p = inp.player;
    const sk = this.skills;
    const facing: 1 | -1 = p.facing < 0 ? -1 : 1;
    const range = k.range * (k.slot === 'guard' ? 1 : this.stats.range);
    const breaks = k.slot === 'power' || this.stats.skillBreaks;
    const damage = k.damage + (k.slot === 'power' && k.id !== 'turretModule' ? this.stats.power : 0);
    const around: Box2 = { x0: p.x - range, x1: p.x + range, y0: p.y - 1, y1: p.y + range };
    const cast = { type: 'skill' as const, skill: k, x: p.x, y: p.y, facing, range, missed: false };
    ev.push(cast);
    switch (k.id) {
      case 'timePulse':
        this.strikeBox(around, damage, breaks, inp, ev, (e) => e.knock(e.x >= p.x ? 1 : -1, PULSE_PUSH));
        break;
      case 'shockPulse': {
        const g = this.guardian;
        if (g?.sealed && overlaps(around, g.hurtbox())) ev.push(...g.overload()); // the boss is a machine too
        this.strikeBox(around, damage, breaks, inp, ev, (e) => {
          if (e.disable(k.duration)) ev.push({ type: 'disabled', enemy: e });
          else e.knock(e.x >= p.x ? 1 : -1, PULSE_PUSH / 2);
        });
        break;
      }
      case 'timeStrike':
        this.strikeBox({ x0: Math.min(p.x - facing * 0.3, p.x + facing * range), x1: Math.max(p.x - facing * 0.3, p.x + facing * range), y0: p.y - 0.8, y1: p.y + 1 }, damage, breaks, inp, ev);
        break;
      case 'thornBurst':
        this.strikeBox(around, damage, breaks, inp, ev);
        break;
      case 'vineSnare': {
        const t = this.enemies.active
          .filter((e) => e.vulnerable && (e.x - p.x) * facing > -0.5 && Math.abs(e.x - p.x) <= range && Math.abs(e.y - (p.y - 0.8)) < 3)
          .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))
          .find((e) => e.snare(k.duration));
        if (t) {
          if (this.stats.skillBreaks && t.breakShield()) ev.push({ type: 'shieldDown', enemy: t });
          ev.push({ type: 'snared', enemy: t });
        } else cast.missed = true;
        break;
      }
      case 'slowField':
        sk.field = { active: true, x: p.x + facing * 2.5, y: p.y, radius: range, left: k.duration };
        break;
      case 'timeSlash':
        sk.cut = { x: p.x, y: p.y, dir: facing, left: range, speed: CUT_SPEED, damage, hit: new Set() };
        break;
      case 'turretModule':
        sk.turret = { x: p.x + facing * 0.9, y: p.y - 0.8, left: k.duration, next: 0.5, range, damage, facing };
        break;
      case 'energyBarrier':
        sk.barrier = { x: p.x + facing * range, y: p.y, side: facing, left: k.duration * this.stats.guard };
        break;
      case 'temporalGuard':
      case 'natureShield':
      case 'temporalCounter': {
        const total = k.duration * this.stats.guard;
        sk.guard = { skill: k, left: total, total };
        break;
      }
    }
    sk.spend(k, this.stats, cast.missed);
  }

  /** The flying cut, the turret and the barrier, once per step. */
  private stepCasts(dt: number, p: CombatInput['player'], inField: boolean, ev: CombatEvent[]): void {
    const sk = this.skills;
    const g = this.guardian;
    const c = sk.cut;
    if (c) {
      const step = Math.min(c.left, c.speed * dt);
      const from = c.x;
      c.x += c.dir * step;
      c.left -= step;
      const box = { x0: Math.min(from, c.x) - 0.3, x1: Math.max(from, c.x) + 0.3, y0: c.y - 0.8, y1: c.y + 0.9 };
      for (const e of this.enemies.active) {
        if (!e.vulnerable || c.hit.has(e.uid) || !overlaps(box, e.hurtbox())) continue;
        c.hit.add(e.uid);
        this.strike(e, c.damage, from, ev, true);
      }
      if (g && !c.hit.has(GUARDIAN_UID)) {
        const hits = g.strikeBox(box, 1, p.era, inField);
        if (overlaps(box, g.hurtbox())) c.hit.add(GUARDIAN_UID);
        ev.push(...hits);
      }
      if (c.left <= 0) sk.cut = null;
    }
    const t = sk.turret;
    if (t && (t.next -= dt) <= 0) {
      const near = (x: number) => Math.abs(x - t.x);
      const e = this.enemies.active.filter((v) => v.vulnerable && near(v.x) <= t.range && Math.abs(v.y - t.y) < 3).sort((a, b) => near(a.x) - near(b.x))[0];
      const at = e ? { tx: e.x, ty: e.y + e.hover + e.cfg.height / 2 } : g && g.state === 'open' && !g.warded(p.era, inField) && near(g.x) <= t.range ? { tx: g.x, ty: g.y + 1.4 } : null;
      if (at) {
        t.facing = at.tx >= t.x ? 1 : -1;
        t.next = TURRET_EVERY;
        ev.push({ type: 'turretShot', x: t.x, y: t.y + 0.75, ...at });
        if (e) this.strike(e, t.damage, t.x, ev, true);
        else ev.push(...g!.hit(1, p.era, inField));
      }
    }
    const w = sk.barrier;
    if (w) {
      for (const b of [...this.bolts.live]) {
        if (Math.abs(b.x - w.x) > 0.3 || Math.abs(b.y - w.y) > 1.6 || b.vx * w.side > 0) continue;
        this.bolts.remove(b);
        ev.push({ type: 'guarded', skill: SKILLS.energyBarrier, x: w.x, y: b.y });
      }
    }
  }

  snapshot(): CombatSnapshot {
    const sk = this.skills;
    const near = (v: number | undefined) => (v === undefined ? null : +v.toFixed(2));
    return {
      enabled: this.enabled,
      hp: this.vitality.hp,
      maxHp: this.vitality.max,
      invulnerable: this.vitality.invulnerable > 0,
      swing: this.attack.phase,
      swings: this.attack.swings,
      enemies: this.enemies.active.map((e) => ({
        uid: e.uid, id: e.cfg.id, state: e.state, x: +e.x.toFixed(2), y: e.y, hp: e.health.hp,
        telegraph: +e.telegraph.toFixed(2), dormant: e.dormant, phased: e.phased,
        blinkTo: e.blinkTo === null ? null : +e.blinkTo.toFixed(2), encounter: e.encounter,
        shielded: e.shielded, disabled: e.disabled, snared: e.alive && e.snaredFor > 0, slowed: e.slowed, hover: +e.hover.toFixed(2),
        distracted: e.distracted, decoys: e.decoys.map((d) => +d.x.toFixed(2)),
      })),
      bolts: this.bolts.live.map((b) => ({ x: +b.x.toFixed(2), y: +b.y.toFixed(2) })),
      posts: this.posts.map((c) => ({ id: c.id, x: c.x, ready: this.postReady(c.id) })),
      encounters: this.encounters.defs.map((d) => ({ id: d.id, state: this.encounters.stateOf(d.id) ?? '', remaining: this.encounters.remaining(d.id) })),
      pending: this.spawner.pending,
      pooled: this.enemies.pooled(),
      skills: this.enabled ? sk.hud(this.character, this.reached, this.stats) : [],
      casts: { guard: sk.guard?.skill.id ?? null, held: +sk.held.toFixed(2), field: near(sk.field?.x), cut: near(sk.cut?.x), turret: near(sk.turret?.x), barrier: near(sk.barrier?.x) },
      upgrades: this.upgrades,
      guardian: this.guardian && {
        id: this.guardian.def.id, state: this.guardian.state, x: +this.guardian.x.toFixed(2), phase: this.guardian.phaseIndex,
        hp: this.guardian.hp, maxHp: this.guardian.maxHp, telegraph: +this.guardian.telegraph.toFixed(2), attack: this.guardian.attack,
        sealed: this.guardian.sealed, marks: this.guardian.marks.map((x) => +x.toFixed(2)), decoys: [...this.guardian.decoys],
        lit: this.guardian.attack === 'vents' && ['windup', 'strike'].includes(this.guardian.state) ? this.guardian.litVents : [],
        warded: this.guardian.warded(this.lastEra, false), wardEra: this.guardian.wardEra,
        waves: this.guardian.waves.map((w) => ({ x: +w.x.toFixed(2), era: w.era, lane: w.lane })), quiet: this.guardian.quiet, spear: this.guardian.spear, falls: this.guardian.falls,
      },
    };
  }
}
