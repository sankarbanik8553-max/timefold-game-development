/**
 * Screen-space Echo Sight overlay: a cool violet vignette with faint drifting
 * scan lines and a soft pulse ring when the sight opens. DOM/CSS only, so it
 * works on every quality preset (Low has no post-processing).
 */
export class EchoSightEffect {
  private root: HTMLDivElement;
  private tint: HTMLDivElement;
  private pulse: HTMLDivElement;
  private last = -1;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'echo-layer';
    this.root.innerHTML = `<div class="echo-tint"><div class="echo-vignette"></div><div class="echo-lines"></div></div><div class="echo-pulse"></div>`;
    parent.appendChild(this.root);
    this.tint = this.root.querySelector('.echo-tint')!;
    this.pulse = this.root.querySelector('.echo-pulse')!;
  }

  /** Called every frame with the eased Echo Sight strength (0..1). */
  setStrength(s: number): void {
    const q = Math.round(s * 100) / 100;
    if (q === this.last) return;
    this.last = q;
    this.tint.style.opacity = String(q);
    this.tint.classList.toggle('on', q > 0);
  }

  /** Expanding ring from the Time Core when Echo Sight opens. */
  open(screenX: number, screenY: number): void {
    this.pulse.style.left = `${screenX}px`;
    this.pulse.style.top = `${screenY}px`;
    this.pulse.classList.remove('play');
    void this.pulse.offsetWidth;
    this.pulse.classList.add('play');
  }
}
