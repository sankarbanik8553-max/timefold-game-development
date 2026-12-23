import { useEffect, useState } from 'react';
import type { GameSaveView } from '../game/gameSave';
import { BUILT_GAME_LEVELS, playTarget } from '../game/gameSave';

/**
 * The player's profile: a name and a picture they choose, kept on this device only (no account).
 * Everything else on the profile is read from the game's save, never invented.
 */
export interface Profile { name: string; avatar: string }

const KEY = 'timefold:profile';
export const NAME_MAX = 14;
export const DEFAULT_PROFILE: Profile = { name: 'Explorer', avatar: 'aaron' };

/** Visible characters only, single spaces, at most NAME_MAX characters; empty falls back to the default. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_PROFILE.name;
  const s = raw.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, NAME_MAX).join('').trim() || DEFAULT_PROFILE.name;
}

export function parseProfile(raw: string | null): Profile {
  try {
    const p = JSON.parse(raw ?? '') as Partial<Profile> | null;
    return { name: cleanName(p?.name), avatar: typeof p?.avatar === 'string' ? p.avatar : DEFAULT_PROFILE.avatar };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

function read(): Profile {
  try { return parseProfile(localStorage.getItem(KEY)); } catch { return { ...DEFAULT_PROFILE }; }
}

let current: Profile | null = null;
const subs = new Set<(p: Profile) => void>();

/** Saves a change; false when this browser blocks storage (the change then lasts for this visit). */
export function saveProfile(patch: Partial<Profile>): boolean {
  const next = { ...(current ?? read()), ...patch };
  current = { ...next, name: cleanName(next.name) };
  for (const s of subs) s(current);
  try { localStorage.setItem(KEY, JSON.stringify(current)); return true; } catch { return false; }
}

export function useProfile(): Profile {
  const [p, setP] = useState<Profile>(() => (current ??= read()));
  useEffect(() => { subs.add(setP); return () => { subs.delete(setP); }; }, []);
  return p;
}

/** How far the player is through the levels that exist today. */
export function journey(view: GameSaveView): { level: number; done: number; built: number } {
  const done = BUILT_GAME_LEVELS.filter((l) => view.completedLevels.includes(l.number)).length;
  return { level: playTarget(view).level, done, built: BUILT_GAME_LEVELS.length };
}
