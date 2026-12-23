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
  /** Aaron's Echo Sight is on: faded Echo Wisps stay visible and can be struck. */
  echoSight?: boolean;
}

export type EnemyEvent =
  | { type: 'detected'; enemy: Enemy }
  | { type: 'telegraph'; enemy: Enemy }
  | { type: 'attack'; enemy: Enemy }
  | { type: 'lostTarget'; enemy: Enemy }
  | { type: 'fade'; enemy: Enemy }
  | { type: 'reappear'; enemy: Enemy };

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
  /** phaser: faded out of time (untouchable unless `revealed`) until it reappears at `blinkTo`. */
  phased = false;
  blinkTo: number | null = null;
  /** Echo Sight was on during the last update. */
  revealed = false;
  /** guard: the spot it holds. */
  anchor = 0;
  private phaseTimer = 0;
  private phaseLeft = 0;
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
  /** Height of the body's base above the ground line (floating creatures). */
  get hover(): number {
    return this.cfg.hover ?? 0;
  }

  /** Can a strike land right now? */
  get vulnerable(): boolean {
    return this.alive && !this.dormant && (!this.phased || this.revealed);
  }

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
    this.anchor = x;
    const leash = this.cfg.behavior === 'guard' ? this.cfg.leash ?? 1.5 : Infinity;
    this.bounds = { minX: Math.max(bounds.minX, x - leash), maxX: Math.min(bounds.maxX, x + leash) };
    this.encounter = encounter;
    this.phased = false;
    this.blinkTo = null;
    this.revealed = false;
    this.phaseTimer = 0;
    this.phaseLeft = 0;
    this.fsm.reset();
    this.health.reset();
    this.attackCd = 0;
    this.lostFor = 0;
    this.landed = false;
    this.dormant = false;
  }

  hurtbox(): Box2 {
    const c = this.cfg;
    const y0 = this.y + this.hover;
    return { x0: this.x - c.halfWidth, x1: this.x + c.halfWidth, y0, y1: y0 + c.height };
  }

  /** The live hit box during 'attack' (null otherwise). */
  attackBox(): Box2 | null {
    if (this.state !== 'attack' || this.dormant || this.phased) return null;
    const r = this.cfg.attack.reach;
    if (this.cfg.attack.shape === 'burst') {
      return { x0: this.x - r, x1: this.x + r, y0: this.y, y1: this.y + this.hover + this.cfg.height + 0.15 };
    }
    const a = this.x + this.facing * 0.1;
    const b = this.x + this.facing * r;
    return { x0: Math.min(a, b), x1: Math.max(a, b), y0: this.y, y1: this.y + this.cfg.height + 0.15 };
  }

  /** Take a hit from something at `fromX`. Returns damage dealt (0 if it didn't count). */
  hit(damage: number, fromX: number): number {
    if (!this.vulnerable) return 0;
    const dealt = this.health.damage(damage);
    if (dealt <= 0) return 0;
    const away = this.x >= fromX ? 1 : -1;
    if (this.health.defeated) {
      this.fsm.go('defeated');
      this.vx = 0;
      this.phased = false;
      this.blinkTo = null;
    } else if (this.cfg.steadyWindup && (this.state === 'prepareAttack' || this.state === 'attack')) {
      // rooted: the hit counts, but the bristle carries on
    } else {
      if (this.phased) this.reappear(); // struck while faded (Echo Sight): knocked back into time
      this.phaseTimer = 0;
      this.fsm.go('stagger');
      this.vx = away * this.cfg.knockback;
      this.facing = away === 1 ? -1 : 1; // turns to face the attacker
    }
    return dealt;
  }

  update(dt: number, ctx: AIContext): EnemyEvent[] {
    const ev: EnemyEvent[] = [];
    this.dormant = ctx.dormant;
    this.revealed = Boolean(ctx.echoSight);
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
    const dy = p.y - (this.y + this.hover + c.height * 0.5);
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
        if (c.phase && this.phaseStep(t, ctx, ev)) break;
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

  /**
   * Phaser fade cycle while chasing. Returns true while the enemy is faded (it does
   * nothing else then). Fades every `phase.every` s, stays out `phase.duration` s,
   * then reappears `hop` from the player — on the far side when there is room, so the
   * player has to turn — never inside its own attack reach.
   */
  private phaseStep(t: number, ctx: AIContext, ev: EnemyEvent[]): boolean {
    const ph = this.cfg.phase!;
    if (this.phased) {
      this.vx = 0;
      this.phaseLeft -= t;
      if (this.phaseLeft <= 0) {
        this.reappear();
        ev.push({ type: 'reappear', enemy: this });
      }
      return true;
    }
    this.phaseTimer += t;
    if (this.phaseTimer < ph.every) return false;
    const target = this.blinkTarget(ctx);
    if (target === null) {
      this.phaseTimer = ph.every * 0.5; // nowhere to go: try again a little later
      return false;
    }
    this.phased = true;
    this.blinkTo = target;
    this.phaseLeft = ph.duration;
    this.vx = 0;
    ev.push({ type: 'fade', enemy: this });
    return true;
  }

  private blinkTarget(ctx: AIContext): number | null {
    const hop = this.cfg.phase!.hop;
    const px = ctx.player.x;
    const far: 1 | -1 = this.x >= px ? -1 : 1;
    for (const side of [far, -far as 1 | -1]) {
      for (const d of [hop, hop + 0.8, hop - 0.6]) {
        const x = px + side * d;
        if (this.safe(x, ctx) && Math.abs(x - px) > this.cfg.attack.reach + 0.5) return x;
      }
    }
    return null;
  }

  private reappear(): void {
    if (this.blinkTo !== null) this.x = this.blinkTo;
    this.phased = false;
    this.blinkTo = null;
    this.phaseTimer = 0;
    this.phaseLeft = 0;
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
    if (!this.inBounds(x)) return false;
    if (this.hover > 0) return !ctx.ground.blocked(x, this.y + this.hover, this.cfg.height); // floats over gaps and water
    return ctx.ground.canStand(x, this.y) && !ctx.ground.blocked(x, this.y, this.cfg.height);
  }
}

export function overlaps(a: Box2, b: Box2): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}
