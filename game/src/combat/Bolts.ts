import type { Box2, Enemy } from '../enemies/EnemyAI';

/** One flying bolt. `ttl` counts down; `floor` is the ground line it fizzles on. */
export interface Bolt { id: number; x: number; y: number; vx: number; vy: number; ttl: number; radius: number; damage: number; floor: number; encounter: string }

const MAX_BOLTS = 4;

/**
 * Bolts fired by gunners (Chronari Drone). They fly straight at the locked aim, slowed
 * inside Kael's field, and end at the player, on the ground or after their life time.
 */
export class Bolts {
  readonly live: Bolt[] = [];
  private next = 1;

  /** Fire from `e` at its locked aim. */
  fire(e: Enemy): Bolt | null {
    const cfg = e.cfg.attack.bolt;
    if (!cfg || !e.aim || this.live.length >= MAX_BOLTS) return null;
    const x = e.x + e.facing * e.cfg.halfWidth;
    const y = e.y + e.hover + e.cfg.height * 0.4;
    const dx = e.aim.x - x;
    const dy = e.aim.y - y;
    const d = Math.hypot(dx, dy) || 1;
    const b: Bolt = {
      id: this.next++, x, y, vx: (dx / d) * cfg.speed, vy: (dy / d) * cfg.speed,
      ttl: cfg.life, radius: cfg.radius, damage: e.cfg.attack.damage, floor: e.y, encounter: e.encounter,
    };
    this.live.push(b);
    return b;
  }

  /** Advance; returns the bolts that ended on the ground or ran out. */
  update(dt: number, scaleAt: (x: number, y: number) => number): Bolt[] {
    const ended: Bolt[] = [];
    for (const b of [...this.live]) {
      const t = dt * scaleAt(b.x, b.y);
      b.x += b.vx * t;
      b.y += b.vy * t;
      b.ttl -= t;
      if (b.ttl <= 0 || b.y - b.radius <= b.floor) {
        this.remove(b);
        ended.push(b);
      }
    }
    return ended;
  }

  /** The first bolt touching `box`. */
  touching(box: Box2): Bolt | undefined {
    return this.live.find((b) => b.x + b.radius > box.x0 && b.x - b.radius < box.x1 && b.y + b.radius > box.y0 && b.y - b.radius < box.y1);
  }

  remove(b: Bolt): void {
    const i = this.live.indexOf(b);
    if (i >= 0) this.live.splice(i, 1);
  }

  clear(encounter?: string): void {
    for (const b of [...this.live]) if (encounter === undefined || b.encounter === encounter) this.remove(b);
  }
}
