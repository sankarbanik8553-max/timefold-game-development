/**
 * The four story bosses, so chapters, docs and tests agree on where they belong. The Warden is
 * built (Level 11; its fight is data in src/bosses/GuardianConfig.ts). The others are only
 * reserved: nothing spawns them, and the HUD's boss readout appears only for a boss that exists.
 */
export interface BossEntry {
  id: string;
  name: string;
  chapter: number;
  implemented: boolean;
}

export const BOSSES: readonly BossEntry[] = [
  { id: 'warden', name: 'Warden', chapter: 4, implemented: true },
  { id: 'echoGuardian', name: 'Echo Guardian', chapter: 5, implemented: false },
  { id: 'collapsedCore', name: 'Collapsed Core', chapter: 7, implemented: false },
  { id: 'keeper', name: 'The Keeper', chapter: 8, implemented: false },
];

export function bossForChapter(chapter: number): BossEntry | undefined {
  return BOSSES.find((b) => b.chapter === chapter);
}
