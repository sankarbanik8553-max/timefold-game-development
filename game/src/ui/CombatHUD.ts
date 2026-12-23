/**
 * Combat HUD — only what a fight needs (COMBAT_SYSTEM.md · UI):
 *  - the player's vitality (pips), shown only in levels with encounters,
 *  - an encounter banner while a fight runs (name, goal, enemies left),
 *  - a red edge flash when hurt.
 * Enemy health bars are drawn in the world above each enemy (EnemyView); the
 * current ability and its cooldown stay in the existing HUD. A boss phase readout
 * is added with the first boss (Combat Milestone 4).
 */
export class CombatHUD {
  private root: HTMLDivElement;
  private vit: HTMLDivElement;
  private pips: HTMLSpanElement[] = [];
  private banner: HTMLDivElement;
  private bannerName: HTMLSpanElement;
  private bannerGoal: HTMLSpanElement;
  private bannerLeft: HTMLSpanElement;
  private flash: HTMLDivElement;
  private bannerTimer = 0;
  private shownHp = -1;

  constructor(parent: HTMLElement, max = 5) {
    this.root = document.createElement('div');
    this.root.className = 'combat-hud hidden';
    this.root.innerHTML = `
      <div class="hud-vitality panel" role="meter" aria-label="Vitality" aria-valuemin="0" aria-valuemax="${max}">
        <span class="vit-label">VITALITY</span><span class="vit-pips"></span>
      </div>
      <div class="hud-encounter panel hidden" aria-live="polite">
        <span class="enc-name"></span><span class="enc-goal"></span><span class="enc-left"></span>
      </div>
      <div class="hurt-flash"></div>`;
    parent.appendChild(this.root);
    this.vit = this.root.querySelector('.hud-vitality')!;
    const pipBox = this.root.querySelector('.vit-pips')!;
    for (let i = 0; i < max; i++) {
      const p = document.createElement('span');
      p.className = 'vit-pip';
      pipBox.appendChild(p);
      this.pips.push(p);
    }
    this.banner = this.root.querySelector('.hud-encounter')!;
    this.bannerName = this.root.querySelector('.enc-name')!;
    this.bannerGoal = this.root.querySelector('.enc-goal')!;
    this.bannerLeft = this.root.querySelector('.enc-left')!;
    this.flash = this.root.querySelector('.hurt-flash')!;
  }

  setVisible(v: boolean): void {
    this.root.classList.toggle('hidden', !v);
  }

  setVitality(hp: number, invulnerable: boolean): void {
    this.vit.classList.toggle('mercy', invulnerable);
    if (hp === this.shownHp) return;
    if (hp < this.shownHp) this.hurt();
    this.shownHp = hp;
    this.pips.forEach((p, i) => p.classList.toggle('empty', i >= hp));
    this.vit.setAttribute('aria-valuenow', String(hp));
    this.vit.classList.toggle('low', hp <= 1);
  }

  private hurt(): void {
    this.flash.classList.remove('on');
    void this.flash.offsetWidth; // restart the animation
    this.flash.classList.add('on');
  }

  showEncounter(name: string, goal: string, left: number): void {
    this.bannerTimer = 0;
    this.banner.classList.remove('hidden', 'cleared');
    this.bannerName.textContent = name;
    this.bannerGoal.textContent = goal;
    this.setRemaining(left);
  }

  setRemaining(left: number): void {
    this.bannerLeft.textContent = left > 0 ? `${left} left` : '';
  }

  /** A finished fight: the banner turns gold for a moment. */
  showCleared(text: string): void {
    this.banner.classList.remove('hidden');
    this.banner.classList.add('cleared');
    this.bannerName.textContent = text;
    this.bannerGoal.textContent = '';
    this.bannerLeft.textContent = '';
    this.bannerTimer = 3.2;
  }

  hideEncounter(): void {
    this.banner.classList.add('hidden');
    this.bannerTimer = 0;
  }

  get bannerText(): string {
    return this.banner.classList.contains('hidden') ? '' : this.banner.textContent?.trim() ?? '';
  }

  update(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.hideEncounter();
    }
  }
}
