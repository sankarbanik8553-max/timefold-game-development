import type { CharacterId } from '../config/characters';
import type { LevelDef } from '../levels/LevelData';
import type { Brief, Goal } from './guide';
import type { LandPlan } from './land';
import type { OpenSim } from './OpenSim';
import type { OpenView } from './OpenView';

export interface StoryFrame { time: number; past: boolean; calm: boolean; sight: number }
/** What a rebuilt level brings: its land, rules, scenery and words. The loop, the camera and the controls are shared. */
export interface OpenStory {
  plan: LandPlan;
  level: LevelDef;
  /** Where the run in progress is kept; what is won goes into the game's own save. */
  slot: string;
  /** What a save may contain as done. */
  flags: readonly string[];
  places: Record<string, string>;
  /** Companions whose models must be loaded. */
  cast?: readonly CharacterId[];
  sim(): OpenSim;
  /** Builds the scenery that belongs to this level alone, and returns what happens to it every frame. */
  build(v: OpenView): (sim: OpenSim, f: StoryFrame) => void;
  /** Why he is here, the steps and the lights along the way. */
  brief: Brief;
  goal(sim: OpenSim): Goal;
  /** Hints, each shown once. */
  teach(sim: OpenSim, say: (id: string, touch: string, keys?: string, seconds?: number) => void): void;
  /** Which find lies in which hidden place of the level. */
  secrets: Record<string, string>;
  /** Words for something that was just done or found. */
  said(id: string): { title: string; text: string } | null;
}
