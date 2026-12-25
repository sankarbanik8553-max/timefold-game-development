import { applyDeadzone } from '../input/GamepadInput';
import type { WeaponId } from './OpenSim';

export const BUTTONS = ['attack', 'jump', 'guard', 'dash', 'fold', 'timeShift', 'sight', 'use', 'lock', 'run'] as const;
export type Button = (typeof BUTTONS)[number];
export type Command = 'pause' | 'map' | 'bag';

const KEYS: Record<string, Button> = {
  Space: 'jump', KeyG: 'guard', KeyC: 'guard', KeyQ: 'dash', KeyF: 'fold', KeyT: 'timeShift', KeyR: 'sight', KeyE: 'use', Tab: 'lock', ShiftLeft: 'run', ShiftRight: 'run', KeyJ: 'attack', KeyK: 'guard',
};
/** The key shown on each button when there is no touch screen. */
export const KEY_NAME: Record<Button, string> = { attack: 'Click', jump: 'Space', guard: 'C', dash: 'Q', fold: 'F', timeShift: 'T', sight: 'R', use: 'E', lock: 'Tab', run: 'Shift' };
const PAD: Partial<Record<number, Button>> = { 0: 'jump', 1: 'dash', 2: 'attack', 3: 'fold', 4: 'sight', 5: 'timeShift', 6: 'guard', 7: 'run', 11: 'lock', 12: 'use' };
const COMMANDS: Record<string, Command> = { Escape: 'pause', KeyP: 'pause', KeyM: 'map', KeyB: 'bag' };

/**
 * OPEN TEST PLACE: keys, mouse, touch and controller in one. A free camera needs a second stick,
 * a drag to look around and more buttons than the levels have, so it has its own input.
 */
export class OpenInput {
  /** Stick: right and forward. */
  x = 0; y = 0;
  /** How far to turn since the last `takeLook`, in radians. */
  private turnX = 0; private turnY = 0;
  private held = new Map<Button, Set<string>>(BUTTONS.map((b) => [b, new Set<string>()]));
  private fresh = new Set<Button>();
  private commands: Command[] = [];
  private keys = new Set<string>();
  private stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0 };
  private looks = new Map<number, { x: number; y: number }>();
  private padWas = new Set<number>();
  private pad = false;
  /** On glass, Run stays on until it is touched again. */
  runLocked = false;
  weapon: WeaponId | null = null;
  enabled = false;
  sensitivity = 1;

  constructor(canvas: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) { if (COMMANDS[e.code] === 'pause' && !e.repeat) this.commands.push('pause'); return; }
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const b = KEYS[e.code];
      if (b) this.press(b, e.code);
      if (e.code === 'Digit1') this.weapon = 'blade';
      if (e.code === 'Digit2') this.weapon = 'spear';
      if (COMMANDS[e.code]) this.commands.push(COMMANDS[e.code]);
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); const b = KEYS[e.code]; if (b) this.release(b, e.code); });
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('gamepadconnected', () => { this.pad = true; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // a mouse looks around freely once the picture is clicked; Escape gives it back
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || matchMedia('(pointer: coarse)').matches) return;
      if (document.pointerLockElement !== canvas) { try { void (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined); } catch { /* not allowed here: keys still turn the camera */ } }
      this.press(e.button === 2 ? 'guard' : 'attack', `mouse${e.button}`);
    });
    window.addEventListener('mouseup', (e) => this.release(e.button === 2 ? 'guard' : 'attack', `mouse${e.button}`));
    window.addEventListener('mousemove', (e) => { if (this.enabled && document.pointerLockElement === canvas) this.look(e.movementX * 0.0026, e.movementY * 0.0026); });
    // the pointer came free (Escape): that is a pause, like in every game with a mouse camera
    document.addEventListener('pointerlockchange', () => { if (this.enabled && !document.pointerLockElement) this.commands.push('pause'); });
  }

  look(dx: number, dy: number): void { this.turnX += dx * this.sensitivity; this.turnY += dy * this.sensitivity; }
  press(b: Button, by: string): void { this.held.get(b)!.add(by); this.fresh.add(b); }
  release(b: Button, by: string): void { this.held.get(b)!.delete(by); }
  command(c: Command): void { this.commands.push(c); }
  freeMouse(): void { if (document.pointerLockElement) document.exitPointerLock(); }

  /** The glass: left part is the stick, everything else that is not a button turns the camera. */
  bindTouch(zone: HTMLElement, knob: (x: number, y: number, on: boolean, ox: number, oy: number) => void, look: HTMLElement): void {
    const R = 58, s = this.stick;
    const move = (e: PointerEvent) => {
      let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
      const l = Math.hypot(dx, dy);
      if (l > R) { dx *= R / l; dy *= R / l; }
      const m = Math.min(1, l / R), k = m < 0.16 ? 0 : (m - 0.16) / 0.84 / (m || 1);
      s.x = (dx / R) * k; s.y = (-dy / R) * k;
      knob(dx, dy, true, s.ox, s.oy);
    };
    zone.addEventListener('pointerdown', (e) => { if (s.id >= 0) return; s.id = e.pointerId; zone.setPointerCapture(e.pointerId); s.ox = e.clientX; s.oy = e.clientY; move(e); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === s.id) move(e); });
    const end = (e: PointerEvent) => { if (e.pointerId !== s.id) return; s.id = -1; s.x = s.y = 0; knob(0, 0, false, 0, 0); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    look.addEventListener('pointerdown', (e) => { look.setPointerCapture(e.pointerId); this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    look.addEventListener('pointermove', (e) => this.drag(e));
    for (const t of ['pointerup', 'pointercancel'] as const) look.addEventListener(t, (e) => this.looks.delete(e.pointerId));
  }
  /** A thumb that slides while on a button turns the camera too (hit and look at once). */
  beginDrag(e: PointerEvent): void { this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
  endDrag(e: PointerEvent): void { this.looks.delete(e.pointerId); }
  drag(e: PointerEvent): void {
    const p = this.looks.get(e.pointerId);
    if (!p) return;
    this.look((e.clientX - p.x) * 0.0062, (e.clientY - p.y) * 0.0052);
    p.x = e.clientX; p.y = e.clientY;
  }

  isDown(b: Button): boolean { return this.held.get(b)!.size > 0 || (b === 'run' && this.runLocked); }
  /** Pressed since the last call. */
  took(b: Button): boolean { const f = this.fresh.has(b); this.fresh.delete(b); return f; }
  takeCommands(): Command[] { const c = this.commands; this.commands = []; return c; }
  takeWeapon(): WeaponId | null { const w = this.weapon; this.weapon = null; return w; }
  /** Fingers report in bursts, not once a picture. Spread over a few frames the turn is even; none of it is lost. */
  takeLook(dt = 1): { x: number; y: number } {
    const k = 1 - Math.exp(-38 * dt), t = { x: this.turnX * k, y: this.turnY * k };
    this.turnX -= t.x; this.turnY -= t.y;
    return t;
  }

  /** Once per drawn frame. */
  poll(dt: number): void {
    let x = this.stick.x, y = this.stick.y;
    const k = (...c: string[]) => (c.some((o) => this.keys.has(o)) ? 1 : 0);
    x += k('KeyD') - k('KeyA'); y += k('KeyW') - k('KeyS');
    const ax = k('ArrowRight') - k('ArrowLeft'), ay = k('ArrowDown') - k('ArrowUp');
    if (ax || ay) this.look(ax * dt * 2.1, ay * dt * 1.3);
    if (this.pad) {
      const p = [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected);
      if (p) {
        x += applyDeadzone(p.axes[0] ?? 0); y -= applyDeadzone(p.axes[1] ?? 0);
        this.look(applyDeadzone(p.axes[2] ?? 0) * dt * 2.8, applyDeadzone(p.axes[3] ?? 0) * dt * 1.9);
        p.buttons.forEach((b, i) => {
          const was = this.padWas.has(i);
          if (b.pressed === was) return;
          if (b.pressed) this.padWas.add(i); else this.padWas.delete(i);
          const n = PAD[i];
          if (n) { if (b.pressed) this.press(n, 'pad'); else this.release(n, 'pad'); }
          else if (b.pressed && i === 9) this.commands.push('pause');
          else if (b.pressed && i === 8) this.commands.push('map');
          else if (b.pressed && i === 14) this.weapon = 'blade';
          else if (b.pressed && i === 15) this.weapon = 'spear';
        });
      }
    }
    const l = Math.max(1, Math.hypot(x, y));
    this.x = x / l; this.y = y / l;
  }

  clear(): void {
    this.keys.clear(); this.fresh.clear(); this.looks.clear();
    for (const s of this.held.values()) s.clear();
    this.x = this.y = this.stick.x = this.stick.y = 0;
    this.turnX = this.turnY = 0;
  }
}
