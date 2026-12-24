import { AttackSystem } from '../combat/AttackSystem';
import { Bolts, type Bolt } from '../combat/Bolts';
import { PlayerVitality, playerBox } from '../combat/DamageSystem';
import { WEAPONS } from '../combat/WeaponManager';
import { Enemy, type Box2, type EnemyEvent } from '../enemies/EnemyAI';
import { getEnemy } from '../enemies/EnemyRegistry';
import { attackersFor, scaledEnemy } from '../enemies/threat';
import { EchoSight } from '../time/EchoSight';
import { TimeState } from '../time/TimeState';
import { CHECKPOINTS, FOES, FOLDS, FRAGMENTS, GOAL, HINTS, PARTS, PICKUPS, PORTALS, SEED, SOLIDS, STONES, type Dim, type FoeDef } from './course';
import { FoldWorld, segmentAt } from './FoldWorld';
import { HALF, LANES, SAME_PATH, createBody, fits, laneOf, stepBody, type Body, type MoveEvent, type Power, type SkyInput } from './moves';
import { newSave, type ProtoSave } from './save';

/** Enemy strength. Kept at an early level: this room tests paths and moves, and has no guard or skills. */
const THREAT = 4;
/** An enemy notices the player's change of path this late, so stepping aside is worth it. */
const FOE_LANE_WAIT = 0.9;
const FOE_LANE_SPEED = 5;
export const PORTAL_TIME = 0.5;

export interface Foe { index: number; def: FoeDef; enemy: Enemy; z: number; lane: number; wait: number; state: 'live' | 'beaten' | 'folded' }
export interface LaneBolt { bolt: Bolt; z: number }
export interface SimInput extends SkyInput { attack: boolean; interact: boolean; timeShift: boolean; sight: boolean }

export type SimEvent =
  | { type: 'move'; move: MoveEvent }
  | { type: 'enemy'; event: EnemyEvent }
  | { type: 'swing' } | { type: 'hit'; foe: Foe } | { type: 'beaten'; foe: Foe } | { type: 'blocked' }
  | { type: 'hurt' } | { type: 'respawn' }
  | { type: 'era' } | { type: 'fragment'; id: string } | { type: 'broke'; id: string } | { type: 'sightOn' } | { type: 'sightOff' }
  | { type: 'deny'; text: string }
  | { type: 'fold'; id: string; closed: boolean; byItself: boolean } | { type: 'foldedAway'; count: number }
  | { type: 'portal'; id: string } | { type: 'crossed'; dim: Dim }
  | { type: 'seed' } | { type: 'pickup'; id: string }
  | { type: 'checkpoint'; id: string } | { type: 'power'; power: Power }
  | { type: 'hint'; text: string; touch?: string } | { type: 'done' };

export type Target =
  | { kind: 'stone'; fold: string; label: string } | { kind: 'cracked'; label: string }
  | { kind: 'portal'; id: string; label: string } | { kind: 'seed'; label: string };

/**
 * TEST ROOM ONLY. The whole room as rules: the player, both worlds, the enemies on their paths,
 * portals, checkpoints and the save. The view only shows what is in here.
 */
export class ProtoSim {
  readonly world = new FoldWorld();
  body: Body = createBody(0, HALF.y);
  readonly time = new TimeState();
  readonly sight = new EchoSight();
  readonly vitality = new PlayerVitality(5);
  readonly attack = new AttackSystem();
  readonly bolts = new Bolts();
  boltZ = new Map<number, number>();
  foes: Foe[] = [];
  save: ProtoSave = newSave();
  powers = new Set<Power>();
  part = 0;
  falls = 0;
  /** Seconds left before the crossing happens (0: none under way). */
  crossing = 0;
  private portal = '';
  private hinted = new Set<string>();
  private shifts: number[] = [];

  constructor(save: ProtoSave = newSave()) {
    this.sight.unlocked = true;
    this.load(save);
  }

  // ---------------------------------------------------------------- places
  /** A waystone or one side of a portal, on the flat land. */
  place(id: string): { x: number; y: number; dim: Dim; part: number } {
    const [p, dim] = id.split(':');
    const portal = PORTALS.find((o) => o.id === p);
    if (portal && dim) return { x: portal.x, y: 0, dim: dim as Dim, part: PORTALS.indexOf(portal) ? 4 : 3 };
    return CHECKPOINTS.find((c) => c.id === id) ?? CHECKPOINTS[0];
  }

  load(save: ProtoSave): void {
    this.save = structuredClone(save);
    const at = this.place(save.checkpoint);
    this.world.flags = new Set(save.flags);
    for (const f of FOLDS) this.world.setFold(f.id, save.folds.includes(f.id));
    this.hinted.clear();
    this.time.reset();
    this.sight.reset();
    this.powers = new Set(CHECKPOINTS.filter((c) => c.grants && c.x <= at.x + 0.01).map((c) => c.grants!));
    this.foes = FOES.map((def, index) => this.makeFoe(def, index));
    this.falls = 0;
    this.enter(save.checkpoint);
    this.vitality.reset();
  }

  /** For the tester: go straight to a part, with the land as it must be to get there. */
  goToPart(part: number): void {
    const cp = CHECKPOINTS.find((c) => c.part === part)!;
    const folds = FOLDS.filter((f) => !f.hold && f.b <= cp.x).map((f) => f.id);
    this.load({ ...this.save, checkpoint: cp.id, folds, beaten: [] });
  }

  private enter(id: string): void {
    const at = this.place(id);
    this.world.dim = at.dim;
    this.world.era = 'present';
    this.world.sight = false;
    for (const f of FRAGMENTS) this.world.whole.set(f.id, 0);
    this.world.refresh();
    this.part = at.part;
    this.body = createBody(this.world.toWorld(at.x), at.y + HALF.y);
    this.body.move.grounded = true;
    this.shifts = this.allShifts();
    this.crossing = 0;
    this.attack.reset();
    this.clearBolts();
  }

  private makeFoe(def: FoeDef, index: number): Foe {
    const enemy = new Enemy(scaledEnemy(getEnemy(def.enemy)!, THREAT));
    const f: Foe = { index, def, enemy, z: LANES[def.lane], lane: def.lane, wait: 0, state: this.save.beaten.includes(index) ? 'beaten' : 'live' };
    if (def.strip && this.world.folds.get(def.strip)!.p > 0) f.state = 'folded';
    this.homeFoe(f);
    return f;
  }

  private homeFoe(f: Foe): void {
    const d = this.world.shift(this.world.segOf({ x0: f.def.min, x1: f.def.max, strip: f.def.strip }));
    f.enemy.spawn(f.def.x + d, 0 + (f.def.x > 330 ? 4.2 : 0), { minX: f.def.min + d, maxX: f.def.max + d }, -1, String(f.index));
    f.lane = f.def.lane; f.z = LANES[f.lane]; f.wait = 0;
  }

  private allShifts(): number[] { return Array.from({ length: FOLDS.length + 1 }, (_, k) => this.world.shift(k)); }
  private clearBolts(): void { this.bolts.clear(); this.boltZ.clear(); }

  respawn(): void {
    this.falls++;
    this.enter(this.save.checkpoint);
    this.time.reset();
    this.sight.reset();
    this.vitality.reset();
    for (const f of this.foes) if (f.state === 'live') this.homeFoe(f);
  }

  get dim(): Dim { return this.world.dim; }
  get foesHere(): Foe[] { return this.foes.filter((f) => f.def.dim === this.dim && f.state === 'live'); }
  get fighting(): boolean { return this.foesHere.some((f) => f.enemy.alive && ['chase', 'prepareAttack', 'attack', 'recover'].includes(f.enemy.state)); }

  /** Enemies on the paths beside the player are not in the way; only those on the same one. */
  private inTheWay(x: number, z: number, from: number, y: number): boolean {
    return this.foesHere.some((f) => {
      const e = f.enemy;
      if (!e.alive || e.dormant || e.phased || Math.abs(f.z - z) > SAME_PATH) return false;
      const h = e.hurtbox();
      if (y - HALF.y > h.y1 - 0.12 || y + HALF.y < h.y0) return false;
      const gap = e.cfg.halfWidth * 0.8 + HALF.x;
      return Math.abs(e.x - x) < gap && Math.abs(e.x - x) < Math.abs(e.x - from);
    });
  }

  // ---------------------------------------------------------------- what can be used here
  target(): Target | null {
    const { x, y } = this.body, w = this.world;
    const near = (lx: number, dim: Dim, r = 1.7) => dim === this.dim && Math.abs(x - w.toWorld(lx)) < r;
    if (this.powers.has('fold')) for (const s of STONES) {
      if (!near(s.x, s.dim) || Math.abs(y - HALF.y - this.groundOf(s.x)) > 1.2) continue;
      if (s.cracked) return { kind: 'cracked', label: 'Cracked fold stone' };
      return { kind: 'stone', fold: s.fold, label: w.folds.get(s.fold)!.target ? 'Unfold the land' : 'Fold the land' };
    }
    if (y > 3) return null;
    for (const p of PORTALS) if (Math.abs(x - w.toWorld(p.x)) < 1.9) return { kind: 'portal', id: p.id, label: this.dim === 'aetheria' ? 'Enter the Underfold' : 'Return to Aetheria' };
    if (near(SEED.x, SEED.dim) && !w.flags.has(SEED.flag)) return { kind: 'seed', label: 'Plant the light seed' };
    return null;
  }
  private groundOf(x: number): number { return (x > 284 && x < 292) ? 4.2 : 0; }

  private use(ev: SimEvent[]): void {
    const t = this.target();
    if (!t) return;
    if (t.kind === 'cracked') ev.push({ type: 'deny', text: 'Cracked. In the Underfold this stone never broke.' });
    else if (t.kind === 'seed') { this.world.flags.add(SEED.flag); this.save.flags.push(SEED.flag); ev.push({ type: 'seed' }); }
    else if (t.kind === 'portal') { this.crossing = PORTAL_TIME; this.portal = t.id; this.body.move.vx = 0; ev.push({ type: 'portal', id: t.id }); }
    else {
      const closed = this.world.toggleFold(t.fold) === 1;
      ev.push({ type: 'fold', id: t.fold, closed, byItself: false });
      if (closed) {
        const gone = this.foes.filter((f) => f.def.strip === t.fold && f.state === 'live');
        for (const f of gone) f.state = 'folded';
        if (gone.length) ev.push({ type: 'foldedAway', count: gone.length });
      }
      this.save.folds = FOLDS.filter((f) => !f.hold && this.world.folds.get(f.id)!.target).map((f) => f.id);
    }
  }

  private shiftTime(ev: SimEvent[]): void {
    if (this.dim === 'underfold') {
      // no stable past: the whole world cannot turn, but a broken piece can remember being whole
      const id = this.world.fragmentNear(this.body.x);
      if (!id) { ev.push({ type: 'deny', text: 'Nothing here has a past. Only broken pieces answer.' }); return; }
      if (this.time.cooldownLeft > 0) return;
      this.time.cooldownLeft = this.time.cooldown;
      this.world.whole.set(id, FRAGMENTS.find((f) => f.id === id)!.seconds);
      ev.push({ type: 'fragment', id });
      return;
    }
    const r = this.time.shift((era) => {
      const b = this.body;
      const inside = SOLIDS.some((s) => {
        if (s.era !== era || s.dim !== this.dim) return false;
        const d = this.world.shift(this.world.segOf(s));
        return b.x + HALF.x > s.x0 + d && b.x - HALF.x < s.x1 + d && b.y + HALF.y > s.y0 && b.y - HALF.y < s.y1 - 0.02 && b.z + HALF.z > s.z0 && b.z - HALF.z < s.z1;
      });
      return inside ? { ok: false, reason: 'Something solid would appear where you stand. Step aside first.' } : { ok: true };
    });
    if (!r.ok) { ev.push({ type: 'deny', text: r.reason ?? '' }); return; }
    this.world.era = this.time.era;
    ev.push({ type: 'era' });
  }

  private cross(ev: SimEvent[]): void {
    const dim: Dim = this.dim === 'aetheria' ? 'underfold' : 'aetheria';
    const id = `${this.portal}:${dim}`;
    this.enter(id);
    this.time.reset();
    this.sight.reset();
    this.save.checkpoint = id;
    for (const f of this.foesHere) this.homeFoe(f);
    ev.push({ type: 'crossed', dim });
  }

  // ---------------------------------------------------------------- one fixed step
  step(dt: number, inp: SimInput): SimEvent[] {
    const ev: SimEvent[] = [];
    if (this.crossing > 0) {
      this.crossing -= dt;
      if (this.crossing <= 0) this.cross(ev);
      return ev;
    }
    if (inp.timeShift) this.shiftTime(ev);
    if (inp.sight) {
      const was = this.sight.active;
      const r = this.sight.toggle();
      if (!r.ok) ev.push({ type: 'deny', text: r.reason ?? '' });
      else ev.push({ type: was ? 'sightOff' : 'sightOn' });
    }
    this.time.update(dt);
    const saw = this.sight.active;
    this.sight.update(dt);
    if (saw && !this.sight.active) ev.push({ type: 'sightOff' });
    this.world.sight = this.sight.active;
    if (inp.interact) this.use(ev);

    this.stepLand(dt, ev);
    if (this.crossing > 0) return ev;

    const b = this.body;
    const x0 = b.x;
    for (const move of stepBody(b, inp, dt, this.world, (p) => this.powers.has(p))) ev.push({ type: 'move', move });
    // an enemy on the same path blocks the way, unless Aaron dashes through
    if (b.mode !== 'dash' && b.x !== x0 && this.inTheWay(b.x, b.z, x0, b.y)) { b.x = x0; b.move.vx = 0; }
    // never left inside something that came back (a wall Echo Sight had opened)
    if (!fits(this.world, b.x, b.y, b.z)) this.pushOut();

    this.fight(dt, inp, ev);
    if (b.y < -12 || !this.vitality.alive) { this.respawn(); ev.push({ type: 'respawn' }); return ev; }
    this.look(ev);
    return ev;
  }

  private stepLand(dt: number, ev: SimEvent[]): void {
    const { opened, broke } = this.world.step(dt);
    for (const id of opened) ev.push({ type: 'fold', id, closed: false, byItself: true });
    for (const id of broke) ev.push({ type: 'broke', id });
    const now = this.allShifts();
    const d = now.map((v, i) => v - (this.shifts[i] ?? 0));
    if (d.some((v) => v !== 0)) {
      const on = SOLIDS.find((s) => s.id === this.body.support);
      if (on) this.body.x += d[this.world.segOf(on)]; // whoever stands on the land travels with it
      for (const f of this.foes) {
        const k = this.world.segOf({ x0: f.def.min, x1: f.def.max, strip: f.def.strip });
        f.enemy.x += d[k]; f.enemy.bounds.minX += d[k]; f.enemy.bounds.maxX += d[k]; f.enemy.anchor += d[k];
      }
    }
    this.shifts = now;
  }

  private pushOut(): void {
    const b = this.body;
    for (let r = 0.1; r < 2.4; r += 0.1) for (const [dx, dy] of [[-r, 0], [r, 0], [0, r]]) {
      if (fits(this.world, b.x + dx, b.y + dy, b.z)) { b.x += dx; b.y += dy; b.move.vx = 0; return; }
    }
  }

  private fight(dt: number, inp: SimInput, ev: SimEvent[]): void {
    const b = this.body;
    this.vitality.tick(dt);
    if (inp.attack && b.mode !== 'hang' && b.mode !== 'climb' && this.attack.start(WEAPONS.aaron.basic, b.facing)) ev.push({ type: 'swing' });
    this.attack.update(dt);
    const over = (p: Box2, q: Box2) => p.x0 < q.x1 && p.x1 > q.x0 && p.y0 < q.y1 && p.y1 > q.y0;
    const swing = this.attack.hitbox(b.x, b.y);
    const me = playerBox(b.x, b.y);
    const safe = b.mode === 'dash';
    const list = this.foesHere;
    const attacking = list.filter((f) => f.enemy.state === 'prepareAttack' || f.enemy.state === 'attack').length;
    const boxes = this.world.boxes;
    for (const f of list) {
      const e = f.enemy;
      const c = e.cfg;
      e.health.tick(dt);
      const busy = e.state === 'prepareAttack' || e.state === 'attack' || e.state === 'stagger';
      // it changes path after the player, late enough to be tricked
      if (e.alive && !e.dormant && !busy && (e.state === 'chase' || e.state === 'recover') && c.behavior !== 'guard') {
        const want = laneOf(b.z);
        f.wait = want === f.lane ? 0 : f.wait + dt;
        if (f.wait > FOE_LANE_WAIT) {
          const to = f.lane + Math.sign(want - f.lane);
          f.wait = 0;
          if (!boxes.some((o) => e.x + c.halfWidth > o.x0 && e.x - c.halfWidth < o.x1 && o.y1 > e.y + 0.1 && o.y0 < e.y + 1 && LANES[to] + 0.3 > o.z0 && LANES[to] - 0.3 < o.z1)) f.lane = to;
        }
      }
      const dz = LANES[f.lane] - f.z;
      f.z += Math.sign(dz) * Math.min(Math.abs(dz), FOE_LANE_SPEED * dt);
      const near = (o: { z0: number; z1: number }) => f.z + 0.2 > o.z0 && f.z - 0.2 < o.z1;
      const events = e.update(dt, {
        player: { x: b.x, y: b.y, alive: this.vitality.alive },
        ground: {
          canStand: (x, y) => boxes.some((o) => near(o) && x > o.x0 && x < o.x1 && Math.abs(o.y1 - y) < 0.1),
          blocked: (x, y, h) => boxes.some((o) => near(o) && x > o.x0 && x < o.x1 && o.y1 > y + 0.1 && o.y0 < y + h),
        },
        mayAttack: () => attacking < attackersFor(THREAT) && Math.abs(f.z - b.z) < SAME_PATH,
        timeScale: 1,
        dormant: c.presence !== 'both' && this.dim === 'aetheria' && c.presence !== this.world.era,
        echoSight: this.sight.active,
        era: this.world.era,
      });
      for (const event of events) {
        ev.push({ type: 'enemy', event });
        if (event.type === 'attack' && c.attack.bolt) { const bolt = this.bolts.fire(e); if (bolt) this.boltZ.set(bolt.id, f.z); }
      }
      if (e.finished) { f.state = 'beaten'; this.save.beaten.push(f.index); continue; }
      const samePath = Math.abs(f.z - b.z) < SAME_PATH;
      if (swing && samePath && !this.attack.hitThisSwing.has(e.uid) && e.vulnerable) {
        for (const d of [...e.decoys]) if (over(swing, e.decoyBox(d))) e.popDecoy(d);
        if (over(swing, e.hurtbox())) {
          this.attack.hitThisSwing.add(e.uid);
          if (e.shielded) ev.push({ type: 'blocked' });
          else if (e.hit(this.attack.damage, b.x) > 0) {
            ev.push(e.alive ? { type: 'hit', foe: f } : { type: 'beaten', foe: f });
            if (e.alive) e.delayAttack(1);
          }
        }
      }
      const reach = e.attackBox();
      if (reach && !e.landed && samePath && over(reach, me)) {
        e.landed = true;
        if (!safe && this.vitality.hurt(c.attack.damage) > 0) ev.push({ type: 'hurt' });
      }
    }
    this.bolts.update(dt, () => 1);
    for (const bolt of [...this.bolts.live]) {
      const z = this.boltZ.get(bolt.id) ?? 0;
      const wall = boxes.some((o) => bolt.x > o.x0 && bolt.x < o.x1 && bolt.y > o.y0 && bolt.y < o.y1 && z > o.z0 && z < o.z1);
      const touch = Math.abs(z - b.z) < SAME_PATH && bolt.x + bolt.radius > me.x0 && bolt.x - bolt.radius < me.x1 && bolt.y + bolt.radius > me.y0 && bolt.y - bolt.radius < me.y1;
      if (touch && !safe && this.vitality.hurt(bolt.damage) > 0) ev.push({ type: 'hurt' });
      if (wall || touch) { this.bolts.remove(bolt); this.boltZ.delete(bolt.id); }
    }
  }

  /** Hints, waystones, pickups and the end. */
  private look(ev: SimEvent[]): void {
    const b = this.body, w = this.world;
    for (const h of HINTS) {
      if (h.dim !== this.dim || this.hinted.has(h.id)) continue;
      const d = w.shift(segmentAt((h.x0 + h.x1) / 2));
      if (b.x > h.x0 + d && b.x < h.x1 + d && b.move.grounded) { this.hinted.add(h.id); ev.push({ type: 'hint', text: h.text, touch: h.touch }); }
    }
    for (const c of CHECKPOINTS) {
      if (c.dim !== this.dim || Math.abs(b.x - w.toWorld(c.x)) > 1 || Math.abs(b.y - HALF.y - c.y) > 1.5 || !b.move.grounded) continue;
      if (c.grants && !this.powers.has(c.grants)) { this.powers.add(c.grants); ev.push({ type: 'power', power: c.grants }); }
      if (this.save.checkpoint === c.id) continue;
      this.save.checkpoint = c.id;
      this.part = c.part;
      this.vitality.heal();
      ev.push({ type: 'checkpoint', id: c.id });
    }
    for (const p of PICKUPS) {
      if (p.dim !== this.dim || this.save.got.includes(p.id) || Math.abs(LANES[p.lane] - b.z) > SAME_PATH) continue;
      if (Math.abs(b.x - w.toWorld(p.x)) < 0.8 && Math.abs(b.y - p.y) < 1.2) { this.save.got.push(p.id); ev.push({ type: 'pickup', id: p.id }); }
    }
    if (this.dim === GOAL.dim && Math.abs(b.x - w.toWorld(GOAL.x)) < 1.2 && b.move.grounded && !this.save.done) { this.save.done = true; ev.push({ type: 'done' }); }
  }

  get partName(): string { return PARTS[this.part]; }
}
