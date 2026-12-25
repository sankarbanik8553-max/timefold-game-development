import type { Action } from '../config/controls';
import type { InputSource } from './InputState';
import { ICONS, paintedIcon, setPaintedIcon, type PaintedIcon } from '../ui/icons';

/**
 * Virtual joystick (left half) + action buttons (right side).
 * Built from DOM so it respects safe areas via CSS env() and scales with screen size.
 */
/** Painted icon for the ability button, by the ability name the HUD passes in. */
const ABILITY_NAME_ICON: Record<string, PaintedIcon> = {
  'Echo Sight': 'echo-sight', 'Nature Manipulation': 'nature', 'Temporal Control': 'temporal', 'Technology Manipulation': 'technology',
};

export class TouchInput implements InputSource {
  readonly root: HTMLDivElement;
  private stick: HTMLDivElement;
  private knob: HTMLDivElement;
  private stickPointer: number | null = null;
  private origin = { x: 0, y: 0 };
  private vec = { x: 0, y: 0 };
  private buttons = new Map<Action, number>(); // action -> active pointer count
  /** Taps that started since the last poll — guarantees a quick tap (down+up between frames) is never lost. */
  private freshTaps = new Set<Action>();
  private activeTaps = new Set<Action>();
  private radius = 56;
  private look = { x: 0, y: 0 };
  /** Fingers that turn the camera: anywhere on the right that is not a button, or sliding off one. */
  private lookers = new Map<number, { x: number; y: number }>();

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'touch-controls';
    this.root.innerHTML = `
      <div class="touch-look-zone"></div>
      <div class="touch-stick-zone"></div>
      <div class="touch-stick"><div class="touch-knob"></div></div>
      <div class="touch-buttons">
        <button class="tbtn tbtn-ability" data-action="ability" aria-label="Ability">${paintedIcon('echo-sight')}</button>
        <button class="tbtn tbtn-time" data-action="timeShift" aria-label="Time Shift">${paintedIcon('time-shift')}</button>
        <button class="tbtn tbtn-interact" data-action="interact" aria-label="Interact">${paintedIcon('interact')}</button>
        <button class="tbtn tbtn-jump" data-action="jump" aria-label="Jump">${paintedIcon('jump')}</button>
        <button class="tbtn tbtn-attack" data-action="attack" aria-label="Attack">${ICONS.attack}<span class="tbtn-cd"></span></button>
        <button class="tbtn tbtn-skill" data-action="skill" aria-label="Combat skill" hidden>${ICONS.skill}<span class="tbtn-cd"></span></button>
        <button class="tbtn tbtn-guard" data-action="guard" aria-label="Guard" hidden>${ICONS.guard}<span class="tbtn-cd"></span></button>
      </div>
      <div class="touch-top">
        <button class="tbtn-small" data-action="characterSelect" aria-label="Characters">${paintedIcon('characters')}</button>
        <button class="tbtn-small" data-action="pause" aria-label="Pause">${ICONS.pause}</button>
      </div>`;
    parent.appendChild(this.root);
    this.stick = this.root.querySelector('.touch-stick')!;
    this.knob = this.root.querySelector('.touch-knob')!;
    const zone = this.root.querySelector<HTMLDivElement>('.touch-stick-zone')!;

    zone.addEventListener('pointerdown', (e) => {
      if (this.stickPointer !== null) return;
      this.stickPointer = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      this.origin = { x: e.clientX, y: e.clientY };
      this.stick.style.left = `${e.clientX}px`;
      this.stick.style.top = `${e.clientY}px`;
      this.stick.classList.add('active');
      this.moveKnob(e.clientX, e.clientY);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickPointer) this.moveKnob(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.vec = { x: 0, y: 0 };
      this.knob.style.transform = 'translate(-50%, -50%)';
      this.stick.classList.remove('active');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    const lookZone = this.root.querySelector<HTMLDivElement>('.touch-look-zone')!;
    lookZone.addEventListener('pointerdown', (e) => { lookZone.setPointerCapture(e.pointerId); this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    lookZone.addEventListener('pointermove', (e) => this.drag(e));
    for (const t of ['pointerup', 'pointercancel'] as const) lookZone.addEventListener(t, (e) => this.lookers.delete(e.pointerId));

    this.root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
      const action = btn.dataset.action as Action;
      const press = (e: PointerEvent) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        this.buttons.set(action, (this.buttons.get(action) ?? 0) + 1);
        this.freshTaps.add(action);
        btn.classList.add('pressed');
        this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      };
      const release = (e: PointerEvent) => {
        e.preventDefault();
        this.lookers.delete(e.pointerId);
        const n = Math.max(0, (this.buttons.get(action) ?? 0) - 1);
        this.buttons.set(action, n);
        if (n === 0) btn.classList.remove('pressed');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointermove', (e) => this.drag(e));
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  private drag(e: PointerEvent): void {
    const p = this.lookers.get(e.pointerId);
    if (!p) return;
    this.look.x += (e.clientX - p.x) * 0.0062;
    this.look.y += (e.clientY - p.y) * 0.0052;
    p.x = e.clientX;
    p.y = e.clientY;
  }
  takeLook(): { x: number; y: number } {
    const l = this.look;
    this.look = { x: 0, y: 0 };
    return l;
  }

  private moveKnob(x: number, y: number): void {
    let dx = x - this.origin.x;
    let dy = y - this.origin.y;
    const len = Math.hypot(dx, dy);
    if (len > this.radius) {
      dx = (dx / len) * this.radius;
      dy = (dy / len) * this.radius;
    }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const nx = dx / this.radius;
    const ny = -dy / this.radius;
    // a resting thumb does not drift; past that the stick points every way evenly
    const m = Math.hypot(nx, ny), k = m < 0.18 ? 0 : (m - 0.18) / 0.82 / m;
    this.vec.x = nx * k;
    this.vec.y = ny * k;
  }

  /** Reflect the active character's ability on the ✦ button (locked / ready / active / recharging). */
  setAbilityState(phase: string, name = 'Echo Sight', color = '#a9b8ff', timeShift = true): void {
    const b = this.root.querySelector<HTMLButtonElement>('.tbtn-ability');
    const t = this.root.querySelector<HTMLButtonElement>('.tbtn-time');
    t?.classList.toggle('unavailable', !timeShift);
    const key = `${phase}|${name}`;
    if (!b || b.dataset.phase === key) return;
    b.dataset.phase = key;
    for (const c of ['locked', 'active', 'recharging']) b.classList.toggle(c, c === phase);
    b.style.setProperty('--ab', color);
    b.setAttribute('aria-label', phase === 'locked' ? `${name} (not yet awakened)` : name);
    setPaintedIcon(b, ABILITY_NAME_ICON[name] ?? 'echo-sight');
  }

  /** The attack button only exists in levels with encounters (Levels 1–2 never show it). */
  setCombat(enabled: boolean): void {
    this.root.classList.toggle('combat', enabled);
  }

  /** Attack readiness 0..1 drawn as a sweep on the button. */
  setAttackReady(readiness: number): void {
    this.setSweep('.tbtn-attack', readiness);
  }

  /**
   * The skill and guard buttons appear once their skill is learned. The third skill has no button:
   * the strike button gets a bright rim when holding it will do something, and fills as it is held.
   */
  setSkills(skills: readonly { slot: 'skill' | 'guard' | 'power'; name: string; ready: number }[], held: number, color: string): void {
    for (const slot of ['skill', 'guard'] as const) {
      const b = this.root.querySelector<HTMLElement>(`.tbtn-${slot}`)!;
      const k = skills.find((x) => x.slot === slot);
      if (b.hidden !== !k) b.hidden = !k;
      if (!k) continue;
      if (b.dataset.name !== k.name) {
        b.dataset.name = k.name;
        b.setAttribute('aria-label', k.name);
        b.style.setProperty('--ab', color);
      }
      this.setSweep(`.tbtn-${slot}`, k.ready);
    }
    const a = this.root.querySelector<HTMLElement>('.tbtn-attack')!;
    a.classList.toggle('charged', (skills.find((x) => x.slot === 'power')?.ready ?? 0) >= 1);
    const h = held.toFixed(2);
    if (a.dataset.held !== h) {
      a.dataset.held = h;
      a.style.setProperty('--held', h);
      a.style.setProperty('--ab', color);
    }
  }

  private setSweep(button: string, readiness: number): void {
    const b = this.root.querySelector<HTMLElement>(button);
    if (!b) return;
    const v = readiness >= 1 ? '1' : readiness.toFixed(2);
    if (b.dataset.ready !== v) {
      b.dataset.ready = v;
      b.style.setProperty('--ready', v);
      b.classList.toggle('recharging', readiness < 1);
    }
  }

  setVisible(v: boolean): void {
    this.root.style.display = v ? '' : 'none';
  }
  axisX(): number {
    return this.vec.x;
  }
  axisY(): number {
    return this.vec.y;
  }
  /** Called by InputManager at the start of every poll. */
  update(): void {
    [this.activeTaps, this.freshTaps] = [this.freshTaps, this.activeTaps];
    this.freshTaps.clear();
  }
  isDown(action: Action): boolean {
    return (this.buttons.get(action) ?? 0) > 0 || this.activeTaps.has(action);
  }
  dispose(): void {
    this.root.remove();
  }
}
