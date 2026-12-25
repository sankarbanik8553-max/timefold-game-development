import type { Action } from '../config/controls';

/**
 * Merged input snapshot for one frame. Every source (keyboard, touch, gamepad)
 * writes into its own InputSource; InputManager combines them so gameplay code
 * never knows which device the player uses.
 */
export interface InputSource {
  /** Horizontal axis -1..1 */
  axisX(): number;
  axisY(): number;
  /** Turn of the camera since the last call, in radians. */
  takeLook?(): { x: number; y: number };
  isDown(action: Action): boolean;
  update?(): void;
  dispose?(): void;
}

export class InputManager {
  private sources: InputSource[] = [];
  private prev = new Set<Action>();
  private curr = new Set<Action>();
  private static readonly ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'jump', 'interact', 'ability', 'timeShift', 'characterSelect', 'pause', 'attack', 'skill', 'guard'];
  moveX = 0;
  moveY = 0;
  private lookX = 0;
  private lookY = 0;
  enabled = true;

  add(source: InputSource): void {
    this.sources.push(source);
  }

  /** Call once per rendered frame, before gameplay reads. */
  poll(): void {
    [this.prev, this.curr] = [this.curr, this.prev];
    this.curr.clear();
    let x = 0;
    let y = 0;
    for (const s of this.sources) {
      s.update?.();
      if (!this.enabled) continue;
      x += s.axisX();
      y += s.axisY();
      for (const a of InputManager.ACTIONS) if (s.isDown(a)) this.curr.add(a);
    }
    if (this.curr.has('left')) x -= 1;
    if (this.curr.has('right')) x += 1;
    if (this.curr.has('up')) y += 1;
    if (this.curr.has('down')) y -= 1;
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveY = Math.max(-1, Math.min(1, y));
  }

  /** Turn of the camera since the last call, spread over a few frames so it runs evenly. */
  takeLook(dt: number): { x: number; y: number } {
    for (const s of this.sources) { const l = s.takeLook?.(); if (l) { this.lookX += l.x; this.lookY += l.y; } }
    const k = 1 - Math.exp(-38 * dt), out = { x: this.lookX * k, y: this.lookY * k };
    this.lookX -= out.x;
    this.lookY -= out.y;
    return out;
  }

  held(a: Action): boolean {
    return this.curr.has(a);
  }
  pressed(a: Action): boolean {
    return this.curr.has(a) && !this.prev.has(a);
  }
  released(a: Action): boolean {
    return !this.curr.has(a) && this.prev.has(a);
  }

  dispose(): void {
    this.sources.forEach((s) => s.dispose?.());
    this.sources = [];
  }
}
