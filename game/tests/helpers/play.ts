import { CAMPAIGN_LEVELS } from '../../src/levels/campaign';
import type { LevelDef } from '../../src/levels/LevelData';
import type { MechEvent } from '../../src/levels/Mechanisms';
import { Sim } from './sim';

/** Small moves shared by the level playthroughs from Level 14 on. */
export async function sim(def: LevelDef): Promise<Sim> {
  const s = await Sim.create(def);
  s.level.mech.restore({ used: [], solved: [] });
  s.level.mech.platforms.reset();
  s.level.mech.takePending();
  s.echo.unlocked = true;
  return s;
}
export function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + 0.82);
  s.step(30);
}
export const types = (ev: MechEvent[]) => ev.map((e) => e.type);
export function shift(s: Sim): void {
  for (let i = 0; i < 200; i++) {
    if (s.shift().ok) return;
    s.step();
  }
  throw new Error('Time Shift never became possible');
}
/** Echo Sight on, also when it is still resting from the last time. */
export function look(s: Sim): void {
  for (let i = 0; i < 1200; i++) {
    if (s.echo.active) { s.step(15); return; }
    s.echo.toggle();
    s.step();
  }
  throw new Error('Echo Sight never became ready');
}

export const levelById = (id: string): LevelDef => CAMPAIGN_LEVELS.find((l) => l.id === id)!;
