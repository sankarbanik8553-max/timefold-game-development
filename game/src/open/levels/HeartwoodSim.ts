import { SequencePuzzle } from '../../puzzles/SequencePuzzle';
import { makeFoe } from '../foes';
import { groundAt } from '../land';
import { OpenSim, type OpenEvent, type OpenInput, type UseTarget } from '../OpenSim';
import { newOpenSave, type OpenSave } from '../save';
import { EDGE, HEART, HEART_DOOR, MOON_BRIDGE, POD_MOON, POD_STAR, POD_SUN, RIFT, ROOTS, STAR_DOOR, STAR_SOLIDS, SUN_SOLIDS, THORNS, type Root } from './heartwoodLand';

export type HeartFlag = 'pod-sun' | 'pod-moon' | 'pod-star' | 'roots' | 'heart' | 'thorns' | 'edge';
const PODS = { 'pod-sun': POD_SUN, 'pod-moon': POD_MOON, 'pod-star': POD_STAR } as const;
const THREAT = 4;

/** Level 4 as rules: three roots in the order Echo Sight shows, the heart, the Fracture Rift, thorns at the edge. */
export class HeartwoodSim extends OpenSim {
  override readonly spear: boolean = false;
  readonly roots = new SequencePuzzle('heart-seal', ['sun', 'moon', 'star']);
  constructor(save: OpenSave = { ...newOpenSave(), checkpoint: 'cp-start' }) { super(save); this.grow(); }

  has(f: HeartFlag): boolean { return (this.save.goals as string[]).includes(f); }
  private grow(): void {
    this.roots.restore(this.roots.solved || this.has('roots'));
    this.doors();
  }
  private doors(): void {
    HEART_DOOR.gone = this.has('roots'); STAR_DOOR.gone = this.has('pod-star');
    for (const s of SUN_SOLIDS) s.gone = !this.has('pod-sun');
    for (const s of MOON_BRIDGE) s.gone = !this.has('pod-moon');
  }
  override load(save: OpenSave): void { super.load(save); if (this.roots) { this.roots.restore(this.has('roots')); this.doors(); } }
  override get skyOpen(): boolean { return false; }
  override get gateOpen(): boolean { return false; }
  protected override strays(): readonly (readonly [string, number, number])[] { return []; }
  /** The Fracture tears whatever is folded over it. */
  override locked(power: 'timeShift' | 'fold' | 'sight'): string | null {
    return power === 'fold' && this.pos && this.pos.z < -6 && this.pos.z > RIFT.north - 3 ? 'The Fracture is too near. The land will not fold here' : null;
  }

  override step(dt: number, inp: OpenInput): OpenEvent[] {
    for (const s of STAR_SOLIDS) s.gone = !this.sight.active;
    return super.step(dt, inp);
  }

  override target(): UseTarget | null {
    const at = (p: { x: number; z: number }, r: number, y = 0) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r && Math.abs(this.pos.y - y) < 1.5;
    if (!this.roots.solved) for (const g of Object.keys(ROOTS) as Root[]) if (at(ROOTS[g], 2.7, ROOTS[g].y) && !this.roots.isLit(g)) return { kind: g, label: `Wake the ${g} root` };
    if (this.has('roots') && !this.has('heart') && at(HEART, 5)) return { kind: 'heart', label: 'Touch the Heartwood' };
    for (const k of Object.keys(PODS) as (keyof typeof PODS)[]) if (!this.has(k) && at(PODS[k], 2.6)) return { kind: k, label: 'Aerin: wake the seed' };
    return null;
  }

  private mark(f: HeartFlag, ev: OpenEvent[]): void { (this.save.goals as string[]).push(f); ev.push({ type: 'goal', id: f }); }

  protected override places(inp: OpenInput, ev: OpenEvent[]): void {
    const t = inp.use ? this.target()?.kind : undefined;
    if (t && t in ROOTS) this.wake(t as Root, ev);
    else if (t) { this.mark(t as HeartFlag, ev); this.doors(); }
    this.findAndRest(ev);
    this.thorns(ev);
    if (!this.save.done && this.has('thorns') && this.grounded && Math.hypot(this.pos.x - EDGE.x, this.pos.z - EDGE.z) < 2.6) {
      this.save.done = true;
      this.mark('edge', ev);
      ev.push({ type: 'done' });
    }
  }

  private wake(g: Root, ev: OpenEvent[]): void {
    if (g === 'moon' && this.era === 'present') return this.deny('Cracked and cold. In its own time it might still answer', ev);
    const r = this.roots.activate(g);
    if (r === 'wrong') this.deny('The roots go dark. Echo Sight may show the order', ev);
    else if (r === 'progress') ev.push({ type: 'lit', id: g });
    else if (r === 'solved') { this.mark('roots', ev); this.doors(); }
  }

  /** Two Thorn Crawlers hold the last stretch of the path. */
  private thorns(ev: OpenEvent[]): void {
    if (this.has('thorns') || this.pos.z > RIFT.north - 2) return;
    if (this.wave < 0) {
      this.wave = 0;
      for (const t of THORNS) this.foes.push(makeFoe('thornCrawler', t.x, t.z, groundAt('aetheria', t.x, t.z), 'stray', THREAT));
      ev.push({ type: 'wave', n: 1 });
    } else if (!this.foes.some((f) => f.enemy.alive)) this.mark('thorns', ev);
  }
}
