/**
 * Screen-space Time Shift transition: a soft ring of light that runs out from the Time Core, a
 * breath of the new age's colour, and a darker edge for each age. Everything is painted once,
 * before play; after that only opacity and size change, which the phone's chip does by itself.
 * (Painting glows anew in every frame of the change was what made it stutter.)
 */
export class TimeShiftEffect {
  private root: HTMLDivElement;
  private ring: HTMLDivElement;
  private flash: HTMLDivElement[];
  private vignette: HTMLDivElement[];

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'fx-layer';
    this.root.innerHTML = `<div class="fx-vignette"></div><div class="fx-vignette past"></div><div class="fx-flash"></div><div class="fx-flash past"></div><div class="fx-ring"></div>`;
    parent.appendChild(this.root);
    this.ring = this.root.querySelector('.fx-ring')!;
    this.flash = [...this.root.querySelectorAll<HTMLDivElement>('.fx-flash')];
    this.vignette = [...this.root.querySelectorAll<HTMLDivElement>('.fx-vignette')];
    this.setEra(false);
  }

  play(screenX: number, screenY: number, toPast: boolean, calm = false): void {
    this.setEra(toPast);
    if (calm) return;
    const at = `translate(${screenX}px, ${screenY}px)`;
    this.ring.animate([
      { opacity: 0, transform: `${at} scale(0.15)` },
      { opacity: 0.75, transform: `${at} scale(0.95)`, offset: 0.16 },
      { opacity: 0, transform: `${at} scale(6)` },
    ], { duration: 900, easing: 'cubic-bezier(0.25, 0.6, 0.35, 1)' });
    this.flash[toPast ? 1 : 0].animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.35 }, { opacity: 0 }], { duration: 850, easing: 'ease-in-out' });
  }

  setEra(past: boolean): void {
    this.vignette[0].style.opacity = past ? '0' : '1';
    this.vignette[1].style.opacity = past ? '1' : '0';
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
