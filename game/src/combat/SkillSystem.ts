import type { CharacterId } from '../config/characters';
import type { FieldState } from './AbilityCombat';
import { skillFor, SKILLS, SKILL_SLOTS, type CombatSkill, type SkillId, type SkillSlot } from './CombatSkills';
import type { CombatStats } from './CombatUpgrades';

/** Seconds the strike button is held, from the press, before the power skill goes off. */
export const HOLD_TIME = 0.5;
/** A cast that found no target gives most of its cooldown back. */
const MISS_COOLDOWN = 1;

export interface FlyingCut { x: number; y: number; dir: 1 | -1; left: number; speed: number; damage: number; hit: Set<number> }
export interface Turret { x: number; y: number; left: number; next: number; range: number; damage: number; facing: 1 | -1 }
export interface Barrier { x: number; y: number; left: number; side: 1 | -1 }
export interface GuardState { skill: CombatSkill; left: number; total: number }

/**
 * What skills need to remember between steps: cooldowns, the hold, the guard, and what was
 * left in the world (slow field, flying cut, turret, barrier). One of each at most, so there
 * is nothing to pool. CombatManager decides whom they touch.
 */
export class SkillSystem {
  private cd = new Map<SkillId, number>();
  guard: GuardState | null = null;
  field: (FieldState & { left: number }) | null = null;
  cut: FlyingCut | null = null;
  turret: Turret | null = null;
  barrier: Barrier | null = null;
  /** Seconds the strike button has been held for the power skill (0: not charging). */
  held = 0;

  static unlocked(c: CharacterId, slot: SkillSlot, reached: number): CombatSkill | null {
    const k = skillFor(c, slot);
    return reached >= k.unlockLevel ? k : null;
  }

  ready(id: SkillId): boolean {
    return (this.cd.get(id) ?? 0) <= 0;
  }

  /** 1 = ready, 0 = just used. */
  readiness(id: SkillId, stats: CombatStats): number {
    return 1 - Math.min(1, (this.cd.get(id) ?? 0) / (SKILLS[id].cooldown * stats.cooldown));
  }

  spend(k: CombatSkill, stats: CombatStats, missed = false): void {
    this.cd.set(k.id, missed ? MISS_COOLDOWN : k.cooldown * stats.cooldown);
  }

  /** A counter that worked is ready again sooner. */
  refund(id: SkillId, part: number): void {
    this.cd.set(id, (this.cd.get(id) ?? 0) * (1 - part));
  }

  tick(dt: number): void {
    for (const [id, left] of this.cd) this.cd.set(id, Math.max(0, left - dt));
    if (this.guard && (this.guard.left -= dt) <= 0) this.guard = null;
    if (this.field && (this.field.left -= dt) <= 0) this.field = null;
    if (this.turret && (this.turret.left -= dt) <= 0) this.turret = null;
    if (this.barrier && (this.barrier.left -= dt) <= 0) this.barrier = null;
  }

  /** Advance the hold; true on the step the power skill should go off. */
  hold(dt: number, down: boolean, pressed: boolean, can: boolean): boolean {
    if (pressed && can) this.held = dt;
    else if (!down || !can) this.held = 0;
    else if (this.held > 0) this.held += dt;
    if (this.held < HOLD_TIME) return false;
    this.held = 0;
    return true;
  }

  /** What stands in the world goes; cooldowns stay unless `all`. */
  clear(all = true): void {
    this.guard = this.field = this.cut = this.turret = this.barrier = null;
    this.held = 0;
    if (all) this.cd.clear();
  }

  hud(c: CharacterId, reached: number, stats: CombatStats): { slot: SkillSlot; id: SkillId; name: string; ready: number }[] {
    return SKILL_SLOTS.flatMap((slot) => {
      const k = SkillSystem.unlocked(c, slot, reached);
      return k ? [{ slot, id: k.id, name: k.name, ready: this.readiness(k.id, stats) }] : [];
    });
  }
}
