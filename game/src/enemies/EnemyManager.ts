import { Enemy, type AIContext, type EnemyEvent, type GroundProbe } from './EnemyAI';
import { getEnemy } from './EnemyRegistry';
import type { Era } from '../time/TimeState';

/** Never more than this many enemies at once, whatever the encounters ask for. */
export const MAX_ACTIVE_ENEMIES = 4;

export interface ManagerContext {
  player: { x: number; y: number; alive: boolean };
  /** Per-enemy time scale (Kael's field) and era presence. */
  timeScaleFor: (e: Enemy) => number;
  dormantFor: (e: Enemy) => boolean;
  /** Aaron's Echo Sight is on (reveals faded Echo Wisps). */
  echoSight?: boolean;
  era?: Era;
}

export type ManagerEvent = EnemyEvent | { type: 'despawned'; enemy: Enemy };

/**
 * Owns the live enemies: a small pool (objects are reused, never re-allocated per
 * spawn), the simultaneous-enemy cap, and the attack token — only one enemy winds
 * up or attacks at a time, so the player is never hit from two sides at once.
 */
export class EnemyManager {
  readonly active: Enemy[] = [];
  private pool = new Map<string, Enemy[]>();

  constructor(private ground: GroundProbe, readonly cap = MAX_ACTIVE_ENEMIES) {}

  get count(): number {
    return this.active.length;
  }

  /** Living (not dissolving) enemies, optionally of one encounter. */
  alive(encounter?: string): Enemy[] {
    return this.active.filter((e) => e.alive && (encounter === undefined || e.encounter === encounter));
  }

  /** Spawn from the registry; null if the id is unknown/planned or the cap is reached. */
  spawn(id: string, x: number, y: number, bounds: { minX: number; maxX: number }, facing: 1 | -1, encounter = ''): Enemy | null {
    const cfg = getEnemy(id);
    if (!cfg || cfg.status !== 'implemented' || this.active.length >= this.cap) return null;
    const free = this.pool.get(id)?.pop();
    const e = free ?? new Enemy(cfg);
    e.spawn(x, y, bounds, facing, encounter);
    this.active.push(e);
    return e;
  }

  /** Remove now (no dissolve), e.g. when the player respawns or leaves the encounter. */
  despawn(e: Enemy): void {
    const i = this.active.indexOf(e);
    if (i < 0) return;
    this.active.splice(i, 1);
    const list = this.pool.get(e.cfg.id) ?? [];
    list.push(e);
    this.pool.set(e.cfg.id, list);
  }

  despawnAll(encounter?: string): Enemy[] {
    const gone = this.active.filter((e) => encounter === undefined || e.encounter === encounter);
    gone.forEach((e) => this.despawn(e));
    return gone;
  }

  /** Pooled objects waiting for reuse (tests / debug): of one kind, or all. */
  pooled(id?: string): number {
    if (id !== undefined) return this.pool.get(id)?.length ?? 0;
    let n = 0;
    for (const list of this.pool.values()) n += list.length;
    return n;
  }

  private attacker(): Enemy | null {
    return this.active.find((e) => e.alive && !e.dormant && !e.phased && (e.state === 'prepareAttack' || e.state === 'attack')) ?? null;
  }

  update(dt: number, ctx: ManagerContext): ManagerEvent[] {
    const out: ManagerEvent[] = [];
    for (const e of [...this.active]) {
      const ai: AIContext = {
        player: ctx.player,
        ground: this.ground,
        mayAttack: (me) => {
          const a = this.attacker();
          return a === null || a === me;
        },
        timeScale: ctx.timeScaleFor(e),
        dormant: ctx.dormantFor(e),
        echoSight: ctx.echoSight,
        era: ctx.era,
      };
      out.push(...e.update(dt, ai));
      if (e.finished) {
        this.despawn(e);
        out.push({ type: 'despawned', enemy: e });
      }
    }
    return out;
  }
}
