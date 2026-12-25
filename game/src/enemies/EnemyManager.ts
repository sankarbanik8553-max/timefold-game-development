import { Enemy, type AIContext, type EnemyEvent, type GroundProbe } from './EnemyAI';
import { attackersFor, scaledEnemy } from './threat';
import { getEnemy } from './EnemyRegistry';
import type { Era } from '../time/TimeState';
import { LANES, laneOf } from '../config/road';

/** Never more than this many enemies at once, whatever the encounters ask for. */
export const MAX_ACTIVE_ENEMIES = 4;

export interface ManagerContext {
  player: { x: number; y: number; z?: number; alive: boolean };
  /** Per-enemy time scale (Kael's field) and era presence. */
  timeScaleFor: (e: Enemy) => number;
  dormantFor: (e: Enemy) => boolean;
  /** Aaron's Echo Sight is on (reveals faded Echo Wisps). */
  echoSight?: boolean;
  era?: Era;
}

/** Further off to the side than this an enemy does not begin a strike. */
const STRIKE_ACROSS = 0.7;
/** So long an enemy takes to notice that he changed path. */
const NOTICE = 0.55;

export type ManagerEvent = EnemyEvent | { type: 'despawned'; enemy: Enemy };

/**
 * Owns the live enemies: a small pool (objects are reused, never re-allocated per
 * spawn), the simultaneous-enemy cap, and the attack tokens — how many enemies
 * may wind up or attack at the same moment (one in early levels, two later).
 */
export class EnemyManager {
  readonly active: Enemy[] = [];
  private pool = new Map<string, Enemy[]>();
  /** Campaign level: how strong enemies are (threat.ts). 0: the plain creatures. */
  level = 0;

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
    const plain = getEnemy(id);
    if (!plain || plain.status !== 'implemented' || this.active.length >= this.cap) return null;
    const cfg = scaledEnemy(plain, this.level);
    const list = this.pool.get(id);
    const i = list?.findIndex((o) => o.cfg === cfg) ?? -1;
    const e = i >= 0 ? list!.splice(i, 1)[0] : new Enemy(cfg);
    e.spawn(x, y, bounds, facing, encounter);
    e.z = e.aimZ = e.laneZ = e.laneFor = 0;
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

  /**
   * Their step to another path. One that winds up or strikes keeps its line, so a step aside
   * in time makes it miss: that is what the three paths are for. Several come on different ones.
   */
  private across(e: Enemy, px: number, pz: number, t: number): void {
    const st = e.state, bolt = e.cfg.attack.bolt;
    if (bolt && (st !== 'prepareAttack' || e.fsm.elapsed < e.cfg.attack.telegraph - bolt.lock)) e.aimZ = pz;
    if (!e.alive || e.disabled || e.phased || e.snaredFor > 0 || (st !== 'patrol' && st !== 'chase' && st !== 'recover' && st !== 'idle')) return;
    const near = st === 'chase' && Math.abs(e.x - px) < 3.6, his = laneOf(pz);
    const want = near && !bolt ? his : st === 'chase' && !bolt ? (his + e.uid) % 3 : (e.uid * 2) % 3;
    if (want === laneOf(e.laneZ)) e.laneFor = 0;
    else if ((e.laneFor += t) > NOTICE) { e.laneZ = LANES[want]; e.laneFor = 0; }
    const d = e.laneZ - e.z, step = Math.max(2.4, e.cfg.chaseSpeed * 1.1) * t;
    e.z += Math.max(-step, Math.min(step, d));
  }

  private attackers(): Enemy[] {
    return this.active.filter((e) => e.alive && !e.dormant && !e.phased && (e.state === 'prepareAttack' || e.state === 'attack'));
  }

  update(dt: number, ctx: ManagerContext): ManagerEvent[] {
    const out: ManagerEvent[] = [];
    for (const e of [...this.active]) {
      const ai: AIContext = {
        player: ctx.player,
        ground: this.ground,
        mayAttack: (me) => {
          const a = this.attackers();
          if (ctx.player.z !== undefined && !me.cfg.attack.bolt && me.cfg.attack.shape !== 'burst' && Math.abs(me.z - ctx.player.z) > STRIKE_ACROSS) return false;
          return a.includes(me) || a.length < attackersFor(this.level);
        },
        timeScale: ctx.timeScaleFor(e),
        dormant: ctx.dormantFor(e),
        echoSight: ctx.echoSight,
        era: ctx.era,
      };
      out.push(...e.update(dt, ai));
      if (ctx.player.z !== undefined && !ai.dormant) this.across(e, ctx.player.x, ctx.player.z, dt * ai.timeScale);
      if (e.finished) {
        this.despawn(e);
        out.push({ type: 'despawned', enemy: e });
      }
    }
    return out;
  }
}
