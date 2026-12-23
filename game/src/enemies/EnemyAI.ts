import type { EnemyConfig } from './EnemyConfig';
import { EnemyHealth } from './EnemyHealth';
import { EnemyStateMachine } from './EnemyStateMachine';

/** Axis-aligned box on the gameplay plane: [x0, x1] × [y0, y1]. */
export interface Box2 { x0: number; x1: number; y0: number; y1: number }

/** What an enemy may stand on and walk into (see groundProbeForLevel). */
export interface GroundProbe {
  /** Solid ground under `x` at feet height `y`. */
  canStand(x: number, y: number): boolean;
  /** A solid block in the way of a body at `x` (feet `y`, height `h`). */
  blocked(x: number, y: number, h: number): boolean;
}

export interface AIContext {
  player: { x: number; y: number; alive: boolean };
  ground: GroundProbe;
  /** Attack token: may this enemy begin a wind-up now? (One attacker at a time.) */
  mayAttack: (e: Enemy) => boolean;
  /** Kael's temporal field slows enemies inside it (AbilityCombat). */
  timeScale: number;
  /** The creature does not exist in the current era: it waits, harmless and untouchable. */
  dormant: boolean;
}

export type EnemyEvent =
  | { type: 'detected'; enemy: Enemy }
  | { type: 'telegraph'; enemy: Enemy }
  | { type: 'attack'; enemy: Enemy }
  | { type: 'lostTarget'; enemy: Enemy };

let nextUid = 1;

/**
 * One enemy's simulation: position on the gameplay plane, the state machine and its
 * decisions. Pure logic (no Three.js, no Rapier), so it is unit-tested headless and
 * its view only mirrors it. Enemies walk along the ground line of their arena and
 * never leave it, so they can't fall into gaps or wander into puzzle areas.
 */
export class Enemy {
  uid = nextUid++;
  x = 0;
  /** Feet height (top of the ground it walks on). */
  y = 0;
  vx = 0;
  facing: 1 | -1 = -1;
  readonly fsm = new EnemyStateMachine();
  readonly health: EnemyHealth;
  bounds = { minX: -Infinity, maxX: Infinity };
  /** The current attack has already hit the player (one hit per attack). */
  landed = false;
  dormant = false;
  /** Encounter that spawned it. */
  encounter = '';
  private attackCd = 0;
  private lostFor = 0;
  private patrolDir: 1 | -1 = -1;

  constructor(readonly cfg: EnemyConfig) {
    this.health = new EnemyHealth(cfg.health);
  }

  get state() {
    return this.fsm.state;
  }

  get alive(): boolean {
    return this.state !== 'defeated';
  }

  /** Dissolve finished: the manager may return it to the pool. */
  get finished(): boolean {
    return this.state === 'defeated' && this.fsm.elapsed >= this.cfg.defeatTime;
  }

  /** Telegraph progress 0..1 while winding up (drives the glow). */
  get telegraph(): number {
    return this.state === 'prepareAttack' ? Math.min(1, this.fsm.elapsed / this.cfg.attack.telegraph) : 0;
  }

  spawn(x: number, y: number, bounds: { minX: number; maxX: number }, facing: 1 | -1, encounter = ''): void {
    this.uid = nextUid++;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.facing = facing;
    this.patrolDir = facing;
    this.bounds = bounds;
    this.encounter = encounter;
    this.fsm.reset();
    this.health.reset();
    this.attackCd = 0;
    this.lostFor = 0;
    this.landed = false;
    this.dormant = false;
  }

  hurtbox(): Box2 {
    const c = this.cfg;
    return { x0: this.x - c.halfWidth, x1: this.x + c.halfWidth, y0: this.y, y1: this.y + c.height };
  }

  /** The live hit box during 'attack' (null otherwise). */
  attackBox(): Box2 | null {
    if (this.state !== 'attack' || this.dormant) return null;
    const r = this.cfg.attack.reach;
    const a = this.x + this.facing * 0.1;
    const b = this.x + this.facing * r;
    return { x0: Math.min(a, b), x1: Math.max(a, b), y0: this.y, y1: this.y + this.cfg.height + 0.15 };
  }

  /** Take a hit from something at `fromX`. Returns damage dealt (0 if it didn't count). */
  hit(damage: number, fromX: number): number {
    if (!this.alive || this.dormant) return 0;
    const dealt = this.health.damage(damage);
    if (dealt <= 0) return 0;
    const away = this.x >= fromX ? 1 : -1;
    if (this.health.defeated) {
      this.fsm.go('defeated');
      this.vx = 0;
    } else {
      this.fsm.go('stagger');
      this.vx = away * this.cfg.knockback;
      this.facing = away === 1 ? -1 : 1; // turns to face the attacker
    }
    return dealt;
  }

  update(dt: number, ctx: AIContext): EnemyEvent[] {
    const ev: EnemyEvent[] = [];
    this.dormant = ctx.dormant;
    if (!this.alive) {
      this.fsm.tick(dt);
      return ev;
    }
    if (ctx.dormant) {
      this.vx = 0;
      return ev; // frozen in place: no timers run, nothing can hurt or be hurt
    }
    const t = dt * ctx.timeScale;
    const c = this.cfg;
    this.fsm.tick(t);
    this.health.tick(t);
    this.attackCd = Math.max(0, this.attackCd - t);

    const p = ctx.player;
    const dx = p.x - this.x;
    const adx = Math.abs(dx);
    const dy = p.y - (this.y + c.height * 0.5);
    const toward: 1 | -1 = dx >= 0 ? 1 : -1;
    const sees = p.alive && adx <= c.detectRange && Math.abs(dy) <= c.detectHeight && this.inBounds(p.x, 1.5);
    const el = this.fsm.elapsed;

    switch (this.state) {
      case 'idle':
        this.vx = 0;
        if (sees) this.detect(ev, toward);
        else if (el > 0.8) this.fsm.go('patrol');
        break;
      case 'patrol': {
        if (sees) {
          this.detect(ev, toward);
          break;
        }
        const ahead = this.x + this.patrolDir * (c.halfWidth + 0.25);
        if (!this.safe(ahead, ctx)) this.patrolDir = this.patrolDir === 1 ? -1 : 1;
        this.facing = this.patrolDir;
        this.vx = this.patrolDir * c.patrolSpeed;
        break;
      }
      case 'detect':
        this.vx = 0;
        this.facing = toward;
        if (el >= c.detectTime) this.fsm.go('chase');
        break;
      case 'chase': {
        this.facing = toward;
        const inReach = adx <= c.attackRange && Math.abs(dy) <= 1.4;
        if (inReach && this.attackCd <= 0 && p.alive && ctx.mayAttack(this)) {
          this.vx = 0;
          this.landed = false;
          this.fsm.go('prepareAttack');
          ev.push({ type: 'telegraph', enemy: this });
          break;
        }
        // keep a little distance while waiting for the token / cooldown
        this.vx = adx > c.attackRange * 0.75 ? toward * c.chaseSpeed : 0;
        const gone = !p.alive || adx > c.loseRange || !this.inBounds(p.x, 3);
        this.lostFor = gone ? this.lostFor + t : 0;
        if (this.lostFor >= c.loseTime) {
          this.lostFor = 0;
          this.patrolDir = toward;
          this.fsm.go('patrol');
          ev.push({ type: 'lostTarget', enemy: this });
        }
        break;
      }
      case 'prepareAttack':
        // direction is committed during the wind-up: jumping over or stepping away dodges it
        this.vx = -this.facing * 0.35; // small coil back — part of the readable telegraph
        if (el >= c.attack.telegraph) {
          this.fsm.go('attack');
          ev.push({ type: 'attack', enemy: this });
        }
        break;
      case 'attack':
        this.vx = this.facing * c.attack.lungeSpeed;
        if (el >= c.attack.active) {
          this.attackCd = c.attack.cooldown;
          this.fsm.go('recover');
        }
        break;
      case 'recover':
        this.vx = 0;
        if (el >= c.attack.recover) this.fsm.go(sees ? 'chase' : 'patrol');
        break;
      case 'stagger':
        this.vx *= Math.max(0, 1 - 9 * t);
        if (el >= c.staggerTime) this.fsm.go(p.alive && adx <= c.loseRange ? 'chase' : 'patrol');
        break;
    }

    // move, never off the arena, into a wall or over an edge
    if (this.vx !== 0) {
      const nx = this.x + this.vx * t;
      const lead = nx + Math.sign(this.vx) * c.halfWidth;
      if (this.safe(lead, ctx)) this.x = nx;
      else this.vx = 0;
    }
    return ev;
  }

  private detect(ev: EnemyEvent[], toward: 1 | -1): void {
    this.facing = toward;
    this.vx = 0;
    if (this.fsm.go('detect')) ev.push({ type: 'detected', enemy: this });
  }

  private inBounds(x: number, margin = 0): boolean {
    return x >= this.bounds.minX - margin && x <= this.bounds.maxX + margin;
  }

  private safe(x: number, ctx: AIContext): boolean {
    return this.inBounds(x) && ctx.ground.canStand(x, this.y) && !ctx.ground.blocked(x, this.y, this.cfg.height);
  }
}

export function overlaps(a: Box2, b: Box2): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}
