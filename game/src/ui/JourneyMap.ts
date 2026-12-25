import { CHAPTERS } from '../config/levels';
import type { CharacterId } from '../config/characters';
import { ISLANDS, LEVEL_SPOTS, MAP, frameMap, legPath, phaseAt, planJourney, spotOf, travelled, type JourneyPhase, type JourneyPlan, type Spot } from '../progression/journey';

export interface JourneyInfo {
  from: number;
  to: number | null;
  /** Name of the level ahead. */
  toName?: string;
  character: CharacterId;
  completed: readonly number[];
  /** Painted picture of the chapter that opens. */
  art?: string;
  calm: boolean;
  onPhase?: (p: JourneyPhase) => void;
}

const FOLDS = 4;
const NS = 'http://www.w3.org/2000/svg';

/**
 * After a level: the world map, a stamp on the level just finished, and the hero's token walking
 * the road to the next one. Into a new chapter the mist over its island tears open and the
 * chapter's picture unfolds. Only transforms and opacity change, so it is light on a phone.
 * Resolves when it is over; a tap or key skips ahead.
 */
export class JourneyMap {
  private el: HTMLDivElement | null = null;
  private skip: (() => void) | null = null;

  constructor(private parent: HTMLElement, private art: (file: string) => string) {}

  get open(): boolean { return this.el !== null; }
  get phase(): string | null { return this.el?.dataset.phase ?? null; }
  /** The browser fetches the map while the results are read, so it is there at once. */
  preload(): void { new Image().src = this.art('journey-land.jpg'); }
  finish(): void { this.skip?.(); }

  play(info: JourneyInfo): Promise<void> {
    const start = spotOf(info.from);
    if (this.el || !start) return Promise.resolve();
    const plan = planJourney(info.from, info.to !== null && spotOf(info.to) ? info.to : null);
    const goal = plan.to !== null ? spotOf(plan.to)! : start;
    const el = this.build(info, plan);
    this.el = el;
    this.parent.append(el);
    const $ = <T extends Element>(s: string) => el.querySelector<T>(s)!;
    const stage = $<HTMLDivElement>('.jm-stage');
    const token = $<HTMLDivElement>('.jm-token');
    const leg = $<SVGPathElement>('.jm-leg');
    const length = plan.to !== null ? leg.getTotalLength() : 0;
    leg.style.strokeDasharray = `${length} ${length + 10}`;
    const middle: Spot = { x: (start.x + goal.x) / 2, y: (start.y + goal.y) / 2 };

    const draw = (t: number) => {
      const k = travelled(plan, t);
      const p = length ? leg.getPointAtLength(length * k) : start;
      leg.style.strokeDashoffset = String(length * (1 - k));
      token.style.transform = `translate(${p.x}px, ${p.y}px)`;
      // inside a chapter the view walks along; into a new one it steps back and shows both islands
      const wide = plan.opens !== null ? Math.sin(Math.PI * Math.min(1, k)) : 0;
      const f = frameMap({ x: p.x + (middle.x - p.x) * wide, y: p.y + (middle.y - p.y) * wide }, 2.2 - 0.8 * wide, { w: el.clientWidth, h: el.clientHeight });
      stage.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.s})`;
      stage.style.setProperty('--unit', String(Math.min(1.2, Math.max(0.8, el.clientHeight / 620)) / f.s));
      const phase = phaseAt(plan, t);
      if (phase !== el.dataset.phase && phase !== 'done') {
        el.dataset.phase = phase;
        info.onPhase?.(phase);
      }
    };

    return new Promise((resolve) => {
      let t = info.calm ? plan.at.arrive : 0; // reduced motion: straight to where the road leads
      let last = performance.now();
      let over = false;
      const end = () => {
        if (over) return;
        over = true;
        window.removeEventListener('keydown', keys, true);
        this.skip = null;
        resolve();
      };
      const jump = () => { if (t < plan.at.arrive) t = plan.at.arrive; else end(); };
      const keys = (e: KeyboardEvent) => {
        if (e.repeat) return;
        e.preventDefault();
        e.stopPropagation();
        jump();
      };
      this.skip = jump;
      window.addEventListener('keydown', keys, true);
      el.addEventListener('click', jump);
      const tick = (now: number) => {
        if (over) return;
        t += Math.min(0.1, Math.max(0, now - last) / 1000); // a frame's time can lie just before the start
        last = now;
        draw(t);
        if (t >= plan.at.done) end();
        else requestAnimationFrame(tick);
      };
      draw(t);
      requestAnimationFrame(tick);
    });
  }

  close(): void {
    this.el?.remove();
    this.el = null;
  }

  private build(info: JourneyInfo, plan: JourneyPlan): HTMLDivElement {
    const el = document.createElement('div');
    el.className = `journey${info.calm ? ' calm' : ''}`;
    el.setAttribute('role', 'dialog');
    const known = Math.max(info.from, ...info.completed);
    const chapterOf = (n: number) => CHAPTERS.find((c) => c.levels.includes(n))!;
    const reached = Math.max(chapterOf(known).id, plan.to !== null && plan.opens === null ? chapterOf(plan.to).id : 1);
    const opens = plan.opens !== null ? CHAPTERS.find((c) => c.id === plan.opens)! : null;
    const mist = Object.entries(ISLANDS).filter(([id]) => Number(id) > reached || Number(id) === plan.opens).map(([id, i]) => `
      <div class="jm-mist${Number(id) === plan.opens ? ' opening' : ''}" style="left:${i.x - i.rx}px;top:${i.y - i.ry}px;width:${i.rx * 2}px;height:${i.ry * 2}px"><i></i><i></i></div>`).join('');
    const marks = LEVEL_SPOTS.map((s, i) => {
      const n = i + 1;
      const cls = n === info.from ? 'now' : n === plan.to ? 'next' : info.completed.includes(n) ? 'done' : '';
      return !cls && chapterOf(n).id > reached ? '' : `<div class="jm-mark ${cls}" data-n="${n}" style="left:${s.x}px;top:${s.y}px"><b>${n}</b><i>✓</i></div>`;
    }).join('');
    const walked = LEVEL_SPOTS.slice(1, info.from).map((_, i) => legPath(i + 2)).join(' ');
    const goal = plan.to !== null ? legPath(plan.to) : '';
    const strip = Array.from({ length: FOLDS }, (_, i) => `<i style="--i:${i};background-position:${(i / (FOLDS - 1)) * 100}% 50%"></i>`).join('');
    const text = plan.to === null
      ? '<small>The road goes on</small><strong>The next chapter is still being built</strong>'
      : `<small>${opens ? `Chapter ${opens.id} · ${opens.name}` : `Level ${info.from} complete`}</small><strong>Level ${plan.to} · <span></span></strong>`;
    el.innerHTML = `
      <div class="jm-stage" style="width:${MAP.w}px;height:${MAP.h}px">
        <img src="${this.art('journey-land.jpg')}" alt="" draggable="false">
        ${mist}
        <svg viewBox="0 0 ${MAP.w} ${MAP.h}"></svg>
        ${marks}
        <div class="jm-token"><div><img src="${this.art(`portraits/${info.character}.jpg`)}" alt="" draggable="false"></div></div>
      </div>
      ${opens && info.art ? `<div class="jm-page" style="--art:url('${info.art}')"><div class="jm-folds">${strip}</div><div class="jm-title"><small>Chapter ${opens.id}</small><strong>${opens.name}</strong></div></div>` : ''}
      <div class="jm-card" aria-live="polite">${text}</div>
      <div class="jm-skip">Tap to continue</div>`;
    const name = el.querySelector('.jm-card strong span');
    if (name) name.textContent = info.toName ?? '';
    const svg = el.querySelector('svg')!;
    for (const [cls, d] of [['jm-road', walked], ['jm-ahead', goal], ['jm-leg', goal]]) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', cls);
      p.setAttribute('d', d || 'M 0 0');
      svg.append(p);
    }
    return el;
  }
}
