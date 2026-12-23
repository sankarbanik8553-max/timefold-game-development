import { showLeaving } from '../boot/bootScreen';
import { AUTOSTART_KEY, canPlayLevel, type GameSaveView, type PlayTarget } from './gameSave';

/** Where the game build is served from, next to the website (filled by `npm run game:sync`). */
export const GAME_ENTRY = 'game/index.html';

/** Tells the game it was opened from the lobby, so its menu offers "Back to Lobby" (game/src/platform/native.ts). */
const FROM_LOBBY_KEY = 'timefold:from-lobby';

let available: Promise<boolean> | null = null;

/** Is the game build present on this host? Checked once per page load. */
export function gameAvailable(): Promise<boolean> {
  available ??= fetch(GAME_ENTRY, { method: 'GET', cache: 'no-store' })
    .then(async (r) => r.ok && /id=["']game["']/.test(await r.text()))
    .catch(() => false);
  return available;
}

export type LaunchResult = { ok: true } | { ok: false; reason: 'missing' | 'locked' };

/**
 * Opens the game on a level. The game's own start-up (src/core/Game.ts autoStart) reads the hand-off
 * from sessionStorage and starts straight away — resuming the saved checkpoint when mode is `resume`.
 */
export async function launchGame(target: PlayTarget, view: GameSaveView): Promise<LaunchResult> {
  if (!canPlayLevel(target.level, view)) return { ok: false, reason: 'locked' };
  if (!(await gameAvailable())) return { ok: false, reason: 'missing' };
  try {
    sessionStorage.setItem(FROM_LOBBY_KEY, '1');
    sessionStorage.setItem(AUTOSTART_KEY, JSON.stringify({ level: target.level, mode: target.mode }));
  } catch {
    /* storage blocked: the game opens on its own menu, where Continue does the same */
  }
  showLeaving(`Opening Level ${target.level}`);
  location.href = `${GAME_ENTRY}?level=${target.level}`;
  return { ok: true };
}

export const LAUNCH_ERROR: Record<'missing' | 'locked', string> = {
  missing: 'The game build is not included with this copy of the website, so it cannot be started from here.',
  locked: 'That level is locked. Finish the level before it first.',
};
