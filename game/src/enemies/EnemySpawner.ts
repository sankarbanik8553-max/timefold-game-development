import type { LevelDef } from '../levels/LevelData';
import type { Era } from '../time/TimeState';
import type { GroundProbe } from './EnemyAI';

/**
 * Spawning rules (ENCOUNTER_DESIGN.md):
 *  - every enemy is announced by a warning cue (temporal particles, a silhouette
 *    fading in, a low sound and a faint ground tremor) before it can act,
 *  - nothing ever spawns within MIN_SPAWN_DISTANCE of the player: a point that is
 *    too close is moved away from the player inside the arena, or the spawn waits.
 */
export const WARNING_TIME = 1.2;
export const MIN_SPAWN_DISTANCE = 6;

export interface SpawnRequest {
  enemy: string;
  x: number;
  y: number;
  encounter: string;
  arena: { minX: number; maxX: number };
  /** Seconds after the encounter starts. */
  delay: number;
}

export type SpawnerEvent =
  | { type: 'warning'; req: SpawnRequest; x: number; y: number }
  | { type: 'spawn'; req: SpawnRequest; x: number; y: number; facing: 1 | -1 };

interface Pending { req: SpawnRequest; wait: number; warn: number; x: number; y: number; warned: boolean }

export class EnemySpawner {
  private queue: Pending[] = [];

  constructor(private ground: GroundProbe) {}

  get pending(): number {
    return this.queue.length;
  }

  enqueue(req: SpawnRequest): void {
    this.queue.push({ req, wait: req.delay, warn: WARNING_TIME, x: req.x, y: req.y, warned: false });
  }

  /** Drop queued spawns (all, or one encounter's). */
  clear(encounter?: string): void {
    this.queue = encounter ? this.queue.filter((p) => p.req.encounter !== encounter) : [];
  }

  /**
   * `room`: how many more enemies this request's encounter may have out right now. A spawn
   * without room waits silently, so its warning is shown once, just before it appears.
   */
  update(dt: number, playerX: number, room: (req: SpawnRequest) => number = () => Infinity): SpawnerEvent[] {
    const ev: SpawnerEvent[] = [];
    for (const p of [...this.queue]) {
      if (p.wait > 0) {
        p.wait -= dt;
        continue;
      }
      if (!p.warned) {
        // on their way, or out this very step (not yet counted by `room`)
        const mine = (o: { req: SpawnRequest }) => o.req.encounter === p.req.encounter;
        const coming = this.queue.filter((o) => o.warned && mine(o)).length + ev.filter((o) => o.type === 'spawn' && mine(o)).length;
        if (room(p.req) - coming <= 0) continue;
        const at = this.placeAway(p.req, playerX);
        if (!at) continue; // nowhere fair to appear yet: try again next step
        p.x = at.x;
        p.y = at.y;
        p.warned = true;
        ev.push({ type: 'warning', req: p.req, x: p.x, y: p.y });
        continue;
      }
      p.warn -= dt;
      if (p.warn <= 0) {
        this.queue.splice(this.queue.indexOf(p), 1);
        ev.push({ type: 'spawn', req: p.req, x: p.x, y: p.y, facing: playerX < p.x ? -1 : 1 });
      }
    }
    return ev;
  }

  /** The requested point if it is far enough from the player, else the nearest fair point in the arena. */
  placeAway(req: SpawnRequest, playerX: number): { x: number; y: number } | null {
    const ok = (x: number) => x >= req.arena.minX && x <= req.arena.maxX
      && Math.abs(x - playerX) >= MIN_SPAWN_DISTANCE && this.ground.canStand(x, req.y) && !this.ground.blocked(x, req.y, 0.8);
    if (ok(req.x)) return { x: req.x, y: req.y };
    const side = req.x >= playerX ? 1 : -1;
    for (const s of [side, -side]) {
      for (let d = MIN_SPAWN_DISTANCE; d <= MIN_SPAWN_DISTANCE + 6; d += 0.5) {
        const x = playerX + s * d;
        if (ok(x)) return { x, y: req.y };
      }
    }
    return null;
  }
}

/**
 * Ground and walls from a level's static blocks, as a creature of `era` sees them.
 * Era-specific blocks of the other era and decorative blocks are ignored; doors
 * always count as walls (enemies never open them).
 */
export function groundProbeForLevel(def: LevelDef, era: Era = 'present'): GroundProbe {
  const solids = def.blocks.filter((b) => b.solid !== false && (b.presence ?? 'both') !== (era === 'present' ? 'past' : 'present'));
  const doors = def.doors ?? [];
  const boxes = [...solids, ...doors].map((b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, y0: b.y - b.h / 2, y1: b.y + b.h / 2 }));
  return {
    canStand(x, y) {
      return boxes.some((b) => x >= b.x0 + 0.05 && x <= b.x1 - 0.05 && Math.abs(b.y1 - y) < 0.3);
    },
    blocked(x, y, h) {
      return boxes.some((b) => x > b.x0 && x < b.x1 && b.y0 < y + h && b.y1 > y + 0.3);
    },
  };
}
