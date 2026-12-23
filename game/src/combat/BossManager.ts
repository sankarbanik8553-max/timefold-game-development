/**
 * Bosses (Combat Milestone 4 — not built yet). The four story bosses are reserved
 * here so chapters, docs and tests agree on where they belong. Nothing spawns them:
 * `implemented` is false for all of them, and the HUD's boss-phase readout only
 * appears for a boss that exists. (The keepers of the Time Spears are not bosses in
 * this sense: see src/bosses.)
 */
export interface BossEntry {
  id: string;
  name: string;
  chapter: number;
  implemented: false;
}

export const BOSSES: readonly BossEntry[] = [
  { id: 'warden', name: 'Warden', chapter: 4, implemented: false },
  { id: 'echoGuardian', name: 'Echo Guardian', chapter: 5, implemented: false },
  { id: 'collapsedCore', name: 'Collapsed Core', chapter: 7, implemented: false },
  { id: 'keeper', name: 'The Keeper', chapter: 8, implemented: false },
];

export function bossForChapter(chapter: number): BossEntry | undefined {
  return BOSSES.find((b) => b.chapter === chapter);
}
