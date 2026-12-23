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
import { PlayerVitality, playerBox } from './DamageSystem';
import { EncounterManager, type EncounterEvent } from './EncounterManager';
import { weaponFor, type WeaponConfig } from './WeaponManager';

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
  | { type: 'detected' | 'telegraph' | 'enemyAttack' | 'fade' | 'reappear'; enemy: Enemy }
  | { type: 'enemyHit'; enemy: Enemy; dealt: number }
  | { type: 'enemyDefeated'; enemy: Enemy }
  | { type: 'despawned'; enemy: Enemy }
  | { type: 'playerHurt'; dealt: number; hp: number; fromX: number }
  | { type: 'playerDown' }
  | EncounterEvent;

export interface CombatSnapshot {
  enabled: boolean;
  hp: number;
  maxHp: number;
  invulnerable: boolean;
  swing: string;
  swings: number;
  enemies: { uid: number; id: string; state: string; x: number; y: number; hp: number; telegraph: number; dormant: boolean; phased: boolean; blinkTo: number | null; encounter: string }[];
  encounters: { id: string; state: string; remaining: number }[];
  pending: number;
  pooled: number;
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

  constructor(level: LevelDef, defs: readonly EncounterDef[], claimed: Set<string> = new Set()) {
    const ground = groundProbeForLevel(level, 'present');
    this.enemies = new EnemyManager(ground, MAX_ACTIVE_ENEMIES);
    this.spawner = new EnemySpawner(ground);
    this.encounters = new EncounterManager(defs, claimed);
    this.enabled = defs.length > 0;
  }

  /** A fresh run of the level. Encounters in `cleared` (resumed run) stay cleared. */
  startLevel(cleared: Iterable<string> = []): void {
    this.enemies.despawnAll();
    this.spawner.clear();
    this.encounters.reset(cleared);
    this.vitality.reset();
    this.attack.reset();
  }

  /** The Time Core pulled the player back: enemies vanish, unfinished encounters re-arm. */
  respawn(): Enemy[] {
    const gone = this.enemies.despawnAll();
    this.spawner.clear();
    this.encounters.rearm();
    this.vitality.reset();
    this.attack.reset();
    return gone;
  }

  update(dt: number, inp: CombatInput): CombatEvent[] {
    const ev: CombatEvent[] = [];
    if (!this.enabled) return ev;
    const p = inp.player;
    this.vitality.tick(dt);
    this.attack.update(dt);

    if (inp.attackPressed && this.vitality.alive) {
      const w = weaponFor(p.character);
      if (this.attack.start(w.basic, p.facing)) ev.push({ type: 'swing', weapon: w, x: p.x, y: p.y, facing: this.attack.facing });
    }

    // encounters → spawn queue
    for (const e of this.encounters.update(p.x, p.y, p.era)) {
      ev.push(e);
      if (e.type === 'started') {
        for (const s of e.def.spawns) {
          this.spawner.enqueue({ enemy: s.enemy, x: s.x, y: s.y, encounter: e.def.id, arena: e.def.arena, delay: s.delay ?? 0 });
        }
      } else if (e.type === 'abandoned') {
        this.spawner.clear(e.def.id);
        for (const gone of this.enemies.despawnAll(e.def.id)) ev.push({ type: 'despawned', enemy: gone });
      }
    }
    for (const s of this.spawner.update(dt, p.x)) {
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
      timeScaleFor: (e) => fieldTimeScale(inp.field, e.x, e.y + e.cfg.height / 2),
      dormantFor: (e) => !enemyExistsIn(e.cfg, p.era),
      echoSight: inp.echoSight,
    })) {
      if (m.type === 'attack') ev.push({ type: 'enemyAttack', enemy: m.enemy });
      else if (m.type !== 'lostTarget') ev.push({ type: m.type, enemy: m.enemy });
    }

    // the player's swing
    const hb = this.attack.hitbox(p.x, p.y);
    if (hb) {
      for (const e of this.enemies.active) {
        if (!e.vulnerable || this.attack.hitThisSwing.has(e.uid) || !overlaps(hb, e.hurtbox())) continue;
        this.attack.hitThisSwing.add(e.uid);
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

    // enemy attacks
    if (alive) {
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
      })),
      encounters: this.encounters.defs.map((d) => ({ id: d.id, state: this.encounters.stateOf(d.id) ?? '', remaining: this.encounters.remaining(d.id) })),
      pending: this.spawner.pending,
      pooled: this.enemies.pooled(),
    };
  }
}
