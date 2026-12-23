/**
 * The opening screen (#boot in index.html). Its markup and styles are in the page itself, so it is up
 * before any script. It shows only real progress, never goes backwards, and always ends: with the
 * lobby, or with a message and a Retry button.
 */
import { setMusicReady } from '../audio/lobbyMusic';
import { LOBBY_TIPS } from '../../data/tips';
import { soundOn } from '../audio/sfx';

const root = () => document.getElementById('boot');
const part = (cls: string) => root()?.querySelector<HTMLElement>(`.${cls}`) ?? null;

let shown = 0;
let open = true;
let tipTimer = 0;
let stall = 0;
let waiting = false;
const STALL_MS = 20_000;
const BEGUN = 'timefold:begun';

/**
 * The title animation, shown the first time per visit (made by scripts/make-title.py). Loading shows the title
 * picture. When everything is ready the intro plays once: Aaron glides in, breaks the Time Stone with a fist and
 * lands in the title picture. The second clip carries on from there, Aaron and the stones floating, until the
 * player taps. If a clip cannot play, the title picture's own layers move instead.
 */
const INTRO = 'ui/loading/title-intro.webm';
const LOOP = 'ui/loading/title-loop.webm';
let intro: HTMLVideoElement | null = null;
let loop: HTMLVideoElement | null = null;
/** The entrance's sound, a file of its own because it rings on into the second clip. The app may play it at once; browsers may refuse before a tap. */
let sound: HTMLAudioElement | null = null;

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
  playTitle(el);
  el.addEventListener('click', () => {
    try { sessionStorage.setItem(BEGUN, '1'); } catch { /* storage blocked: the title shows again next time */ }
    waiting = false;
    finishBoot();
  }, { once: true });
}

/** Starts fetching both clips early, so the intro starts the moment loading is done. */
export function prepareTitle(): void {
  const art = begunBefore() || matchMedia('(prefers-reduced-motion: reduce)').matches ? null : part('bt-art');
  if (!art || intro) return;
  const clip = (src: string, repeat: boolean) => {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: repeat, playsInline: true, preload: 'auto', src, className: 'bt-video' });
    // Shown only once it really plays, so a slow or refused clip never leaves a hole.
    v.addEventListener('playing', () => v.classList.add('on'), { once: true });
    art.append(v);
    return v;
  };
  intro = clip(INTRO, false);
  loop = clip(LOOP, true);
  if (soundOn()) { sound = new Audio('audio/title.mp3'); sound.preload = 'auto'; }
}

/** Starts the sound together with the picture. */
function playTitleSound(video: HTMLVideoElement): void {
  const a = sound;
  if (!a) return;
  a.currentTime = video.currentTime;
  void a.play().then(() => {
    // Starting took a moment: catch up with the picture.
    if (!video.ended && Math.abs(a.currentTime - video.currentTime) > 0.06) a.currentTime = video.currentTime;
  }).catch(() => { sound = null; });
}

/** Leaving the title or the app: fade away instead of cutting off. */
function stopTitleSound(): void {
  const a = sound;
  sound = null;
  if (!a || a.paused) return;
  const t = window.setInterval(() => {
    if (a.volume > 0.1) a.volume -= 0.1; else { a.pause(); clearInterval(t); }
  }, 40);
}

function playTitle(el: HTMLElement): void {
  prepareTitle();
  const first = intro, second = loop;
  if (!first || !second) return;
  let done = false;
  el.classList.add('intro');
  /** The title picture is on screen (or has to be): bring in the logo and "Tap to begin". */
  const title = () => {
    if (done) return;
    done = true;
    clearTimeout(late);
    el.classList.remove('intro');
    void second.play().catch(() => second.remove());
  };
  const skip = () => { if (!done) { stopTitleSound(); first.remove(); title(); } };
  const late = window.setTimeout(skip, 5000); // the clip has not started: do not keep the player waiting
  first.addEventListener('playing', () => { clearTimeout(late); if (open) playTitleSound(first); }, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopTitleSound(); });
  first.addEventListener('ended', title, { once: true });
  first.addEventListener('error', skip, { once: true });
  void first.play().catch(skip);
}

/** Fade out to whatever is underneath. Safe to call more than once. */
export function finishBoot(): void {
  const el = root();
  if (!open || !el) return;
  setBoot(1, 'Ready');
  clearTimeout(stall);
  open = false;
  stopTitleSound();
  setMusicReady(true);
  clearInterval(tipTimer);
  tipTimer = 0;
  el.classList.add('done');
  setTimeout(() => { if (!open) { el.hidden = true; el.classList.remove('intro'); el.querySelectorAll('.bt-video').forEach((n) => n.remove()); } }, 500);
}

/** Cover the lobby while the page changes to the game, whose own loading screen shows the same picture. */
export function showLeaving(label: string): void {
  const el = root();
  if (!el) return;
  open = true;
  shown = 0;
  setMusicReady(false);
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
