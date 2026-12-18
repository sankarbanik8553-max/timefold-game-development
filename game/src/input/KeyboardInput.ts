import { KEYBOARD_BINDINGS, type Action } from '../config/controls';
import type { InputSource } from './InputState';

export class KeyboardInput implements InputSource {
  private down = new Set<string>();
  /**
   * Tap latch: a key pressed and released between two polls (fast taps on a
   * slow frame) would otherwise never be seen. Fresh presses are held for
   * exactly one poll so InputManager still registers the press edge.
   */
  private freshTaps = new Set<string>();
  private activeTaps = new Set<string>();
  private onDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) this.freshTaps.add(e.code);
    this.down.add(e.code);
  };
  private onUp = (e: KeyboardEvent) => this.down.delete(e.code);
  private onBlur = () => {
    this.down.clear();
    this.freshTaps.clear();
    this.activeTaps.clear();
  };

  constructor(private target: Window = window) {
    target.addEventListener('keydown', this.onDown);
    target.addEventListener('keyup', this.onUp);
    target.addEventListener('blur', this.onBlur);
  }
  axisX(): number {
    return 0; // keyboard axes are derived from left/right actions
  }
  axisY(): number {
    return 0;
  }
  update(): void {
    [this.activeTaps, this.freshTaps] = [this.freshTaps, this.activeTaps];
    this.freshTaps.clear();
  }
  isDown(action: Action): boolean {
    return KEYBOARD_BINDINGS[action].some((k) => this.down.has(k) || this.activeTaps.has(k));
  }
  dispose(): void {
    this.target.removeEventListener('keydown', this.onDown);
    this.target.removeEventListener('keyup', this.onUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
