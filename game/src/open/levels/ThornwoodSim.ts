import { makeFoe } from '../foes';
import { groundAt } from '../land';
import { OpenSim, type OpenEvent, type OpenInput, type UseTarget } from '../OpenSim';
import { newOpenSave, type OpenSave } from '../save';
import { AERIN, CANOPY_SOLIDS, EDGE, GAP_SOLIDS, GROVE_DOOR, KEYSTONE, POD_BRIDGE, POD_CANOPY, POD_DOOR, ROOT_BRIDGE, ROOT_DOOR, YARD } from './thornwoodLand';

export type WoodFlag = 'gate' | 'aerin' | 'bridge' | 'door' | 'canopy' | 'yard' | 'edge';
const PODS = { bridge: POD_BRIDGE, door: POD_DOOR, canopy: POD_CANOPY } as const;
/** The first fight of the game: two, then three. */
const WAVES = [2, 3];
const THREAT = 3;

/** Level 3 as rules: the key-stone, Aerin and what she grows, the first fight, the way out. */
export class ThornwoodSim extends OpenSim {
  override readonly spear: boolean = false;
  constructor(save: OpenSave = { ...newOpenSave(), checkpoint: 'cp-start' }) { super(save); this.grow(); }

  has(f: WoodFlag): boolean { return (this.save.goals as string[]).includes(f); }
  /** Doors that are open and roots that have grown. */
  private grow(): void {
    GROVE_DOOR.gone = this.has('gate'); ROOT_DOOR.gone = this.has('door');
    for (const s of ROOT_BRIDGE) s.gone = !this.has('bridge');
    for (const s of CANOPY_SOLIDS) s.gone = !this.has('canopy');
  }
  override load(save: OpenSave): void { super.load(save); this.grow(); }
  override get skyOpen(): boolean { return false; }
  override get gateOpen(): boolean { return false; }
  protected override strays(): readonly (readonly [string, number, number])[] { return []; }

  override step(dt: number, inp: OpenInput): OpenEvent[] {
    for (const s of GAP_SOLIDS) s.gone = !this.sight.active;
    return super.step(dt, inp);
  }

  override target(): UseTarget | null {
    const at = (p: { x: number; z: number }, r: number) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r && Math.abs(this.pos.y) < 2;
    if (!this.has('gate') && at(KEYSTONE, 2.8)) return { kind: 'gate', label: 'Touch the key-stone' };
    if (!this.has('aerin') && at(AERIN, 3)) return { kind: 'aerin', label: 'Talk to Aerin' };
    for (const k of ['bridge', 'door', 'canopy'] as const) if (!this.has(k) && at(PODS[k], 2.6)) return { kind: k, label: 'Aerin: wake the seed' };
    return null;
  }

  private mark(f: WoodFlag, ev: OpenEvent[]): void { (this.save.goals as string[]).push(f); ev.push({ type: 'goal', id: f }); }

  protected override places(inp: OpenInput, ev: OpenEvent[]): void {
    const t = inp.use ? this.target()?.kind as WoodFlag | undefined : undefined;
    if (t === 'gate' && this.era === 'present') this.deny('Cracked and silent. In its own time it might still answer', ev);
    else if (t && t in PODS && !this.has('aerin')) this.deny('A sleeping seed. Only a keeper of the forest could wake it', ev);
    else if (t) { this.mark(t, ev); this.grow(); }
    this.findAndRest(ev);
    this.yard(ev);
    if (!this.save.done && this.has('yard') && this.has('aerin') && this.grounded && Math.hypot(this.pos.x - EDGE.x, this.pos.z - EDGE.z) < 2.6) {
      this.save.done = true;
      this.mark('edge', ev);
      ev.push({ type: 'done' });
    }
  }

  private yard(ev: OpenEvent[]): void {
    if (this.has('yard') || this.era === 'past' || Math.abs(this.pos.y) > 3) return;
    const left = this.foes.filter((f) => f.group === 'ring' && f.enemy.alive).length;
    if (this.wave < 0 ? Math.hypot(this.pos.x - YARD.x, this.pos.z - YARD.z) > YARD.r - 2 : left > 0) return;
    this.wave++;
    const n = WAVES[this.wave];
    if (!n) { this.mark('yard', ev); return; }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.6 + this.wave, x = YARD.x + Math.cos(a) * 9, z = YARD.z + Math.sin(a) * 9;
      this.foes.push(makeFoe('shadowling', x, z, groundAt('aetheria', x, z), 'ring', THREAT));
    }
    ev.push({ type: 'wave', n: this.wave + 1 });
  }
}
