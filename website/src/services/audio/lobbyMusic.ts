/**
 * The lobby's own music (the levels have theirs, inside the game). Two players take turns and
 * cross-fade, so the loop has no gap. It starts when the opening screen is gone and stops when
 * the player leaves for the game or the page is hidden. Sound and volume are the player's settings.
 */
const FILE = 'audio/lobby-theme.mp3';
/** Seconds the end of one pass overlaps the start of the next. */
const OVERLAP = 4;
/** The music sits under menu sounds and voices. */
const LEVEL = 0.5;

let players: HTMLAudioElement[] = [];
let now = 0;
let volume = 0.7;
let allowed = false;
let ready = false;
/** 0..1, for the fade in and out of the whole music. */
let fade = 0;
let timer = 0;

const wanted = () => allowed && ready && volume > 0 && !document.hidden;

function tick(): void {
  fade = Math.max(0, Math.min(1, fade + (wanted() ? 0.05 : -0.12)));
  const a = players[now];
  const left = a.duration - a.currentTime;
  if (left < OVERLAP && wanted()) {
    now = 1 - now;
    players[now].currentTime = 0;
    void players[now].play().catch(() => {});
  }
  for (const p of players) {
    const edge = Math.min(1, p.currentTime / OVERLAP, Math.max(0, (p.duration || 1e9) - p.currentTime) / OVERLAP);
    p.volume = Math.max(0, Math.min(1, volume * LEVEL * fade * edge));
  }
  if (fade === 0 && !wanted()) {
    players.forEach((p) => p.pause());
    clearInterval(timer);
    timer = 0;
  }
}

function update(): void {
  if (!wanted() || timer) return;
  if (!players.length) players = [0, 1].map(() => Object.assign(new Audio(FILE), { preload: 'auto', volume: 0 }));
  // Refused until the player has touched the page: the next touch tries again.
  void players[now].play().then(() => { if (!timer) timer = window.setInterval(tick, 80); }).catch(() => {});
}

export const setMusicAllowed = (on: boolean): void => { allowed = on; update(); };
export const setMusicVolume = (v: number): void => { volume = v; update(); };
/** The lobby is on screen (true), or covered by the opening or leaving screen (false). */
export const setMusicReady = (on: boolean): void => { ready = on; update(); };
export const retryMusic = update;

document.addEventListener('visibilitychange', update);
