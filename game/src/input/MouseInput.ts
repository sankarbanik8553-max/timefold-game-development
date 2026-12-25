import type { Action } from '../config/controls';
import type { InputSource } from './InputState';

/** A mouse looks around once the picture is clicked; then its buttons strike and guard. Escape gives it back. */
export class MouseInput implements InputSource {
  private look = { x: 0, y: 0 };
  private down = new Set<Action>();
  private fresh = new Set<Action>();
  private taps = new Set<Action>();
  /** Is the mouse wanted for the game right now? */
  active: () => boolean = () => false;
  /** The player took the mouse back with Escape. */
  onFreed: (() => void) | null = null;

  constructor(private canvas: HTMLElement) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.active() || matchMedia('(pointer: coarse)').matches) return;
      if (!this.locked) {
        try { void (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined); } catch { /* not allowed here: keys still work */ }
        return;
      }
      const a: Action = e.button === 2 ? 'guard' : 'attack';
      this.down.add(a);
      this.fresh.add(a);
    });
    window.addEventListener('mouseup', (e) => this.down.delete(e.button === 2 ? 'guard' : 'attack'));
    window.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.active()) return;
      this.look.x += e.movementX * 0.0026;
      this.look.y += e.movementY * 0.0026;
    });
    document.addEventListener('pointerlockchange', () => { if (!this.locked && this.active()) this.onFreed?.(); });
  }

  private get locked(): boolean { return document.pointerLockElement === this.canvas; }
  /** Give the mouse back for a menu. */
  free(): void { if (this.locked) document.exitPointerLock(); }
  takeLook(): { x: number; y: number } { const l = this.look; this.look = { x: 0, y: 0 }; return l; }
  axisX(): number { return 0; }
  axisY(): number { return 0; }
  update(): void { [this.taps, this.fresh] = [this.fresh, this.taps]; this.fresh.clear(); }
  isDown(a: Action): boolean { return this.down.has(a) || this.taps.has(a); }
}
