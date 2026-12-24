import { enemyAllowedIn, getEnemy, NO_ENEMY_LEVELS } from '../enemies/EnemyRegistry';
import { FIGHT_MERCY_AFTER } from '../enemies/threat';
import { sealId } from '../levels/road';
import { MAX_ACTIVE_ENEMIES } from '../enemies/EnemyManager';
import { RUBY_FIRST_LEVEL, type EncounterDef } from '../levels/data/encounters';
import type { LevelDef } from '../levels/LevelData';
import { enemyExistsIn } from './AbilityCombat';
import type { Era } from '../time/TimeState';

export type EncounterState = 'armed' | 'active' | 'cleared' | 'abandoned';

export type EncounterEvent =
  | { type: 'started'; def: EncounterDef }
  | { type: 'cleared'; def: EncounterDef; firstTime: boolean }
  | { type: 'abandoned'; def: EncounterDef };

interface Run { def: EncounterDef; state: EncounterState; spawned: number; defeated: number; falls: number }

/**
 * Encounter flow: armed → active (player entered the trigger) → cleared (every
 * spawn defeated), or abandoned (the player walked away; it re-arms) — and reset to
 * armed on respawn. Cleared encounters stay cleared for the rest of the run.
 *
 * One-time rewards: `claimed` holds the ids already rewarded (saved in story flags),
 * so replaying a level can't farm a reward twice.
 */
export class EncounterManager {
  private runs: Run[];

  constructor(defs: readonly EncounterDef[], public claimed: Set<string> = new Set()) {
    this.runs = defs.map((def) => ({ def, state: 'armed', spawned: 0, defeated: 0, falls: 0 }));
  }

  get defs(): EncounterDef[] {
    return this.runs.map((r) => r.def);
  }

  stateOf(id: string): EncounterState | undefined {
    return this.runs.find((r) => r.def.id === id)?.state;
  }

  activeRun(): Run | undefined {
    return this.runs.find((r) => r.state === 'active');
  }

  /** Fresh level start: everything armed. `alreadyCleared` stay cleared (resumed run). */
  reset(alreadyCleared: Iterable<string> = []): void {
    const done = new Set(alreadyCleared);
    for (const r of this.runs) {
      r.state = done.has(r.def.id) ? 'cleared' : 'armed';
      r.falls = 0;
      r.spawned = 0;
      r.defeated = 0;
    }
  }

  /** After a respawn: an unfinished encounter starts over (its enemies are gone). */
  rearm(fell = false): void {
    for (const r of this.runs) if (r.state !== 'cleared') {
      if (fell && r.state === 'active') r.falls++;
      r.state = 'armed';
      r.spawned = 0;
      r.defeated = 0;
    }
  }

  /** Check triggers and leaving. Returns events; `started` means: queue its spawns now. */
  update(px: number, py: number, era: Era): EncounterEvent[] {
    const ev: EncounterEvent[] = [];
    for (const r of this.runs) {
      const d = r.def;
      if (r.state === 'abandoned') r.state = 'armed';
      if (r.state === 'armed') {
        const t = d.trigger;
        const inside = Math.abs(px - t.x) <= t.w / 2 && Math.abs(py - t.y) <= t.h / 2;
        const exists = d.spawns.some((s) => { const c = getEnemy(s.enemy); return c ? enemyExistsIn(c, era) : false; });
        if (inside && exists) {
          r.state = 'active';
          r.spawned = 0;
          r.defeated = 0;
          ev.push({ type: 'started', def: d });
        }
      } else if (r.state === 'active') {
        if (px < d.arena.minX - d.leaveDistance || px > d.arena.maxX + d.leaveDistance) {
          r.state = 'abandoned';
          ev.push({ type: 'abandoned', def: d });
        }
      }
    }
    return ev;
  }

  /** After several falls in the same fight its enemies come back gentler. */
  gentle(id: string): boolean {
    return (this.runs.find((r) => r.def.id === id)?.falls ?? 0) >= FIGHT_MERCY_AFTER;
  }

  /** Is this fight's way out sealed? */
  sealed(id: string): boolean {
    const r = this.runs.find((x) => x.def.id === id);
    return r !== undefined && r.def.required && r.state !== 'cleared';
  }

  noteSpawned(id: string): void {
    const r = this.runs.find((x) => x.def.id === id);
    if (r) r.spawned++;
  }

  /** An enemy of encounter `id` was defeated; returns the 'cleared' event when it was the last. */
  noteDefeated(id: string): EncounterEvent | null {
    const r = this.runs.find((x) => x.def.id === id);
    if (!r || r.state !== 'active') return null;
    r.defeated++;
    if (r.defeated < r.def.spawns.length) return null;
    r.state = 'cleared';
    const firstTime = !this.claimed.has(r.def.id);
    this.claimed.add(r.def.id);
    return { type: 'cleared', def: r.def, firstTime };
  }

  remaining(id: string): number {
    const r = this.runs.find((x) => x.def.id === id);
    return r ? Math.max(0, r.def.spawns.length - r.defeated) : 0;
  }
}

/**
 * Data checks for every encounter (run by the unit tests). Returns problems found;
 * an empty list means the encounter respects the progression rules.
 */
export function validateEncounter(def: EncounterDef, level: LevelDef | undefined): string[] {
  const p: string[] = [];
  if (def.level >= NO_ENEMY_LEVELS.from && def.level <= NO_ENEMY_LEVELS.to) p.push(`${def.id}: Levels 1–2 have no enemies`);
  if (!level) p.push(`${def.id}: unknown level ${def.levelId}`);
  else if (level.number !== def.level) p.push(`${def.id}: level number ${def.level} does not match ${level.id} (${level.number})`);
  if (def.required && level) {
    const seal = level.doors?.find((d) => d.id === sealId(def.id));
    if (!seal) p.push(`${def.id}: required, but the level has no seal for it`);
    else if (seal.x < def.arena.maxX || seal.x > def.arena.maxX + def.leaveDistance) p.push(`${def.id}: its seal at ${seal.x} is not just past the arena`);
  }
  if (def.spawns.length === 0) p.push(`${def.id}: no spawns`);
  if (def.maxActive > MAX_ACTIVE_ENEMIES) p.push(`${def.id}: maxActive above the cap of ${MAX_ACTIVE_ENEMIES}`);
  if (def.reward.kind === 'ruby' && def.level < RUBY_FIRST_LEVEL) p.push(`${def.id}: Rubies only from Level ${RUBY_FIRST_LEVEL}`);
  if (def.required && def.reward.kind === 'ruby') p.push(`${def.id}: a mandatory encounter can't depend on Rubies`);
  if (def.post && (def.post.x < def.arena.minX || def.post.x > def.arena.maxX)) p.push(`${def.id}: control post outside the arena`);
  if (def.post && !def.spawns.some((s) => (def.post!.kind === 'bell' ? getEnemy(s.enemy)?.keenEars : getEnemy(s.enemy)?.machine))) p.push(`${def.id}: a control post needs a machine to switch off, a bell something that hears it`);
  for (const s of def.spawns) {
    const cfg = getEnemy(s.enemy);
    if (!cfg) p.push(`${def.id}: enemy '${s.enemy}' is not implemented`);
    else if (!enemyAllowedIn(cfg, def.level)) p.push(`${def.id}: ${cfg.name} (${cfg.tier}) is not allowed in Level ${def.level}`);
    if (s.x < def.arena.minX || s.x > def.arena.maxX) p.push(`${def.id}: spawn x ${s.x} outside the arena`);
    if (level && (s.x < level.bounds.minX || s.x > level.bounds.maxX)) p.push(`${def.id}: spawn x ${s.x} outside the level`);
  }
  return p;
}
