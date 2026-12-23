/** The game's star missions and ranks (game/src/progression/missions.ts); a test keeps the two the same. */
export type StarId = 'explorer' | 'unbroken' | 'racer';
export const MISSIONS: readonly { id: StarId; name: string; text: string }[] = [
  { id: 'explorer', name: 'Explorer', text: 'Find everything hidden in the level.' },
  { id: 'unbroken', name: 'Unbroken', text: 'Finish from the start without being pulled back.' },
  { id: 'racer', name: 'Outrun yourself', text: 'Finish faster than your Past Self.' },
];
export const RANKS: readonly { stars: number; name: string }[] = [
  { stars: 0, name: 'Wanderer' },
  { stars: 4, name: 'Trailfinder' },
  { stars: 10, name: 'Timekeeper' },
  { stars: 16, name: 'Echo Knight' },
  { stars: 22, name: 'Chronarch' },
];
export interface LevelRecord { best: number | null; stars: StarId[] }

export const starCount = (records: Record<string, LevelRecord>): number => Object.values(records).reduce((n, r) => n + r.stars.length, 0);
export function rank(stars: number): { name: string; next: { stars: number; name: string } | null } {
  const i = RANKS.filter((r) => stars >= r.stars).length - 1;
  return { name: RANKS[i].name, next: RANKS[i + 1] ?? null };
}
/** 83.44 → "1:23.4", cut like a stopwatch so a time is never shown as better or worse than it was by rounding up a minute. */
export function clock(seconds: number): string {
  const t = Math.floor(seconds * 10 + 1e-6);
  return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
}
