import { FIXED_DT } from '../../src/config/physics';
import type { ProtoSim, SimEvent, SimInput } from '../../src/prototype/ProtoSim';

const NONE: SimInput = { x: 0, y: 0, jump: false, jumpHeld: false, attack: false, interact: false, timeShift: false, sight: false };

/** Plays the test room with the same buttons a player has. */
export class ProtoBot {
  log: SimEvent[] = [];
  modes = new Set<string>();
  constructor(readonly sim: ProtoSim) {}

  tick(inp: Partial<SimInput> = {}): void {
    this.log.push(...this.sim.step(FIXED_DT, { ...NONE, ...inp }));
    this.modes.add(this.sim.body.mode);
  }
  wait(seconds: number, inp: Partial<SimInput> = {}): void { for (let t = 0; t < seconds; t += FIXED_DT) this.tick(inp); }
  has(type: string): boolean { return this.log.some((e) => e.type === type); }
  moved(move: string): boolean { return this.log.some((e) => e.type === 'move' && e.move === move); }
  /** Where a place on the flat land is now. */
  at(x: number): number { return this.sim.world.toWorld(x); }

  lane(to: number): void {
    for (let i = 0; i < 6 && this.sim.body.lane !== to; i++) {
      const y = this.sim.body.lane > to ? 1 : -1;
      this.tick({ y }); this.wait(0.3);
    }
    if (this.sim.body.lane !== to) throw new Error(`could not reach path ${to} at x ${this.sim.body.x.toFixed(1)}`);
  }

  /** Hold right (or left) until `done`; `each` may add buttons. */
  run(done: () => boolean, each: () => Partial<SimInput> = () => ({}), dir = 1, max = 20): void {
    for (let t = 0; t < max; t += FIXED_DT) { if (done()) return; this.tick({ x: dir, ...each() }); }
    const b = this.sim.body;
    throw new Error(`stuck at x ${b.x.toFixed(2)} y ${b.y.toFixed(2)} z ${b.z.toFixed(1)} mode ${b.mode} part ${this.sim.part}`);
  }
  to(x: number, max = 20): void {
    const dir = this.at(x) > this.sim.body.x ? 1 : -1;
    this.run(() => (this.at(x) - this.sim.body.x) * dir <= 0.1, undefined, dir, max);
    this.wait(0.15);
  }
  /** Run to `edge`, jump, and in the air follow `plan` until standing beyond `land`. */
  leap(edge: number, land: number, plan: { dash?: boolean; glide?: boolean } = {}): void {
    const e = this.at(edge) - 0.25;
    this.run(() => this.sim.body.x >= e);
    this.tick({ x: 1, jump: true, jumpHeld: true });
    let dashed = false;
    this.run(() => this.sim.body.move.grounded && this.sim.body.x > this.at(land), () => {
      const b = this.sim.body;
      const dash = Boolean(plan.dash) && !dashed && b.move.vy < 1 && b.mode !== 'side';
      if (dash) dashed = true;
      return { jump: dash, jumpHeld: plan.glide || b.move.vy > 0 };
    }, 1, 8);
  }
  /** Fight whoever stands on the way until the stretch is clear. */
  clear(from: number, to: number): void {
    const s = this.sim;
    for (let t = 0; t < 90; t += FIXED_DT) {
      const foe = s.foesHere.filter((f) => f.enemy.alive && f.enemy.x > this.at(from) && f.enemy.x < this.at(to)).sort((a, b) => Math.abs(a.enemy.x - s.body.x) - Math.abs(b.enemy.x - s.body.x))[0];
      if (!foe) return;
      const b = s.body, e = foe.enemy, dx = e.x - b.x;
      if (Math.abs(foe.z - b.z) > 1 && (e.state === 'prepareAttack' || e.state === 'attack' || s.bolts.live.length > 0)) { this.tick(); continue; } // let it strike the empty path
      if (Math.abs(foe.z - b.z) > 1 && b.lane !== foe.lane && Math.round(t * 60) % 20 === 0) { this.tick({ y: b.lane > foe.lane ? 1 : -1 }); continue; }
      const danger = s.foesHere.some((f) => f.enemy.state === 'prepareAttack' && f.enemy.telegraph > 0.55 && Math.abs(f.z - b.z) < 1 && Math.abs(f.enemy.x - b.x) < 9);
      if (danger) { // step to the emptier neighbouring path
        const crowd = (l: number) => (l < 0 || l > 2 ? 99 : s.foesHere.filter((f) => f.lane === l && Math.abs(f.enemy.x - b.x) < 5).length);
        this.tick(); this.tick({ y: crowd(b.lane - 1) <= crowd(b.lane + 1) ? 1 : -1 }); this.wait(0.35); continue;
      }
      const close = Math.abs(dx) < 1.35;
      const high = e.hurtbox().y0 > b.y + 0.4; // a drone hovers: jump at it
      const stuck = b.wall !== null && !close;
      if (stuck && b.move.grounded) { this.tick({ y: b.lane === 0 ? -1 : 1 }); this.wait(0.3); continue; }
      const reach = !high || b.y > 1.4;
      this.tick({ jump: close && high && b.move.grounded, jumpHeld: high, x: close ? (Math.sign(dx) === b.facing ? 0 : Math.sign(dx)) : Math.sign(dx), attack: close && reach && Math.sign(dx) === b.facing, sight: e.phased && !s.sight.active && s.sight.cooldownLeft <= 0 });
    }
    throw new Error('fight not won');
  }
  use(kind: string): void {
    const t = this.sim.target();
    if (t?.kind !== kind) throw new Error(`expected ${kind} at x ${this.sim.body.x.toFixed(1)}, found ${t?.kind ?? 'nothing'}`);
    this.tick({ interact: true });
  }
  settle(): void { for (let i = 0; i < 300 && this.sim.world.moving; i++) this.tick(); }
}
