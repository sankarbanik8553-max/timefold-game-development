import type { LevelDef } from './LevelData';
import { WAKING_GROVE } from './data/wakingGrove';
import { FOREST_GATE } from './data/forestGatePrototype';
import { THORNWOOD } from './data/thornwood';
import { HEARTWOOD } from './data/heartwood';
import { ROOTWAY } from './data/rootway';
import { DROWNED_CAUSEWAY } from './data/drownedCauseway';
import { STILLWATER_VAULT } from './data/stillwaterVault';
import { SUNKEN_LIBRARY } from './data/sunkenLibrary';
import { PRISM_ROAD } from './data/prismRoad';
import { STILLPOINT } from './data/stillpointLaboratory';
import { GEAR_STREET } from './data/gearStreet';
import { WORKSHOP } from './data/workshop';
import { WARDENS_WORKS } from './data/wardensWorks';
import { ANSWERING_DARK } from './data/answeringDark';
import { MEMORY_WELL } from './data/memoryWell';
import { CRYSTAL_CATHEDRAL } from './data/crystalCathedral';
import { LOST_SETTLEMENT } from './data/lostSettlement';
import { MEMORY_LABYRINTH } from './data/memoryLabyrinth';
import { SHATTERED_OBSERVATORY } from './data/shatteredObservatory';
import { HEART_OF_ECHOES } from './data/heartOfEchoes';
import { GUARDIAN_OF_THE_CAVERNS } from './data/guardianOfTheCaverns';
import { ASCENDING_FRONTIER } from './data/ascendingFrontier';
import { FROZEN_TIMELINE } from './data/frozenTimeline';

/**
 * The campaign levels that are built, in the order of LEVEL_ORDER (config/levels.ts). The other levels are
 * shown as "in development" and can never be played.
 */
export const CAMPAIGN_LEVELS: readonly LevelDef[] = [
  WAKING_GROVE, FOREST_GATE, THORNWOOD, HEARTWOOD, ROOTWAY,
  DROWNED_CAUSEWAY, STILLWATER_VAULT, SUNKEN_LIBRARY,
  PRISM_ROAD, STILLPOINT,
  GEAR_STREET, WORKSHOP, WARDENS_WORKS,
  ANSWERING_DARK, MEMORY_WELL, CRYSTAL_CATHEDRAL, LOST_SETTLEMENT,
  MEMORY_LABYRINTH, SHATTERED_OBSERVATORY, HEART_OF_ECHOES, GUARDIAN_OF_THE_CAVERNS,
  ASCENDING_FRONTIER, FROZEN_TIMELINE,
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
