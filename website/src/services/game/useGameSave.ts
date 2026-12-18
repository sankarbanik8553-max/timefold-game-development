import { useEffect, useState } from 'react';
import { NO_SAVE, readGameSave, type GameSaveView } from './gameSave';

/** One shared copy of the game save, re-read when the player comes back from the game tab. */
let current: GameSaveView | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<(v: GameSaveView) => void>();

export function refreshGameSave(): Promise<void> {
  loading ??= readGameSave().then((v) => {
    current = v;
    loading = null;
    for (const s of subs) s(v);
  });
  return loading;
}

export function setGameSave(v: GameSaveView): void {
  current = v;
  for (const s of subs) s(v);
}

let listening = false;
function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const again = () => { if (!document.hidden) void refreshGameSave(); };
  window.addEventListener('focus', again);
  window.addEventListener('pageshow', again);
  document.addEventListener('visibilitychange', again);
}

/** `ready` is false until the save has been read once (the view is then a new player's). */
export function useGameSave(): { view: GameSaveView; ready: boolean } {
  const [view, setView] = useState<GameSaveView | null>(current);
  useEffect(() => {
    subs.add(setView);
    listen();
    if (!current) void refreshGameSave();
    return () => { subs.delete(setView); };
  }, []);
  return { view: view ?? NO_SAVE, ready: view !== null };
}

/** Completed levels from the game's save, for level states on the map and chapter screens. */
export function useProgress(): { completed: number[] } {
  const { view } = useGameSave();
  return { completed: view.completedLevels };
}
