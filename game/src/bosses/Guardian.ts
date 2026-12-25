import type { Box2 } from '../enemies/EnemyAI';
import { overlaps } from '../enemies/EnemyAI';
import { MIN_TELEGRAPH } from '../enemies/EnemyConfig';
import { laneOf, type Lane } from '../config/road';
import type { LevelDef } from '../levels/LevelData';
import type { Era } from '../time/TimeState';
import { GUARDIAN_TIMES as T, MERCY_AFTER, PLATE_PATIENCE, POST_REACH, WARD_PATIENCE, type GuardianAttack, type GuardianDef, type GuardianPhase } from './GuardianConfig';

/**
 * asleep → discover (the spear flares) → reveal (it wakes, harmless) →
 * approach → windup → strike → open → approach … (a sealed hatch: `rest` instead of `open`); a finished phase goes through
 * `shift`; the last one through `falling` to `fallen` (the spear is free).
 */
export type GuardianState = 'asleep' | 'discover' | 'reveal' | 'approach' | 'windup' | 'strike' | 'open' | 'rest' | 'shift' | 'falling' | 'fallen';
export type SpearState = 'sealed' | 'free' | 'claimed';

/** `lane`: a wall of sound on that path only, too high to leap. Without it: a low wave over all three. */
export interface Wave { x: number; dir: 1 | -1; era: Era; hit: boolean; lane?: Lane }
/** Height of a wall of sound: no jump clears it. */
export const SOUND_WALL = 4;

export type GuardianEvent =
  | { type: 'spearFound' | 'guardianWakes' | 'guardianSlam' | 'guardianWave' | 'guardianOpens' | 'guardianVents' | 'guardianRecall' | 'echoesFade' | 'guardianOverload' | 'plateBursts' | 'wardCracks' | 'guardianSleeps' | 'spearFree' }
  | { type: 'guardianWindup'; attack: GuardianAttack }
  | { type: 'guardianPhase'; index: number; phase: GuardianPhase }
  | { type: 'guardianHit'; x: number; y: number }
  | { type: 'guardianBlocked'; reason: 'closed' | 'plated' | 'ward'; x: number; y: number }
  | { type: 'falseEcho'; x: number; y: number }
  | { type: 'guardianFalls'; x: number };

export interface GuardianContext {
  player: { x: number; y: number; z?: number; alive: boolean; era: Era };
  /** 1 normally, slower inside Kael's field. */
  timeScale: number;
  /** Inside Kael's active field: the ward is thin enough to strike through. */
  inField: boolean;
}

/** Reach at which it stops walking and attacks. */
const CLOSE = 1.9;
/** It never walks longer than this: a fleeing player still gets the pattern (and an opening). */
const MAX_WALK = 3.2;
/** How many of its slams it remembers. */
const MEMORY = 3;
/** Which of the three places is the real one, attack after attack. Never the same twice running. */
const REAL_AT = [1, 2, 0, 2, 1, 0];

/** One guardian fight and its Time Spear. Pure logic; GuardianView and Game mirror it. */
export class Guardian {
  state: GuardianState = 'asleep';
  spear: SpearState = 'sealed';
  x: number;
  facing: 1 | -1 = -1;
  phaseIndex = 0;
  hp: number;
  /** Seconds in the current state. */
  t = 0;
  waves: Wave[] = [];
  wardEra: Era = 'present';
  wardCracked = false;
  /** Falls of the player against this guardian (see MERCY_AFTER). */
  falls = 0;
  attack: GuardianAttack = 'slam';
  /** 'chorus': the path that stays quiet. Always one step from where the player stands. */
  quiet: Lane = 1;
  private sung = 0;
  private attackIndex = 0;
  private wardSoaked = 0;
  private struckThisOpening = false;
  private slamLanded = false;
  private plateSoaked = 0;
  /** Which grates blow at the coming 'vents' attack: 0 the even ones, 1 the odd ones. */
  ventSet: 0 | 1 = 1;

  /** Where its last slams fell: the places a 'recall' strikes. */
  marks: number[] = [];
  /** The false figures (x of each). They do what the real one does, but nothing they do is real. */
  decoys: number[] = [];
  private echoTurn = 0;
  private struck = 0;
  private echoSoaked = 0;
  private echoesGone = false;

  constructor(readonly def: GuardianDef) {
    this.x = def.home;
    this.hp = def.phases[0].health;
  }

  get phase(): GuardianPhase { return this.def.phases[this.phaseIndex]; }
  get merciful(): boolean { return this.falls >= MERCY_AFTER; }
  get maxHp(): number { return this.healthOf(this.phase); }
  /** In the fight (HUD shown). */
  get fighting(): boolean { return !['asleep', 'discover', 'falling', 'fallen'].includes(this.state); }
  get y(): number { return this.def.arena.groundY; }
  /** 0..1 wind-up of the coming attack. */
  get telegraph(): number { return this.state === 'windup' ? Math.min(1, this.t / this.phase.telegraph) : 0; }
  /** The attack that comes next (Echo Sight shows its reach before the wind-up). */
  get nextAttack(): GuardianAttack { return this.phase.attacks[this.attackIndex % this.phase.attacks.length]; }

  /** Its hatch is sealed and can be forced: a plated phase, on its feet, not already open. */
  get sealed(): boolean {
    return Boolean(this.phase.plated) && ['approach', 'windup', 'strike', 'rest'].includes(this.state);
  }
  inPostReach(x: number): boolean { return Math.abs(this.x - x) <= POST_REACH; }
  /** The grates that will blow, or are blowing. */
  get litVents(): number[] { return this.def.vents?.xs.filter((_, i) => i % 2 === this.ventSet) ?? []; }

  /** Too much current: the hatch springs open and whatever it was doing stops. */
  overload(): GuardianEvent[] {
    if (!this.sealed) return [];
    this.openHatch();
    return [{ type: 'guardianOverload' }, { type: 'guardianOpens' }];
  }

  private openHatch(): void {
    this.go('open');
    this.struckThisOpening = false;
    this.struck = 0;
    this.plateSoaked = 0;
  }

  private healthOf(p: GuardianPhase): number { return Math.max(1, p.health - (this.merciful ? 1 : 0)); }

  /** Asleep again with everything restored. The spear stays free once it is free. */
  reset(freed = false): void {
    this.x = this.def.home;
    this.facing = -1;
    this.phaseIndex = 0;
    this.hp = this.healthOf(this.def.phases[0]);
    this.waves = [];
    this.attackIndex = 0;
    this.wardSoaked = 0;
    this.wardCracked = false;
    this.plateSoaked = 0;
    this.ventSet = 1;
    this.marks = [];
    this.decoys = [];
    this.echoTurn = 0;
    this.state = freed ? 'fallen' : 'asleep';
    this.spear = freed ? 'free' : 'sealed';
    this.t = 0;
  }

  /** The player was pulled back to the waystone. A fallen guardian stays fallen. */
  respawn(): void {
    if (this.fighting) this.falls++;
    if (this.spear === 'claimed') return;
    this.reset(this.state === 'falling' || this.state === 'fallen');
  }

  /** Is the ward up for someone standing in `era`? */
  warded(era: Era, inField: boolean): boolean {
    return this.phase.ward && this.fighting && !this.wardCracked && !inField && era === this.wardEra;
  }

  hurtbox(x = this.x): Box2 {
    return { x0: x - this.def.halfWidth, x1: x + this.def.halfWidth, y0: this.y, y1: this.y + this.def.height };
  }

  /** A swing anywhere: on the real one it counts, a false figure it touches comes apart. */
  strikeBox(box: Box2, damage: number, era: Era, inField: boolean): GuardianEvent[] {
    if (overlaps(box, this.hurtbox())) return this.hit(damage, era, inField);
    const x = this.decoys.find((d) => overlaps(box, this.hurtbox(d)));
    if (x === undefined) return [];
    this.decoys = this.decoys.filter((d) => d !== x);
    return [{ type: 'falseEcho', x, y: this.y + 1.4 }];
  }

  /** The figures of an `echoes` phase take their places; the real one is among them. */
  private takePlaces(): void {
    const spots = this.def.echoSpots;
    if (!this.phase.echoes || !spots || this.echoesGone) { this.decoys = []; return; }
    const real = REAL_AT[this.echoTurn++ % REAL_AT.length];
    this.x = spots[real];
    this.decoys = spots.filter((_, i) => i !== real);
  }

  /** The player's swing reached it. */
  hit(damage: number, era: Era, inField: boolean): GuardianEvent[] {
    if (!this.fighting || this.state === 'reveal' || this.state === 'shift') return [];
    const at = { x: this.x, y: this.y + 1.4 };
    if (this.state !== 'open') return [{ type: 'guardianBlocked', reason: this.phase.plated ? 'plated' : 'closed', ...at }];
    if (this.warded(era, inField)) return [{ type: 'guardianBlocked', reason: 'ward', ...at }];
    this.hp = Math.max(0, this.hp - damage);
    this.struckThisOpening = true;
    const ev: GuardianEvent[] = [{ type: 'guardianHit', ...at }];
    if (this.hp > 0) {
      if (++this.struck >= (this.phase.flinch ?? Infinity)) this.close(ev);
      return ev;
    }
    this.waves = [];
    this.decoys = [];
    if (this.phaseIndex < this.def.phases.length - 1) this.go('shift');
    else {
      this.go('falling');
      ev.push({ type: 'guardianFalls', x: this.x });
    }
    return ev;
  }

  /** Take the spear. Only once, only when it is free and in reach. */
  claim(px: number, py: number): boolean {
    if (!this.canClaim(px, py)) return false;
    this.spear = 'claimed';
    return true;
  }

  canClaim(px: number, py: number): boolean {
    const s = this.def.spear;
    return this.spear === 'free' && Math.abs(px - s.x) <= 1.7 && Math.abs(py - s.y) <= 2.2;
  }

  /** Damage dealt to a player occupying `body` this step (0 = none). */
  strikeAt(body: Box2, era: Era, z = 0): { damage: number; fromX: number } | null {
    const { slam, wave, vents, recall } = this.def;
    if (this.state === 'strike' && this.attack === 'vents' && vents && !this.slamLanded) {
      const x = this.litVents.find((v) => overlaps({ x0: v - vents.halfWidth, x1: v + vents.halfWidth, y0: this.y, y1: this.y + vents.height }, body));
      if (x !== undefined) {
        this.slamLanded = true;
        return { damage: vents.damage, fromX: x };
      }
    }
    if (this.state === 'strike' && this.attack === 'recall' && recall && !this.slamLanded) {
      const x = this.marks.find((m) => overlaps({ x0: m - recall.halfWidth, x1: m + recall.halfWidth, y0: this.y, y1: this.y + recall.height }, body));
      if (x !== undefined) {
        this.slamLanded = true;
        return { damage: recall.damage, fromX: x };
      }
    }
    if (this.state === 'strike' && (this.attack === 'slam' || this.attack === 'tidebreak') && !this.slamLanded) {
      const b = { x0: this.x - slam.reach, x1: this.x + slam.reach, y0: this.y, y1: this.y + slam.height };
      if (overlaps(b, body)) {
        this.slamLanded = true;
        return { damage: slam.damage, fromX: this.x };
      }
    }
    for (const w of this.waves) {
      if (w.hit || w.era !== era) continue; // a wave runs only in the age it was cast in
      if (w.lane !== undefined && w.lane !== laneOf(z)) continue;
      if (overlaps({ x0: w.x - wave.halfWidth, x1: w.x + wave.halfWidth, y0: this.y, y1: this.y + (w.lane === undefined ? wave.height : SOUND_WALL) }, body)) {
        w.hit = true;
        return { damage: wave.damage, fromX: w.x };
      }
    }
    return null;
  }

  update(dt: number, c: GuardianContext): GuardianEvent[] {
    const ev: GuardianEvent[] = [];
    const { arena, trigger } = this.def;
    const p = c.player;
    if (this.state === 'fallen') return ev;
    if (this.fighting && p.alive && p.x < arena.minX - this.def.leaveDistance) {
      this.reset();
      return [{ type: 'guardianSleeps' }];
    }
    const step = dt * c.timeScale;
    this.t += step;
    this.moveWaves(step);
    switch (this.state) {
      case 'asleep':
        if (p.alive && Math.abs(p.x - trigger.x) <= trigger.w / 2 && Math.abs(p.y - trigger.y) <= trigger.h / 2) {
          this.go('discover');
          ev.push({ type: 'spearFound' });
        }
        break;
      case 'discover':
        if (this.t >= T.discover) {
          this.go('reveal');
          ev.push({ type: 'guardianWakes' });
        }
        break;
      case 'reveal':
        if (this.t >= T.reveal) this.beginPhase(0, p.era, ev);
        break;
      case 'approach': this.walk(step, p, ev); break;
      case 'windup':
        if (this.t >= this.phase.telegraph) this.strike(p.era, ev);
        break;
      case 'strike':
        if (this.t < T.strike) break;
        if (this.phase.plated && ++this.plateSoaked < PLATE_PATIENCE) this.go('rest');
        else {
          if (this.phase.plated) ev.push({ type: 'plateBursts' });
          this.openHatch();
          ev.push({ type: 'guardianOpens' });
        }
        break;
      case 'rest':
        if (this.t >= T.rest) this.go('approach');
        break;
      case 'open':
        if (this.t >= this.phase.open + (this.merciful ? 0.8 : 0)) this.close(ev);
        break;
      case 'shift':
        if (this.t >= T.shift) this.beginPhase(this.phaseIndex + 1, p.era, ev);
        break;
      case 'falling':
        if (this.t >= T.fall) {
          this.go('fallen');
          this.spear = 'free';
          ev.push({ type: 'spearFree' });
        }
        break;
    }
    return ev;
  }

  private go(s: GuardianState): void {
    this.state = s;
    this.t = 0;
  }

  private beginPhase(i: number, era: Era, ev: GuardianEvent[]): void {
    this.phaseIndex = Math.min(i, this.def.phases.length - 1);
    this.hp = this.maxHp;
    this.attackIndex = 0;
    this.wardEra = era; // the ward rises in the age the player stands in
    this.wardSoaked = 0;
    this.wardCracked = false;
    this.plateSoaked = 0;
    this.marks = [];
    this.echoSoaked = 0;
    this.echoesGone = false;
    this.takePlaces();
    this.go('approach');
    ev.push({ type: 'guardianPhase', index: this.phaseIndex, phase: this.phase });
  }

  private walk(step: number, p: GuardianContext['player'], ev: GuardianEvent[]): void {
    const { arena } = this.def;
    const dx = p.x - this.x;
    if (Math.abs(dx) > 0.1) this.facing = dx < 0 ? -1 : 1;
    const wants = this.nextAttack === 'wave' || this.nextAttack === 'chorus' ? 6 : this.nextAttack === 'vents' || this.nextAttack === 'recall' || this.phase.echoes ? Infinity : CLOSE; // the floor does the work
    if (Math.abs(dx) > wants) {
      this.x += this.facing * Math.min(this.phase.speed * step, Math.abs(dx) - wants);
      this.x = Math.min(arena.maxX - this.def.halfWidth, Math.max(arena.minX + this.def.halfWidth, this.x));
    }
    const think = this.phase.echoes ? 1 : 0.45; // time to look at all three
    if ((this.t >= think && Math.abs(dx) <= wants + 0.05) || this.t >= MAX_WALK) {
      this.attack = this.nextAttack;
      this.attackIndex++;
      if (this.attack === 'vents') this.ventSet = this.ventSet ? 0 : 1;
      if (this.attack === 'chorus') {
        const his = laneOf(p.z ?? 0);
        this.quiet = his !== 1 ? 1 : this.sung++ % 2 ? 2 : 0;
      }
      this.go('windup');
      ev.push({ type: 'guardianWindup', attack: this.attack });
    }
  }

  private strike(era: Era, ev: GuardianEvent[]): void {
    this.go('strike');
    this.slamLanded = false;
    if (this.attack === 'vents') ev.push({ type: 'guardianVents' });
    if (this.attack === 'recall') ev.push({ type: 'guardianRecall' });
    if (this.attack === 'slam' || this.attack === 'tidebreak') {
      ev.push({ type: 'guardianSlam' });
      this.marks = [...this.marks, this.x].slice(-MEMORY);
    }
    if (this.attack === 'chorus') {
      for (const lane of ([0, 1, 2] as const).filter((l) => l !== this.quiet)) this.waves.push({ x: this.x + this.facing * this.def.halfWidth, dir: this.facing, era, hit: false, lane });
      ev.push({ type: 'guardianWave' });
    }
    if (this.attack === 'wave' || this.attack === 'tidebreak') {
      const dirs: (1 | -1)[] = this.attack === 'wave' ? [this.facing] : [-1, 1];
      for (const dir of dirs) this.waves.push({ x: this.x + dir * this.def.halfWidth, dir, era, hit: false });
      ev.push({ type: 'guardianWave' });
    }
  }

  private close(ev: GuardianEvent[]): void {
    if (this.phase.ward) {
      if (this.struckThisOpening) {
        this.wardEra = this.wardEra === 'present' ? 'past' : 'present'; // it learns: the ward follows
        this.wardCracked = false;
        this.wardSoaked = 0;
      } else if (!this.wardCracked && ++this.wardSoaked >= WARD_PATIENCE) {
        this.wardCracked = true;
        ev.push({ type: 'wardCracks' });
      }
    }
    if (this.phase.echoes && !this.echoesGone && !this.struckThisOpening && ++this.echoSoaked >= WARD_PATIENCE) {
      this.echoesGone = true;
      ev.push({ type: 'echoesFade' });
    }
    this.takePlaces();
    this.go('approach');
  }

  private moveWaves(step: number): void {
    if (!this.waves.length) return;
    const { minX, maxX } = this.def.arena;
    for (const w of this.waves) w.x += w.dir * this.def.wave.speed * step;
    this.waves = this.waves.filter((w) => w.x > minX - 1 && w.x < maxX + 1);
  }
}

/** Data checks (unit tests run them on every guardian). Empty = valid. */
export function validateGuardian(d: GuardianDef, level: LevelDef | undefined): string[] {
  const p: string[] = [];
  if (!level || level.number !== d.level) return [`${d.id}: level ${d.levelId} does not match number ${d.level}`];
  if (!level.triggers.some((t) => t.kind === 'goal' && Math.abs(t.x - d.spear.x) < 0.5)) p.push(`${d.id}: the spear must stand at the level's goal`);
  if (!level.objectives[d.objectives.fight] || !level.objectives[d.objectives.claim]) p.push(`${d.id}: missing objectives`);
  if (d.arena.minX < level.bounds.minX || d.arena.maxX > level.bounds.maxX) p.push(`${d.id}: arena outside the level`);
  for (const x of [d.home, d.spear.x, d.trigger.x]) if (x < d.arena.minX || x > d.arena.maxX) p.push(`${d.id}: x ${x} outside the arena`);
  for (const i of [...(level.interactables ?? []), ...(level.doors ?? [])]) if (i.x > d.arena.minX && i.x < d.arena.maxX) p.push(`${d.id}: '${i.id}' stands inside the arena`);
  if (!d.phases.length) p.push(`${d.id}: no phases`);
  for (const ph of d.phases) {
    if (ph.telegraph < MIN_TELEGRAPH) p.push(`${d.id}: ${ph.name} winds up too fast`);
    if (ph.health < 1 || ph.open < 1 || !ph.attacks.length) p.push(`${d.id}: ${ph.name} can't be beaten`);
  }
  if (d.phases.some((ph) => ph.attacks.includes('vents')) && (d.vents?.xs.length ?? 0) < 2) p.push(`${d.id}: steam without grates`);
  for (const ph of d.phases) {
    const i = ph.attacks.indexOf('recall');
    if (i >= 0 && (!d.recall || !['slam', 'tidebreak'].includes(ph.attacks[0]))) p.push(`${d.id}: ${ph.name} recalls slams that never fell`);
    if (ph.echoes && !d.echoSpots) p.push(`${d.id}: ${ph.name} has no places for its echoes`);
  }
  if (d.phases.some((ph) => ph.plated) && !d.posts?.length) p.push(`${d.id}: sealed, but no post to overload it`);
  for (const x of [...(d.vents?.xs ?? []), ...(d.posts ?? []).map((c) => c.x), ...(d.echoSpots ?? [])]) if (x < d.arena.minX || x > d.arena.maxX) p.push(`${d.id}: grate or post at ${x} outside the arena`);
  return p;
}
