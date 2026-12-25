import type { EnemyConfig } from './EnemyConfig';
import type { Era } from '../time/TimeState';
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
  /** Age the player is in (crystal shells exist in one age only). Default: present. */
  era?: Era;
}

/** A disabled machine lies this high above the ground, and falls / climbs at this speed. */
const GROUNDED_HOVER = 0.05;
const HOVER_SPEED = 5;

export type EnemyEvent =
  | { type: 'detected'; enemy: Enemy }
  | { type: 'telegraph'; enemy: Enemy }
  | { type: 'attack'; enemy: Enemy }
  | { type: 'lostTarget'; enemy: Enemy }
  | { type: 'fade'; enemy: Enemy }
  | { type: 'reappear'; enemy: Enemy }
  | { type: 'shieldUp'; enemy: Enemy }
  | { type: 'shieldDown'; enemy: Enemy }
  | { type: 'split'; enemy: Enemy }
  | { type: 'rebooted'; enemy: Enemy };

/** A false echo of a mimic: looks like it, moves like it, can't hurt. */
export interface Decoy { x: number; facing: 1 | -1 }

let nextUid = 1;
/** Tests only: every fight starts from the same numbers, whichever fights came before it. */
export const startUidsAt = (n: number): void => { nextUid = n; };

/**
 * One enemy's simulation: position on the gameplay plane, the state machine and its
 * decisions. Pure logic (no Three.js, no Rapier), so it is unit-tested headless and
 * its view only mirrors it. Enemies walk along the ground line of their arena and
 * never leave it, so they can't fall into gaps or wander into puzzle areas.
 */
export class Enemy {
  uid = nextUid++;
  x = 0;
  /** Across the road: they come at the hero from where he is (EnemyManager.across). */
  z = 0;
  /** Where across the road a shot goes. */
  aimZ = 0;
  /** The path it goes to, and how long it has wanted another. */
  laneZ = 0;
  laneFor = 0;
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
  /** shielder: seconds the crystal shell still stands (0: none). */
  shield = 0;
  /** gunner: where the bolt will go; follows the player until it locks. */
  aim: { x: number; y: number } | null = null;
  /** machine: seconds it stays switched off (counted from the switch). */
  disabledFor = 0;
  /** Seconds held in place by vines (Aerin's Vine Snare), counted from the snare. */
  snaredFor = 0;
  /** tracker: the bell it is listening to, and for how long. */
  lure: { x: number; left: number } | null = null;
  /** mimic: its false echoes, and where they will appear while it is gone. */
  decoys: Decoy[] = [];
  decoySpots: number[] = [];
  private decoyLeft = 0;
  private splits = 0;
  /** Seconds it still moves slowly, and how slowly (a weapon or guard effect). */
  private slowLeft = 0;
  private slowScale = 1;
  private shieldCd = 0;
  /** Ready to raise a shell: at first, and again after being hurt. */
  private provoked = true;
  private altitude = 0;
  private phaseTimer = 0;
  /** Seconds left in which plain strikes hurt but no longer throw it off balance. */
  private poiseLeft = 0;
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

  /** Height of the body's base above the ground line right now (a switched-off machine drops). */
  get hover(): number {
    return this.altitude;
  }

  /** The crystal shell is up: strikes are turned aside. */
  get shielded(): boolean {
    return this.alive && this.shield > 0;
  }

  get disabled(): boolean {
    return this.alive && this.disabledFor > 0;
  }

  /** Can a strike land right now? */
  get vulnerable(): boolean {
    return this.alive && !this.dormant && (!this.phased || this.revealed);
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
    this.anchor = x;
    const leash = this.cfg.behavior === 'guard' ? this.cfg.leash ?? 1.5 : Infinity;
    this.bounds = { minX: Math.max(bounds.minX, x - leash), maxX: Math.min(bounds.maxX, x + leash) };
    this.encounter = encounter;
    this.phased = false;
    this.blinkTo = null;
    this.revealed = false;
    this.phaseTimer = 0;
    this.poiseLeft = 0;
    this.phaseLeft = 0;
    this.shield = 0;
    this.shieldCd = 0;
    this.provoked = true;
    this.aim = null;
    this.disabledFor = 0;
    this.snaredFor = 0;
    this.lure = null;
    this.dropDecoys();
    this.phaseTimer = this.cfg.echoes ? this.cfg.echoes.every - 0.6 : 0; // a mimic opens with its trick
    this.slowLeft = 0;
    this.altitude = this.cfg.hover ?? 0;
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
    if (this.state !== 'attack' || this.dormant || this.phased || this.cfg.attack.shape === 'bolt') return null; // a bolt hits by itself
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
    if (!this.vulnerable || this.shielded) return 0;
    const dealt = this.health.damage(damage);
    if (dealt <= 0) return 0;
    this.provoked = true;
    this.dropDecoys(); // the real one was found: the trick is over
    const away = this.x >= fromX ? 1 : -1;
    if (this.health.defeated) {
      this.fsm.go('defeated');
      this.vx = 0;
      this.phased = false;
      this.blinkTo = null;
      this.disabledFor = 0;
      this.snaredFor = 0;
      this.lure = null;
      this.aim = null;
    } else if (this.cfg.steadyWindup && (this.state === 'prepareAttack' || this.state === 'attack')) {
      // rooted: the hit counts, but the bristle carries on
    } else if (this.poiseLeft > 0 && !this.phased) {
      // braced: it was thrown back a moment ago and does not give way again so soon
    } else {
      this.knock(away, this.cfg.knockback); // struck while faded (Echo Sight): knocked back into time
    }
    return dealt;
  }

  /** Throw it off balance: whatever it was doing stops. No effect while it is already held or switched off. */
  knock(away: 1 | -1, speed: number): void {
    if (!this.alive || this.disabledFor > 0 || this.snaredFor > 0) return;
    if (this.phased) this.reappear();
    if (!this.cfg.echoes) this.phaseTimer = 0;
    this.aim = null;
    this.fsm.go('stagger');
    this.vx = away * speed;
    this.facing = away === 1 ? -1 : 1; // turns to face the attacker
  }

  /** Hold it in place. A hovering enemy is pulled down to the ground. */
  snare(seconds: number): boolean {
    if (!this.vulnerable || this.disabledFor > 0 || this.snaredFor > 0) return false;
    this.knock(this.facing === 1 ? -1 : 1, 0);
    this.snaredFor = seconds;
    return true;
  }

  /** A bell rings at `x`: it runs there and listens for `seconds`. False if it does not hear it. */
  distract(x: number, seconds: number): boolean {
    if (!this.cfg.keenEars || !this.alive || this.dormant || this.snaredFor > 0) return false;
    if (this.state === 'prepareAttack' || this.state === 'attack') this.fsm.go('stagger');
    this.vx = 0;
    this.lure = { x, left: seconds };
    return true;
  }

  get distracted(): boolean {
    return this.alive && this.lure !== null;
  }

  /** Body box of a false echo. */
  decoyBox(d: Decoy): Box2 {
    const c = this.cfg;
    return { x0: d.x - c.halfWidth, x1: d.x + c.halfWidth, y0: this.y, y1: this.y + c.height };
  }

  popDecoy(d: Decoy): void {
    this.decoys = this.decoys.filter((o) => o !== d);
  }

  private dropDecoys(): void {
    this.decoys = [];
    this.decoySpots = [];
    this.decoyLeft = 0;
  }

  /** Slow it for a while. */
  slow(scale: number, seconds: number): void {
    this.slowScale = scale;
    this.slowLeft = Math.max(this.slowLeft, seconds);
  }

  get slowed(): boolean {
    return this.alive && this.slowLeft > 0;
  }

  /** Its next attack comes at least `seconds` from now. */
  delayAttack(seconds: number): void {
    this.attackCd = Math.max(this.attackCd, seconds);
  }

  /** A heavy blow takes the crystal shell off. */
  breakShield(): boolean {
    if (!this.shielded) return false;
    this.dropShield([]);
    return true;
  }

  /** Switch a machine off for `seconds`. False if it is not one, or is already off or gone. */
  disable(seconds: number): boolean {
    if (!this.cfg.machine || !this.alive || this.dormant || this.disabledFor > 0) return false;
    this.fsm.go('stagger');
    this.snaredFor = 0;
    this.disabledFor = seconds;
    this.aim = null;
    this.vx = 0;
    return true;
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
    this.slowLeft = Math.max(0, this.slowLeft - dt);
    this.poiseLeft = Math.max(0, this.poiseLeft - dt);
    const t = dt * Math.min(ctx.timeScale, this.slowLeft > 0 ? this.slowScale : 1);
    const c = this.cfg;
    this.fsm.tick(t);
    this.health.tick(t);
    this.attackCd = Math.max(0, this.attackCd - t);
    if (c.hover !== undefined) {
      const want = this.disabledFor > 0 || this.snaredFor > 0 ? GROUNDED_HOVER : c.hover;
      this.altitude += Math.sign(want - this.altitude) * Math.min(Math.abs(want - this.altitude), HOVER_SPEED * t);
    }
    if (c.shield) this.shieldStep(t, ctx, ev);
    // its trick gets ready while it fights, not only while it walks
    if (c.echoes && !this.phased && !this.decoys.length && this.state !== 'idle' && this.state !== 'patrol') this.phaseTimer += t;
    if (this.decoys.length) this.moveDecoys(t, ctx);
    if (this.lure && (this.lure.left -= t) <= 0) this.lure = null;

    const p = ctx.player;
    const dx = p.x - this.x;
    const adx = Math.abs(dx);
    const dy = p.y - (this.y + this.hover + c.height * 0.5);
    const toward: 1 | -1 = dx >= 0 ? 1 : -1;
    const sees = p.alive && adx <= c.detectRange && Math.abs(dy) <= c.detectHeight && this.inBounds(p.x, 1.5);
    const el = this.fsm.elapsed;

    const listening = this.lure !== null && this.state !== 'stagger' && this.state !== 'recover' && this.state !== 'attack';
    if (listening) {
      const d = this.lure!.x - this.x;
      this.facing = d >= 0 ? 1 : -1;
      this.vx = Math.abs(d) > 0.5 ? this.facing * c.chaseSpeed : 0;
    } else switch (this.state) {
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
        if (c.echoes && this.splitStep(t, ctx, ev)) break;
        const inReach = adx <= c.attackRange && Math.abs(dy) <= (c.attack.shape === 'bolt' ? c.detectHeight : 1.4);
        if (inReach && this.attackCd <= 0 && p.alive && ctx.mayAttack(this)) {
          this.vx = 0;
          this.landed = false;
          this.fsm.go('prepareAttack');
          this.aim = c.attack.bolt ? { x: p.x, y: p.y } : null;
          ev.push({ type: 'telegraph', enemy: this });
          break;
        }
        // keep a little distance while waiting for the token / cooldown
        if (c.keepAway !== undefined) {
          this.vx = adx < c.keepAway - 0.5 ? -toward * c.chaseSpeed : adx > c.keepAway + 1.5 ? toward * c.chaseSpeed : 0;
        } else this.vx = adx > c.attackRange * 0.75 ? toward * c.chaseSpeed : 0;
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
        this.vx = c.attack.bolt ? 0 : -this.facing * 0.35; // small coil back — part of the readable telegraph
        // a tracker turns with the player until its leap is set
        if (c.turnLock !== undefined && el < c.attack.telegraph - c.turnLock) this.facing = toward;
        // a gunner follows the player at first, then its aim locks: moving from then on dodges the bolt
        if (c.attack.bolt && el < c.attack.telegraph - c.attack.bolt.lock) {
          this.aim = { x: p.x, y: p.y };
          this.facing = toward;
        }
        if (el >= c.attack.telegraph) {
          this.fsm.go('attack');
          ev.push({ type: 'attack', enemy: this });
        }
        break;
      case 'attack':
        this.vx = this.facing * c.attack.lungeSpeed;
        if (el >= c.attack.active) {
          this.attackCd = c.attack.cooldown;
          this.aim = null;
          if (this.shield > 0) this.dropShield(ev); // its own pounce shatters the shell
          this.fsm.go('recover');
        }
        break;
      case 'recover':
        this.vx = 0;
        if (el >= c.attack.recover) this.fsm.go(sees ? 'chase' : 'patrol');
        break;
      case 'stagger':
        this.vx *= Math.max(0, 1 - 9 * t);
        if (this.disabledFor > 0) {
          this.vx = 0;
          if (el < this.disabledFor) break;
          this.disabledFor = 0;
          this.attackCd = Math.max(this.attackCd, 1); // it has to climb again before it can fire
          ev.push({ type: 'rebooted', enemy: this });
        }
        if (this.snaredFor > 0) {
          this.vx = 0;
          if (el < this.snaredFor) break;
          this.snaredFor = 0;
          this.delayAttack(0.6);
        }
        if (el >= c.staggerTime) this.poiseLeft = c.poise ?? 0;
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
   * Shielder: the shell grows when the player first comes close, and again after it was
   * hurt and has rested. It falls by itself in time, and at once in the age without crystal.
   */
  private shieldStep(t: number, ctx: AIContext, ev: EnemyEvent[]): void {
    const s = this.cfg.shield!;
    const exists = s.presence === 'both' || s.presence === (ctx.era ?? 'present');
    this.shieldCd = Math.max(0, this.shieldCd - t);
    if (this.shield > 0) {
      this.shield -= t;
      if (this.shield <= 0 || !exists) this.dropShield(ev);
      return;
    }
    if (!exists || !this.provoked || this.shieldCd > 0 || this.state !== 'chase' || Math.abs(ctx.player.x - this.x) > s.range) return;
    this.provoked = false;
    this.shield = s.duration;
    ev.push({ type: 'shieldUp', enemy: this });
  }

  private dropShield(ev: EnemyEvent[]): void {
    this.shield = 0;
    this.shieldCd = this.cfg.shield!.cooldown;
    ev.push({ type: 'shieldDown', enemy: this });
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

  /**
   * Mimic: gone for a moment, then back in one of several places around the player with a
   * false echo in each of the others. Returns true while it is gone.
   */
  private splitStep(t: number, ctx: AIContext, ev: EnemyEvent[]): boolean {
    const ec = this.cfg.echoes!;
    if (this.phased) {
      this.vx = 0;
      this.phaseLeft -= t;
      if (this.phaseLeft <= 0) {
        const spots = this.decoySpots;
        this.reappear();
        this.decoys = spots.map((x) => ({ x, facing: x < ctx.player.x ? 1 : -1 }));
        this.decoyLeft = ec.last;
        this.facing = this.x < ctx.player.x ? 1 : -1;
        this.delayAttack(0.7); // time to look for the shadow
        ev.push({ type: 'reappear', enemy: this });
      }
      return true;
    }
    if (this.decoys.length) return false;
    if (this.phaseTimer < ec.every) return false;
    const spots = ec.spots.map((d) => ctx.player.x + d).filter((x) => this.safe(x, ctx)).slice(0, 3);
    if (spots.length < 2) {
      this.phaseTimer = ec.every * 0.5;
      return false;
    }
    const pick = ((this.uid * 2654435761 + ++this.splits * 40503) >>> 7) % spots.length;
    this.phased = true;
    this.blinkTo = spots[pick];
    this.decoySpots = spots.filter((_, i) => i !== pick);
    this.phaseLeft = ec.fade;
    this.vx = 0;
    ev.push({ type: 'split', enemy: this });
    return true;
  }

  /** The echoes walk at the player like the real one, and burst like bubbles when their time is up. */
  private moveDecoys(t: number, ctx: AIContext): void {
    this.decoyLeft -= t;
    if (this.decoyLeft <= 0) return this.dropDecoys();
    const still = this.state === 'prepareAttack' || this.state === 'attack' || this.state === 'recover';
    for (const d of this.decoys) {
      const dx = ctx.player.x - d.x;
      d.facing = dx >= 0 ? 1 : -1;
      const nx = d.x + d.facing * this.cfg.chaseSpeed * t;
      if (!still && Math.abs(dx) > this.cfg.attackRange * 0.75 && this.safe(nx, ctx)) d.x = nx;
    }
  }

  private reappear(): void {
    this.decoySpots = [];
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
    if (this.cfg.hover) return !ctx.ground.blocked(x, this.y + this.cfg.hover, this.cfg.height); // floats over gaps and water
    return ctx.ground.canStand(x, this.y) && !ctx.ground.blocked(x, this.y, this.cfg.height);
  }
}

export function overlaps(a: Box2, b: Box2): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}
