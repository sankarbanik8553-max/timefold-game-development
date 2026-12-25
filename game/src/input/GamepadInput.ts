import { GAMEPAD_BINDINGS, GAMEPAD_DEADZONE, type Action } from '../config/controls';
import type { InputSource } from './InputState';

export function applyDeadzone(v: number, dz = GAMEPAD_DEADZONE): number {
  if (Math.abs(v) < dz) return 0;
  return Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz));
}

export class GamepadInput implements InputSource {
  private pad: Gamepad | null = null;
  /** Asking for controllers is slow on phones: only do it once one has been plugged in. */
  private any = false;
  constructor() {
    if (typeof window !== 'undefined') window.addEventListener('gamepadconnected', () => { this.any = true; });
  }
  update(): void {
    this.pad = null;
    if (!this.any) return;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) { this.pad = p; break; }
  }
  axisX(): number {
    if (!this.pad) return 0;
    let x = applyDeadzone(this.pad.axes[0] ?? 0);
    if (this.pad.buttons[14]?.pressed) x -= 1;
    if (this.pad.buttons[15]?.pressed) x += 1;
    return x;
  }
  takeLook(): { x: number; y: number } {
    return this.pad ? { x: applyDeadzone(this.pad.axes[2] ?? 0) * 0.046, y: applyDeadzone(this.pad.axes[3] ?? 0) * 0.03 } : { x: 0, y: 0 };
  }
  axisY(): number {
    return this.pad ? -applyDeadzone(this.pad.axes[1] ?? 0) : 0;
  }
  isDown(action: Action): boolean {
    const ids = GAMEPAD_BINDINGS[action];
    return !!(this.pad && ids && ids.some((i) => this.pad!.buttons[i]?.pressed));
  }
}
