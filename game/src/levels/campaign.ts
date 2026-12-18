import type { LevelDef } from './LevelData';
import { WAKING_GROVE } from './data/wakingGrove';
import { FOREST_GATE } from './data/forestGatePrototype';
import { THORNWOOD } from './data/thornwood';
import { HEARTWOOD } from './data/heartwood';
import { DROWNED_CAUSEWAY } from './data/drownedCauseway';
import { STILLWATER_VAULT } from './data/stillwaterVault';

/**
 * The campaign levels that are built: Chapter 1 (Levels 1–4, Milestone 4) and
 * Chapter 2 (Levels 5–6, Milestone 5). The other levels of spec §11 are not
 * built yet; the level select shows them as "in development" and never lets
 * them be played.
 */
export const CAMPAIGN_LEVELS: readonly LevelDef[] = [
  WAKING_GROVE, FOREST_GATE, THORNWOOD, HEARTWOOD,
  DROWNED_CAUSEWAY, STILLWATER_VAULT,
];

export function campaignLevel(n: number): LevelDef | undefined {
  return CAMPAIGN_LEVELS.find((d) => d.number === n);
}

/** Session hand-off for "start this level" across a page navigation. */
export interface AutoStart {
  level: number | 'trials';
  mode: 'new' | 'resume' | 'play';
}
export const AUTOSTART_KEY = 'timefold:autostart';
