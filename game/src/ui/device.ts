/**
 * One game, every screen. What differs between a phone and a desktop lives here:
 *  - whether the player is using touch (on-screen controls, touch layout and wording)
 *    or keys (keyboard wording, no on-screen controls). In "auto" the last input used
 *    decides, so a touch laptop or a phone with a keyboard follows the player;
 *  - how large the interface is drawn: panels are designed for a 1350 × 760 window and
 *    grow with bigger ones, so text stays readable on a 1440p or 4K monitor.
 */
export type TouchSetting = 'auto' | 'on' | 'off';

const DESIGN = { keys: { w: 1350, h: 760, max: 3 }, touch: { w: 1000, h: 560, max: 1.5 } };

/** Interface zoom for a window size (1 = as designed; small screens never shrink below it). */
export function uiScale(w: number, h: number, touch: boolean): number {
  const d = touch ? DESIGN.touch : DESIGN.keys;
  return Math.round(Math.min(d.max, Math.max(1, Math.min(w / d.w, h / d.h))) * 100) / 100;
}

/**
 * Level texts are written once, with keys: "Echo Sight (Q)", "Press E (touch: the hand
 * button) to…". On touch the keys go and the button is named; on a keyboard the touch
 * wording goes.
 */
export function wordingFor(text: string, touch: boolean): string {
  if (!touch) return text.replace(/ \(touch: [^)]+\)/g, '');
  return text
    .replace(/\b([Pp])ress [A-Z] \(touch: ([^)]+)\)/g, (_, p: string, b: string) => `${p === 'P' ? 'Tap' : 'tap'} ${b === '✦' ? 'the eye button' : b}`)
    .replace(/ \([A-Z](?: or [A-Z])*\)/g, '')
    .replace(/\([A-Z] as /g, '(as ')
    .replace(/: [A-Z]\)/g, ')');
}

const GAME_KEY = /^(Key[A-Z]|Arrow|Space|Shift|Escape)/;

export class Device {
  touch: boolean;
  private setting: TouchSetting = 'auto';
  private last: boolean;

  constructor(private onChange: () => void) {
    this.last = matchMedia('(pointer: coarse)').matches;
    this.touch = this.last;
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.used(true); }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => { if (GAME_KEY.test(e.code)) this.used(false); }, { capture: true });
    window.addEventListener('resize', () => this.apply());
    this.apply();
  }

  set(setting: TouchSetting): void {
    this.setting = setting;
    this.decide();
  }

  private used(touch: boolean): void {
    this.last = touch;
    this.decide();
  }

  private decide(): void {
    const t = this.setting === 'on' || (this.setting === 'auto' && this.last);
    if (t === this.touch) return;
    this.touch = t;
    this.apply();
    this.onChange();
  }

  private apply(): void {
    const el = document.documentElement;
    el.classList.toggle('touch-ui', this.touch);
    el.style.setProperty('--z', String(uiScale(window.innerWidth, window.innerHeight, this.touch)));
  }
}
