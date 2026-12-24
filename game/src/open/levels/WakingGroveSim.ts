import { OpenSim, type OpenEvent, type OpenInput, type UseTarget } from '../OpenSim';
import { newOpenSave, type OpenSave } from '../save';
import { ALTAR, CLIFF, FOLD_STONE, OVERLOOK } from './wakingGroveLand';

export type GroveFlag = 'core' | 'stone' | 'overlook';

/** Level 1 as rules: the Core at the altar, Time Shift, the Fold learned on the cliff, the overlook. */
export class WakingGroveSim extends OpenSim {
  override readonly armed: boolean = false;
  constructor(save: OpenSave = { ...newOpenSave(), checkpoint: 'cp-start' }) { super(save); this.sight.unlocked = false; }

  has(f: GroveFlag): boolean { return (this.save.goals as string[]).includes(f); }
  override get skyOpen(): boolean { return false; }
  override get gateOpen(): boolean { return false; }
  protected override strays(): readonly (readonly [string, number, number])[] { return []; }

  override locked(power: 'timeShift' | 'fold' | 'sight'): string | null {
    if (!this.save) return null;
    if (power === 'timeShift') return this.has('core') ? null : 'Nothing answers yet. Follow the light';
    if (power === 'fold') return this.has('stone') ? null : 'The Core cannot do that yet';
    return this.sight.unlocked ? null : 'Aaron has not learned Echo Sight yet';
  }

  override target(): UseTarget | null {
    const at = (p: { x: number; z: number }, y: number, r: number) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < r && Math.abs(this.pos.y - y) < 1.5;
    if (!this.has('core') && at(ALTAR, 0.3, 3.8)) return { kind: 'core', label: 'Take the light' };
    if (!this.has('stone') && at(FOLD_STONE, CLIFF.top, 2.6)) return { kind: 'stone', label: 'Touch the stone' };
    return null;
  }

  private mark(f: GroveFlag, ev: OpenEvent[]): void { (this.save.goals as string[]).push(f); ev.push({ type: 'goal', id: f }); }

  protected override places(inp: OpenInput, ev: OpenEvent[]): void {
    const t = inp.use ? this.target() : null;
    if (t) this.mark(t.kind as GroveFlag, ev);
    this.findAndRest(ev);
    if (!this.save.done && this.has('core') && this.grounded && Math.hypot(this.pos.x - OVERLOOK.x, this.pos.z - OVERLOOK.z) < 2.6 && this.pos.y > CLIFF.top - 1) {
      this.save.done = true;
      this.mark('overlook', ev);
      ev.push({ type: 'done' });
    }
  }
}
