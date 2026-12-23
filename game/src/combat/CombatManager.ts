import type { CharacterId } from '../config/characters';
import type { Era } from '../time/TimeState';
import { overlaps, type Enemy } from '../enemies/EnemyAI';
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
import { Guardian, type GuardianEvent } from '../bosses/Guardian';
import type { GuardianDef } from '../bosses/GuardianConfig';

/** Swings remember what they hit by uid; enemies count up from 1. */
const GUARDIAN_UID = -1;
/** Kael's field slows a guardian less than a small creature. */
const GUARDIAN_FIELD_SCALE = 0.6;

export interface CombatInput {
  attackPressed: boolean;
  player: { x: number; y: number; facing: number; character: CharacterId; era: Era };
  field: FieldState | null;
  /** Aaron's Echo Sight is on (faded Echo Wisps can be seen and struck). */
  echoSight?: boolean;
}

export type CombatEvent =
  | { type: 'swing'; weapon: WeaponConfig; x: number; y: number; facing: 1 | -1 }
  | { type: 'warning'; enemy: string; x: number; y: number }
  | { type: 'spawned'; enemy: Enemy }
  | { type: 'detected' | 'telegraph' | 'enemyAttack' | 'fade' | 'reappear' | 'shieldUp' | 'shieldDown' | 'enemyBlocked' | 'disabled' | 'rebooted'; enemy: Enemy }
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
  enemies: { uid: number; id: string; state: string; x: number; y: number; hp: number; telegraph: number; dormant: boolean; phased: boolean; blinkTo: number | null; encounter: string; shielded: boolean; disabled: boolean; hover: number }[];
  bolts: { x: number; y: number }[];
  posts: { id: string; x: number; ready: boolean }[];
  encounters: { id: string; state: string; remaining: number }[];
  pending: number;
  pooled: number;
  guardian: {
    id: string; state: string; x: number; phase: number; hp: number; maxHp: number; telegraph: number; attack: string;
    warded: boolean; wardEra: Era; waves: { x: number; era: Era }[]; spear: string; falls: number;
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
  /** Control posts still recharging: seconds left, by id. */
  private postCd = new Map<string, number>();

  constructor(level: LevelDef, defs: readonly EncounterDef[], claimed: Set<string> = new Set(), guardian: GuardianDef | null = null) {
    const ground = groundProbeForLevel(level, 'present');
    this.enemies = new EnemyManager(ground, MAX_ACTIVE_ENEMIES);
    this.spawner = new EnemySpawner(ground);
    this.encounters = new EncounterManager(defs, claimed);
    this.guardian = guardian ? new Guardian(guardian) : null;
    this.enabled = defs.length > 0 || guardian !== null;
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
  }

  /** The Time Core pulled the player back: enemies vanish, unfinished encounters re-arm. */
  respawn(): Enemy[] {
    const gone = this.enemies.despawnAll();
    this.bolts.clear();
    this.postCd.clear();
    this.spawner.clear();
    this.encounters.rearm();
    this.guardian?.respawn();
    this.vitality.reset();
    this.attack.reset();
    return gone;
  }

  get posts(): ControlPostDef[] {
    return this.encounters.defs.flatMap((d) => (d.post ? [d.post] : []));
  }

  postReady(id: string): boolean {
    return (this.postCd.get(id) ?? 0) <= 0;
  }

  /** The control post in reach, while its encounter has a machine out that it could switch off. */
  nearPost(px: number, py: number): ControlPostDef | null {
    for (const d of this.encounters.defs) {
      if (!d.post || Math.abs(px - d.post.x) > 1.2 || Math.abs(py - d.post.y) > 2) continue;
      if (this.enemies.alive(d.id).some((e) => e.cfg.machine)) return d.post;
    }
    return null;
  }

  /** Switch off every machine of the post's encounter. Nothing happens while it recharges. */
  usePost(px: number, py: number): CombatEvent[] {
    const post = this.nearPost(px, py);
    const def = this.encounters.defs.find((d) => d.post === post);
    if (!post || !def || !this.postReady(post.id)) return [];
    const off = this.enemies.alive(def.id).filter((e) => e.disable(post.duration));
    if (off.length) this.postCd.set(post.id, post.duration + post.recharge);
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
      if (this.attack.start(w.basic, p.facing)) ev.push({ type: 'swing', weapon: w, x: p.x, y: p.y, facing: this.attack.facing });
    }

    // the Time Spear's guardian: once it wakes no other encounter runs,
    // not even after it falls: nothing should interrupt taking the spear
    const g = this.guardian;
    this.lastEra = p.era;
    const inField = g ? fieldTimeScale(inp.field, g.x, g.y + 1) < 1 : false;
    if (g) {
      for (const e of g.update(dt, { player: { x: p.x, y: p.y, alive: this.vitality.alive, era: p.era }, timeScale: inField ? GUARDIAN_FIELD_SCALE : 1, inField })) {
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
      player: { x: p.x, y: p.y, alive },
      timeScaleFor: (e) => fieldTimeScale(inp.field, e.x, e.y + e.hover + e.cfg.height / 2),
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
      for (const e of this.enemies.active) {
        if (!e.vulnerable || this.attack.hitThisSwing.has(e.uid) || !overlaps(hb, e.hurtbox())) continue;
        this.attack.hitThisSwing.add(e.uid);
        if (e.shielded) {
          ev.push({ type: 'enemyBlocked', enemy: e });
          continue;
        }
        const dealt = e.hit(this.attack.damage, p.x);
        if (dealt <= 0) continue;
        ev.push({ type: 'enemyHit', enemy: e, dealt });
        if (!e.alive) {
          ev.push({ type: 'enemyDefeated', enemy: e });
          const done = this.encounters.noteDefeated(e.encounter);
          if (done) ev.push(done);
        }
      }
    }

    if (hb && g && !this.attack.hitThisSwing.has(GUARDIAN_UID) && overlaps(hb, g.hurtbox())) {
      const hits = g.hit(this.attack.damage, p.era, inField);
      if (hits.length) this.attack.hitThisSwing.add(GUARDIAN_UID);
      ev.push(...hits);
    }

    // bolts in the air
    for (const b of this.bolts.update(dt, (x, y) => fieldTimeScale(inp.field, x, y))) ev.push({ type: 'boltEnded', x: b.x, y: b.y });

    // enemy attacks
    if (alive) {
      const bolt = this.bolts.touching(playerBox(p.x, p.y));
      if (bolt) {
        this.bolts.remove(bolt);
        ev.push({ type: 'boltEnded', x: bolt.x, y: bolt.y });
        const dealt = this.vitality.hurt(bolt.damage);
        if (dealt > 0) {
          ev.push({ type: 'playerHurt', dealt, hp: this.vitality.hp, fromX: bolt.x - bolt.vx });
          if (!this.vitality.alive) ev.push({ type: 'playerDown' });
        }
      }
      const s = this.vitality.invulnerable > 0 ? null : g?.strikeAt(playerBox(p.x, p.y), p.era);
      const got = s ? this.vitality.hurt(s.damage) : 0;
      if (s && got > 0) {
        ev.push({ type: 'playerHurt', dealt: got, hp: this.vitality.hp, fromX: s.fromX });
        if (!this.vitality.alive) ev.push({ type: 'playerDown' });
      }
      for (const h of resolveEnemyAttacks(this.enemies.active, playerBox(p.x, p.y))) {
        const dealt = this.vitality.hurt(h.damage);
        if (dealt <= 0) continue;
        ev.push({ type: 'playerHurt', dealt, hp: this.vitality.hp, fromX: h.fromX });
        if (!this.vitality.alive) ev.push({ type: 'playerDown' });
      }
    }
    return ev;
  }

  snapshot(): CombatSnapshot {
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
        shielded: e.shielded, disabled: e.disabled, hover: +e.hover.toFixed(2),
      })),
      bolts: this.bolts.live.map((b) => ({ x: +b.x.toFixed(2), y: +b.y.toFixed(2) })),
      posts: this.posts.map((c) => ({ id: c.id, x: c.x, ready: this.postReady(c.id) })),
      encounters: this.encounters.defs.map((d) => ({ id: d.id, state: this.encounters.stateOf(d.id) ?? '', remaining: this.encounters.remaining(d.id) })),
      pending: this.spawner.pending,
      pooled: this.enemies.pooled(),
      guardian: this.guardian && {
        id: this.guardian.def.id, state: this.guardian.state, x: +this.guardian.x.toFixed(2), phase: this.guardian.phaseIndex,
        hp: this.guardian.hp, maxHp: this.guardian.maxHp, telegraph: +this.guardian.telegraph.toFixed(2), attack: this.guardian.attack,
        warded: this.guardian.warded(this.lastEra, false), wardEra: this.guardian.wardEra,
        waves: this.guardian.waves.map((w) => ({ x: +w.x.toFixed(2), era: w.era })), spear: this.guardian.spear, falls: this.guardian.falls,
      },
    };
  }
}
