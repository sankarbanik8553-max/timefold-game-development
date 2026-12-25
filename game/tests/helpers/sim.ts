import * as THREE from 'three';
import { loadRapier, PhysicsWorld } from '../../src/physics/PhysicsWorld';
import { LevelRuntime } from '../../src/levels/LevelRuntime';
import { Player } from '../../src/player/Player';
import { InputManager, type InputSource } from '../../src/input/InputState';
import { makeMaterials } from '../../src/environments/materials';
import { TimeState } from '../../src/time/TimeState';
import { Rhythm } from '../../src/time/Rhythm';
import { EchoSight } from '../../src/time/EchoSight';
import type { MechEvent } from '../../src/levels/Mechanisms';
import { FIXED_DT } from '../../src/config/physics';
import type { Action } from '../../src/config/controls';
import { PATH_STONE, pieceWidth, placed, type RoadDef } from '../../src/levels/road';
import type { LevelDef } from '../../src/levels/LevelData';
import { ABILITIES, TEMPORAL_FIELD } from '../../src/config/abilities';

/** Scriptable input source for headless simulation. */
export class ScriptInput implements InputSource {
  x = 0;
  y = 0;
  down = new Set<Action>();
  axisX() { return this.x; }
  axisY() { return this.y; }
  isDown(a: Action) { return this.down.has(a); }
}

/**
 * Headless game simulation: the real Player, LevelRuntime, TimeState and Rapier
 * physics, without rendering. Lets tests verify level traversal deterministically.
 */
export class Sim {
  input = new InputManager();
  script = new ScriptInput();
  time = new TimeState();
  echo = new EchoSight();
  /** Kael's temporal field (same timed-ability state machine). */
  field = (() => {
    const f = new EchoSight(TEMPORAL_FIELD.duration, ABILITIES.temporalControl.cooldown);
    f.unlocked = true;
    f.label = 'Temporal field';
    return f;
  })();
  physics!: PhysicsWorld;
  level!: LevelRuntime;
  player!: Player;
  rhythm: Rhythm | null = null;
  /** Steps in which the avalanche had him. */
  caught = 0;

  static async create(def: LevelDef): Promise<Sim> {
    const s = new Sim();
    const R = await loadRapier();
    s.physics = new PhysicsWorld(R);
    const scene = new THREE.Scene();
    s.level = new LevelRuntime(def, scene, s.physics, makeMaterials());
    s.level.setEra('present', true);
    if (def.rhythm) s.rhythm = new Rhythm(def.rhythm);
    s.player = new Player(s.physics, scene, def.spawn);
    s.physics.step();
    s.input.add(s.script);
    return s;
  }

  get pos() { return this.player.position; }

  step(n = 1): void {
    for (let i = 0; i < n; i++) {
      this.input.poll();
      const q = this.pos;
      const carry = this.level.mech.stepPlatforms(FIXED_DT, q.x, q.y, this.player.move.vy);
      this.player.fixedUpdate(FIXED_DT, this.input, carry);
      this.physics.step();
      this.time.update(FIXED_DT);
      if (this.rhythm) {
        const q = this.pos, { flip } = this.rhythm.update(FIXED_DT, q.x);
        if (flip && flip !== this.time.era) { this.time.cooldownLeft = 0; if (!this.shift().ok) this.rhythm.wait(); }
      }
      this.echo.update(FIXED_DT);
      this.field.update(FIXED_DT);
      const p = this.pos;
      this.level.mech.setEcho(this.echo.strength, this.echo.active, p.x, p.y, p.z);
      this.level.mech.setTemporalField({ active: this.field.active, x: p.x, y: p.y, radius: TEMPORAL_FIELD.radius });
      this.level.mech.update(FIXED_DT, 0);
      // only the way back is asked for here: a level tells of a hidden place once, and that belongs to the test
      if (this.level.avalanche?.step(FIXED_DT, p.x, this.time.era) === 'caught') this.caught++;
      const to = this.level.warpAt(p.x, p.y, this.time.era, p.z)?.to;
      if (to) this.player.teleport(to.x, to.y);
    }
  }

  /** Step to a path. */
  lane(n: 0 | 1 | 2): boolean {
    for (let i = 0; i < 4 && this.player.lane !== n; i++) {
      this.script.y = Math.sign(this.player.lane - n);
      this.step(3);
      this.script.y = 0;
      this.step(26);
    }
    return this.player.lane === n;
  }

  /** Use the nearest interactable as the active character, as pressing E would. */
  interact(): MechEvent[] {
    const p = this.pos;
    const i = this.level.mech.nearest(p.x, p.y);
    if (!i) return [];
    const ev = this.level.mech.interact(i.id, this.time.era, this.player.character);
    if (ev.some((e) => e.type === 'awaken')) this.echo.unlocked = true;
    return ev;
  }

  /**
   * One full-height jump in `dir`, steering like a player: horizontal input is
   * released once Aaron is past `stopAtX` (air control brakes him over the target).
   */
  jumpRun(dir: number, until: () => boolean, stopAtX = Infinity, maxSeconds = 2): boolean {
    this.script.x = dir;
    this.script.down.add('jump');
    const steps = Math.round(maxSeconds / FIXED_DT);
    let ok = false;
    for (let i = 0; i < steps; i++) {
      this.step();
      if (this.player.move.vy < 0) this.script.down.delete('jump');
      if ((this.pos.x - stopAtX) * dir >= 0) this.script.x = 0;
      if (i > 5 && until()) { ok = true; break; }
    }
    this.script.x = 0;
    this.script.down.delete('jump');
    this.step(20);
    return ok;
  }

  /** Walk to x (with optional auto-jump) and settle. */
  goTo(x: number, autoJump = false, maxSeconds = 10, settleSteps = 60): boolean {
    const dir = Math.sign(x - this.pos.x);
    const ok = this.run(dir, (p) => (dir > 0 ? p.x >= x : p.x <= x), maxSeconds, autoJump);
    this.script.x = 0;
    this.step(settleSteps);
    return ok;
  }

  /** Hold a direction (and optionally auto-jump) until cond or max seconds. */
  run(dir: number, until: (p: THREE.Vector3) => boolean, maxSeconds = 10, autoJump = false): boolean {
    this.script.x = dir;
    const steps = Math.round(maxSeconds / FIXED_DT);
    for (let i = 0; i < steps; i++) {
      if (autoJump) {
        // press jump while grounded, hold it for a full jump
        if (this.player.move.grounded && !this.script.down.has('jump')) this.script.down.add('jump');
        else if (!this.player.move.grounded && this.player.move.vy < 0) this.script.down.delete('jump');
      }
      this.step();
      if (until(this.pos)) {
        this.script.x = 0;
        this.script.down.delete('jump');
        return true;
      }
    }
    this.script.x = 0;
    this.script.down.delete('jump');
    return false;
  }

  /**
   * Cross a level's road (levels/road.ts) piece by piece with real physics, like a player who knows
   * it: jumps, rides, climbs and shifts age. `fight` is called inside each enemy court.
   */
  travelRoad(r: RoadDef, fight?: (id: string, exit: number) => boolean, from = this.pos.x): string {
    const edge = 0.25;
    const over = (from: number, land: number) => this.run(1, (p) => p.x >= from - edge, 6) && this.jumpRun(1, () => this.player.move.grounded && this.pos.x > from + 0.5, land);
    if (from < r.at - 1) this.run(1, (p) => p.x >= r.at - 1, 8); // walk up to it
    for (const { piece: p, x } of placed(r)) {
      const end = x + pieceWidth(p);
      let ok = true;
      if (p.kind === 'gap') ok = over(x + 3.4, x + 7.2);
      else if (p.kind === 'stones') ok = over(x + 1.8, x + 4.6) && over(x + 5.6, x + 8.4) && over(x + 9.4, x + 12.2) && over(x + 13.2, x + 15.9);
      else if (p.kind === 'thin') ok = this.run(1, (q) => q.x >= end - 1, 6); // never stop on it
      else if (p.kind === 'steps') ok = this.run(1, (q) => q.x >= end - 1, 12, true);
      else if (p.kind === 'paths') {
        // stop on every stone that reaches over two paths and step across
        const goes = [1, 0, 0, 1, 2, 2, 1] as const;
        goes.forEach((to, i) => { if (ok) { this.run(1, (q) => q.x >= x + 2 + PATH_STONE * (i + 0.42), 6); this.step(8); ok = this.lane(to); } });
      } else if (p.kind === 'walls') {
        ([2, 0, 2] as const).forEach((to, i) => { ok &&= this.run(1, (q) => q.x >= x + 1.8 + i * 4.5, 6); this.step(8); ok &&= this.lane(to); });
        ok &&= this.run(1, (q) => q.x >= x + 15, 4) && this.lane(1);
      } else if (p.kind === 'mover') {
        const slab = () => this.level.mech.platforms.moverPosition(`road-mover-${placed(r).findIndex((o) => o.x === x)}`)!;
        this.goTo(x + 0.7);
        for (let i = 0; i < 900 && !(slab().x < x + 3.4); i++) this.step();
        ok = over(x + 1, slab().x);
        for (let i = 0; i < 900 && !(slab().x > x + 10.7); i++) this.step();
        ok &&= this.jumpRun(1, () => this.player.move.grounded && this.pos.x > x + 12.6, x + 13.5);
      } else if (p.kind === 'bridge') {
        this.goTo(x + 1.2);
        if (this.time.era !== p.in) { this.step(60 * 4); ok = this.shift().ok; }
      } else if (p.kind === 'fight') {
        if (this.time.era !== 'present') { this.goTo(x + 1.4); this.step(60 * 4); ok = this.shift().ok; }
        if (fight) ok &&= fight(p.id, end);
      }
      if (!ok || !this.run(1, (q) => q.x >= end, 8) || this.pos.y < r.top) return `stopped at ${p.kind} (${x.toFixed(1)}), x ${this.pos.x.toFixed(1)} y ${this.pos.y.toFixed(1)}`;
    }
    return 'crossed';
  }

  settle(): void {
    this.script.x = 0;
    this.step(60);
  }

  shift() {
    const p = this.pos;
    const r = this.time.shift((t) => this.level.checkShiftSafety(t, p.x, p.y, p.z));
    if (r.ok) this.level.setEra(this.time.era);
    return r;
  }
}
