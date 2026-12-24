import { SequencePuzzle } from '../../puzzles/SequencePuzzle';
import { OpenSim, type OpenEvent, type OpenInput, type UseTarget } from '../OpenSim';
import { newOpenSave, type OpenSave } from '../save';
import { CLIFF, ECHO_SOLIDS, MURAL, SHRINE, SHRINE_DOOR, STONES, type Glyph } from './forestGateLand';

export type GateFlag = 'mural' | 'door' | 'shrine';

/** Level 2 as rules: Echo Sight from the mural, three glyph stones in the order it shows, the shrine. */
export class ForestGateSim extends OpenSim {
  override readonly armed: boolean = false;
  /** Lit stones stay lit through a Time Shift; a wrong one puts them all out. */
  readonly stones = new SequencePuzzle('shrine-seal', ['star', 'sun', 'moon']);
  constructor(save: OpenSave = { ...newOpenSave(), checkpoint: 'cp-start' }) { super(save); this.restore(); }

  has(f: GateFlag): boolean { return (this.save.goals as string[]).includes(f); }
  private restore(): void { this.sight.unlocked = this.has('mural'); this.stones.restore(this.has('door')); SHRINE_DOOR.gone = this.has('door'); }
  override load(save: OpenSave): void { super.load(save); if (this.stones) this.restore(); }
  override get skyOpen(): boolean { return false; }
  override get gateOpen(): boolean { return false; }
  protected override strays(): readonly (readonly [string, number, number])[] { return []; }
  override locked(power: 'timeShift' | 'fold' | 'sight'): string | null { return power === 'sight' && !this.has('mural') ? 'The Core has not learned to see yet' : null; }

  override step(dt: number, inp: OpenInput): OpenEvent[] {
    for (const s of ECHO_SOLIDS) s.gone = !this.sight.active;
    return super.step(dt, inp);
  }

  override target(): UseTarget | null {
    const at = (p: { x: number; z: number }, r: number) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r && Math.abs(this.pos.y - CLIFF.top) < 1.5;
    if (!this.has('mural') && at(MURAL, 3.2)) return { kind: 'mural', label: 'Touch the mural' };
    if (this.has('mural') && !this.stones.solved) for (const g of Object.keys(STONES) as Glyph[]) if (at(STONES[g], 2.8) && !this.stones.isLit(g)) return { kind: g, label: `Touch the ${g} stone` };
    return null;
  }

  private mark(f: GateFlag, ev: OpenEvent[]): void { (this.save.goals as string[]).push(f); ev.push({ type: 'goal', id: f }); }

  protected override places(inp: OpenInput, ev: OpenEvent[]): void {
    const t = inp.use ? this.target() : null;
    if (t?.kind === 'mural') { this.mark('mural', ev); this.sight.unlocked = true; }
    else if (t) this.touch(t.kind as Glyph, ev);
    this.findAndRest(ev);
    if (!this.save.done && this.has('door') && this.grounded && Math.hypot(this.pos.x - SHRINE.x, this.pos.z - SHRINE.z) < 2.8 && this.pos.y > CLIFF.top - 1) {
      this.save.done = true;
      this.mark('shrine', ev);
      ev.push({ type: 'done' });
    }
  }

  private touch(g: Glyph, ev: OpenEvent[]): void {
    if (g === 'moon' && this.era === 'present') return this.deny('Cracked and lifeless. In its own time it might still answer', ev);
    const r = this.stones.activate(g);
    if (r === 'wrong') this.deny('The stones go dark. Echo Sight may show the order', ev);
    else if (r === 'progress') ev.push({ type: 'lit', id: g });
    else if (r === 'solved') { SHRINE_DOOR.gone = true; this.mark('door', ev); }
  }
}
