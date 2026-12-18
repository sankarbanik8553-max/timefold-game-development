/**
 * Screen-space Time Shift transition: an expanding cyan ring from the Time
 * Core plus a brief colour flash and vignette tint per era. DOM/CSS based so
 * it costs nothing on the GPU and works on every device.
 */
export class TimeShiftEffect {
  private root: HTMLDivElement;
  private ring: HTMLDivElement;
  private flash: HTMLDivElement;
  private vignette: HTMLDivElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'fx-layer';
    this.root.innerHTML = `<div class="fx-vignette"></div><div class="fx-flash"></div><div class="fx-ring"></div>`;
    parent.appendChild(this.root);
    this.ring = this.root.querySelector('.fx-ring')!;
    this.flash = this.root.querySelector('.fx-flash')!;
    this.vignette = this.root.querySelector('.fx-vignette')!;
  }

  play(screenX: number, screenY: number, toPast: boolean): void {
    this.ring.style.left = `${screenX}px`;
    this.ring.style.top = `${screenY}px`;
    for (const el of [this.ring, this.flash]) {
      el.classList.remove('play');
      void el.offsetWidth; // restart CSS animation
      el.classList.add('play');
    }
    this.flash.classList.toggle('past', toPast);
    this.vignette.classList.toggle('past', toPast);
  }

  setEra(past: boolean): void {
    this.vignette.classList.toggle('past', past);
  }

  /** Small red pulse used when a shift is blocked. */
  deny(): void {
    this.root.classList.remove('deny');
    void this.root.offsetWidth;
    this.root.classList.add('deny');
  }

  dispose(): void {
    this.root.remove();
  }
}
