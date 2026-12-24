import { ICONS } from './icons';

/**
 * Combat HUD — only what a fight needs (COMBAT_SYSTEM.md · UI):
 *  - the player's vitality (pips), shown only in levels with encounters,
 *  - an encounter banner while a fight runs (name, goal, enemies left),
 *  - a red edge flash when hurt.
 * Enemy health bars are drawn in the world above each enemy (EnemyView); the
 * current ability and its cooldown stay in the existing HUD. A Time Spear guardian
 * gets one slim readout: name, phase, a bar per phase, and whether it is open.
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
  private guardianKey = '';

  constructor(parent: HTMLElement, max = 5) {
    this.root = document.createElement('div');
    this.root.className = 'combat-hud hidden';
    this.root.innerHTML = `
      <div class="hud-vitality panel" role="meter" aria-label="Vitality" aria-valuemin="0" aria-valuemax="${max}">
        <span class="vit-label">VITALITY</span><span class="vit-pips"></span>
        <span class="hud-skills"></span>
      </div>
      <div class="hud-encounter panel hidden" aria-live="polite">
        <span class="enc-name"></span><span class="enc-goal"></span><span class="enc-left"></span>
      </div>
      <div class="hud-guardian panel hidden">
        <div class="gd-row"><span class="gd-name"></span><span class="gd-phase"></span><span class="gd-state"></span></div>
        <div class="gd-bars" role="meter" aria-label="Guardian" aria-valuemin="0"></div>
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

  /** Guardian readout; null hides it. Cheap to call every frame: only changes touch the page. */
  setGuardian(g: { name: string; phase: number; phaseName: string; phases: number; hp: number; maxHp: number; status: 'open' | 'ward' | 'sealed' | 'danger' | '' } | null): void {
    const key = g ? JSON.stringify(g) : '';
    if (key === this.guardianKey) return;
    this.guardianKey = key;
    const box = this.root.querySelector<HTMLDivElement>('.hud-guardian')!;
    box.classList.toggle('hidden', !g);
    if (!g) return;
    const q = (c: string) => box.querySelector<HTMLElement>(c)!;
    q('.gd-name').textContent = g.name;
    q('.gd-phase').textContent = `Phase ${g.phase + 1}/${g.phases} · ${g.phaseName}`;
    q('.gd-state').textContent = { open: 'STRIKE', ward: 'WARDED', sealed: 'SEALED', danger: 'DODGE', '': '' }[g.status];
    box.dataset.status = g.status;
    const bars = q('.gd-bars');
    while (bars.children.length < g.phases) bars.appendChild(document.createElement('i'));
    [...bars.children].forEach((b, i) => {
      const left = i < g.phase ? 0 : i > g.phase ? 1 : g.hp / g.maxHp;
      (b as HTMLElement).style.setProperty('--left', String(left));
    });
    bars.setAttribute('aria-valuemax', String(g.phases * g.maxHp));
    bars.setAttribute('aria-valuenow', String((g.phases - g.phase - 1) * g.maxHp + g.hp));
  }

  /** Keyboard and controller: the learned skills with their keys, dimmed while they recharge. On touch the buttons show this. */
  setSkills(skills: readonly { slot: 'skill' | 'guard' | 'power'; name: string; ready: number }[], touch: boolean): void {
    const box = this.root.querySelector<HTMLElement>('.hud-skills')!;
    const key = touch ? '' : skills.map((k) => k.name).join('|');
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      const label = { skill: ['R', ICONS.skill], guard: ['G', ICONS.guard], power: ['hold F', ICONS.attack] };
      box.innerHTML = touch ? '' : skills.map((k) => `<span class="sk" title="${k.name}">${label[k.slot][1]}<kbd>${label[k.slot][0]}</kbd></span>`).join('');
    }
    if (!touch) skills.forEach((k, i) => {
      const el = box.children[i] as HTMLElement;
      const v = k.ready.toFixed(2);
      if (el.dataset.v === v) return;
      el.dataset.v = v;
      el.style.setProperty('--ready', v);
      el.classList.toggle('wait', k.ready < 1);
    });
  }

  get guardianText(): string {
    const b = this.root.querySelector('.hud-guardian')!;
    return b.classList.contains('hidden') ? '' : [...b.querySelectorAll('span')].map((x) => x.textContent).filter(Boolean).join(' | ');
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
