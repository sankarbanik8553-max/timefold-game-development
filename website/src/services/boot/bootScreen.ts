/**
 * The opening screen (#boot in index.html). Its markup and styles are in the page itself, so it is up
 * before any script. It shows only real progress, never goes backwards, and always ends: with the
 * lobby, or with a message and a Retry button.
 */
import { LOBBY_TIPS } from '../../data/tips';

const root = () => document.getElementById('boot');
const part = (cls: string) => root()?.querySelector<HTMLElement>(`.${cls}`) ?? null;

let shown = 0;
let open = true;
let tipTimer = 0;
let stall = 0;
let waiting = false;
const STALL_MS = 20_000;
const BEGUN = 'timefold:begun';

/** A looping clip behind the title. None yet: the picture's layers move instead (see #boot in index.html). */
const TITLE_VIDEO: string | null = null;

export const bootOpen = (): boolean => open && !!root();

/** Share of the bar each stage ends at. The hero's model is nearly all of the download. */
export const STAGE = { script: 0.12, save: 0.18, scene: 0.32, model: 0.96 } as const;

export function setBoot(fraction: number, label: string): void {
  if (!open || waiting) return;
  // Nothing has moved for a while (weak signal): open the lobby anyway, its buttons work without the 3D hero.
  clearTimeout(stall);
  stall = window.setTimeout(bootReady, STALL_MS);
  shown = Math.max(shown, Math.min(1, fraction));
  const pct = Math.floor(shown * 100);
  part('bt-fill')?.style.setProperty('transform', `scaleX(${shown})`);
  part('bt-bar')?.setAttribute('aria-valuenow', String(pct));
  const l = part('bt-label'), p = part('bt-pct');
  if (l) l.textContent = label;
  if (p) p.textContent = `${pct}%`;
}

export function startTips(): void {
  const el = part('bt-tip');
  if (!el || tipTimer) return;
  let i = Math.floor(Math.random() * LOBBY_TIPS.length);
  const next = () => { el.textContent = LOBBY_TIPS[i++ % LOBBY_TIPS.length]; };
  next();
  tipTimer = window.setInterval(next, 6000);
}

const begunBefore = (): boolean => { try { return sessionStorage.getItem(BEGUN) === '1'; } catch { return false; } };

/** Everything is loaded. The first time the app opens it waits for a tap; coming back from a level it does not. */
export function bootReady(): void {
  const el = root();
  if (!open || waiting || !el) return;
  setBoot(1, 'Ready');
  clearTimeout(stall);
  if (begunBefore()) { finishBoot(); return; }
  waiting = true;
  el.classList.add('ready');
  const begin = part('bt-begin') as HTMLButtonElement | null;
  if (begin) { begin.hidden = false; begin.focus({ preventScroll: true }); }
  if (TITLE_VIDEO && !matchMedia('(prefers-reduced-motion: reduce)').matches) playVideo(el, TITLE_VIDEO);
  el.addEventListener('click', () => {
    try { sessionStorage.setItem(BEGUN, '1'); } catch { /* storage blocked: the title shows again next time */ }
    waiting = false;
    finishBoot();
  }, { once: true });
}

/** The clip fades in only once it really plays, so a slow or refused video never leaves a hole. */
function playVideo(el: HTMLElement, src: string): void {
  const v = document.createElement('video');
  Object.assign(v, { src, muted: true, loop: true, playsInline: true });
  v.className = 'bt-video';
  v.addEventListener('playing', () => v.classList.add('on'), { once: true });
  el.querySelector('.bt-art')?.append(v);
  void v.play().catch(() => v.remove());
}

/** Fade out to whatever is underneath. Safe to call more than once. */
export function finishBoot(): void {
  const el = root();
  if (!open || !el) return;
  setBoot(1, 'Ready');
  clearTimeout(stall);
  open = false;
  clearInterval(tipTimer);
  tipTimer = 0;
  el.classList.add('done');
  setTimeout(() => { if (!open) { el.hidden = true; el.querySelector('video')?.remove(); } }, 500);
}

/** Cover the lobby while the page changes to the game, whose own loading screen shows the same picture. */
export function showLeaving(label: string): void {
  const el = root();
  if (!el) return;
  open = true;
  shown = 0;
  el.hidden = false;
  el.classList.remove('done', 'ready');
  part('bt-begin')?.setAttribute('hidden', '');
  el.classList.add('leaving');
  const l = part('bt-label');
  if (l) l.textContent = label;
  startTips();
}

/** Back button from the game: browsers may restore this page exactly as it was left, still covered. */
export function bindReturn(): void {
  addEventListener('pageshow', (e) => { if (e.persisted) finishBoot(); });
}
