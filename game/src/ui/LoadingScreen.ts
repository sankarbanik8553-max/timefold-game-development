import { LOADING_TIPS } from './loadingTips';

const TIP_INTERVAL_MS = 7000;
const FADE_MS = 700;

/**
 * Controller for the cinematic loading screen (markup in index.html, so it is
 * on screen before any script runs). It only ever shows progress it is given:
 * the bar eases toward the real value but never runs ahead of it, and 100% is
 * shown only when everything has really finished.
 */
export class LoadingScreen {
  private fill: HTMLElement;
  private bar: HTMLElement;
  private label: HTMLElement;
  private pct: HTMLElement;
  private note: HTMLElement;
  private tipText: HTMLElement;
  private dots: HTMLButtonElement[] = [];
  private tipPanel: HTMLElement;
  private tipIndex = 0;
  private tipTimer = 0;
  private tipHeld = false;
  private swapTimer = 0;
  private target = 0;
  private shown = 0;
  private raf = 0;
  private last = 0;
  private hidden = false;

  constructor(
    private root: HTMLElement,
    private touch: boolean,
    private reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches,
  ) {
    const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
    this.fill = q('.ls-fill');
    this.bar = q('.ls-bar');
    this.label = q('.ls-label');
    this.pct = q('.ls-pct');
    this.note = q('.ls-note');
    this.tipText = q('.ls-tip-text');
    this.tipPanel = q('.ls-tip');

    const dotsHost = q('.ls-dots');
    LOADING_TIPS.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ls-dot';
      b.setAttribute('aria-label', `Tip ${i + 1} of ${LOADING_TIPS.length}`);
      b.addEventListener('click', () => this.showTip(i, true));
      dotsHost.appendChild(b);
      this.dots.push(b);
    });
    q('.ls-prev').addEventListener('click', () => this.showTip(this.tipIndex - 1, true));
    q('.ls-next').addEventListener('click', () => this.showTip(this.tipIndex + 1, true));
    // hold the tip while it is being read (pointer over it or a control focused)
    this.tipPanel.addEventListener('pointerenter', () => (this.tipHeld = true));
    this.tipPanel.addEventListener('pointerleave', () => (this.tipHeld = false));
    this.tipPanel.addEventListener('focusin', () => (this.tipHeld = true));
    this.tipPanel.addEventListener('focusout', () => (this.tipHeld = false));

    this.showTip(0, false);
    this.startTipTimer();
    this.root.classList.add('ls-live');
    this.loop(performance.now());
  }

  get tip(): number {
    return this.tipIndex;
  }

  /** Real progress 0..1 and what is happening now. */
  setProgress(fraction: number, label: string): void {
    this.target = Math.max(this.target, Math.min(1, Math.max(0, fraction)));
    this.label.textContent = label;
    this.bar.setAttribute('aria-valuetext', `${label} ${Math.floor(this.target * 100)}%`);
  }

  /** Optional files that failed: say so, the game carries on with its fallbacks. */
  setNote(text: string): void {
    this.note.textContent = text;
    this.note.hidden = !text;
  }

  showError(title: string, detail: string): void {
    this.root.classList.add('ls-failed');
    const box = this.root.querySelector<HTMLElement>('.ls-error')!;
    box.querySelector('.ls-error-title')!.textContent = title;
    box.querySelector('.ls-error-detail')!.textContent = detail;
    box.hidden = false;
    this.label.textContent = 'Loading stopped';
    box.querySelector<HTMLButtonElement>('.ls-reload')!.focus();
  }

  /** Fade out and take the screen out of the layout (the art stays cached for a level change). */
  hide(): Promise<void> {
    if (this.hidden) return Promise.resolve();
    this.hidden = true;
    window.clearInterval(this.tipTimer);
    this.root.classList.add('done');
    return new Promise((resolve) =>
      setTimeout(() => {
        cancelAnimationFrame(this.raf);
        this.root.hidden = true;
        this.root.classList.remove('ls-live');
        resolve();
      }, this.reduceMotion ? 50 : FADE_MS),
    );
  }

  /**
   * Cover the game straight away while the page navigates to another level. The
   * new page shows this same screen at once and reports its own real progress;
   * here no percentage is shown, because the browser does not report one.
   */
  showLeaving(label: string): void {
    this.hidden = false;
    this.root.hidden = false;
    this.root.classList.remove('done');
    this.root.classList.add('ls-live', 'ls-leaving');
    this.target = this.shown = 0;
    this.fill.style.transform = 'scaleX(0)';
    this.label.textContent = label;
    this.pct.textContent = '';
    this.setNote('');
    this.startTipTimer();
  }

  private showTip(i: number, user: boolean): void {
    const n = LOADING_TIPS.length;
    this.tipIndex = ((i % n) + n) % n;
    const tip = LOADING_TIPS[this.tipIndex];
    const text = this.touch ? tip.touch : tip.keyboard;
    this.dots.forEach((d, k) => d.setAttribute('aria-current', k === this.tipIndex ? 'true' : 'false'));
    this.root.dataset.tip = String(this.tipIndex);
    if (this.reduceMotion || !this.tipText.textContent) {
      this.tipText.textContent = text;
    } else {
      this.tipText.classList.add('swap');
      window.clearTimeout(this.swapTimer); // a quick second change replaces the first
      this.swapTimer = window.setTimeout(() => {
        this.tipText.textContent = text;
        this.tipText.classList.remove('swap');
      }, 220);
    }
    if (user) this.startTipTimer(); // a manual change restarts the countdown
  }

  private startTipTimer(): void {
    window.clearInterval(this.tipTimer);
    this.tipTimer = window.setInterval(() => {
      if (!this.tipHeld) this.showTip(this.tipIndex + 1, false);
    }, TIP_INTERVAL_MS);
  }

  private loop = (t: number): void => {
    const dt = Math.min(0.1, (t - (this.last || t)) / 1000);
    this.last = t;
    // ease toward the real value, never past it
    this.shown = this.reduceMotion ? this.target : this.shown + (this.target - this.shown) * Math.min(1, dt * 5);
    if (this.target - this.shown < 0.002) this.shown = this.target;
    this.fill.style.transform = `scaleX(${this.shown})`;
    this.root.style.setProperty('--ls-progress', String(this.shown));
    if (!this.root.classList.contains('ls-leaving')) {
      const p = Math.floor(this.shown * 100);
      this.pct.textContent = `${p}%`;
      this.bar.setAttribute('aria-valuenow', String(p));
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}
