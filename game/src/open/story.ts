import type { CharacterId } from '../config/characters';
import type { LevelDef } from '../levels/LevelData';
import type { LandPlan, V3 } from './land';
import type { OpenSim } from './OpenSim';
import type { OpenView } from './OpenView';

export interface StoryFrame { time: number; past: boolean; calm: boolean; sight: number }
/** What a rebuilt level brings: its land, rules, scenery and words. The loop, the camera and the controls are shared. */
export interface OpenStory {
  plan: LandPlan;
  level: LevelDef;
  /** Its own save slot while the old level is still in the campaign. */
  slot: string;
  /** What a save may contain as done. */
  flags: readonly string[];
  places: Record<string, string>;
  /** Companions whose models must be loaded. */
  cast?: readonly CharacterId[];
  sim(): OpenSim;
  /** Builds the scenery that belongs to this level alone, and returns what happens to it every frame. */
  build(v: OpenView): (sim: OpenSim, f: StoryFrame) => void;
  goal(sim: OpenSim): { text: string; at: V3 | null };
  /** Hints, each shown once. */
  teach(sim: OpenSim, say: (id: string, touch: string, keys?: string, seconds?: number) => void): void;
  /** Words for something that was just done or found. */
  said(id: string): { title: string; text: string } | null;
}
