import { afterEach, describe, expect, it } from 'vitest';
import { Guide, placeSparks } from '../src/open/guide';
import { SOLIDS, groundAt, setAge, solidAt, useLand } from '../src/open/land';
import type { OpenSim } from '../src/open/OpenSim';
import { WAKING_GROVE_STORY } from '../src/open/levels/wakingGrove';
import { FOREST_GATE_STORY } from '../src/open/levels/forestGate';
import { THORNWOOD_STORY } from '../src/open/levels/thornwood';
import { HEARTWOOD_STORY } from '../src/open/levels/heartwood';
import { newOpenSave } from '../src/open/save';

const STORIES = [WAKING_GROVE_STORY, FOREST_GATE_STORY, THORNWOOD_STORY, HEARTWOOD_STORY];
afterEach(() => setAge('present'));

describe.each(STORIES.map((s) => [s.level.name, s] as const))('the way through %s', (_, story) => {
  const fresh = (): [OpenSim, Guide] => { useLand(story.plan); const sim = story.sim(); sim.load(newOpenSave()); const g = new Guide(story.brief, story.goal); g.begin(sim); return [sim, g]; };

  it('says in one short sentence why he is here, and names every step', () => {
    expect(story.brief.why.length).toBeLessThanOrEqual(110);
    expect(story.brief.steps.length).toBeGreaterThanOrEqual(5);
    for (const s of story.brief.steps) expect(s.name.length).toBeLessThanOrEqual(32);
  });

  it('starts at the first step with a task and a place to go', () => {
    const [, g] = fresh();
    expect(g.at).toBe(0);
    expect(g.goal.text).not.toBe('');
    expect(g.goal.at).not.toBeNull();
    expect(g.trail).toBeGreaterThan(0);
  });

  it('hangs its lights where he can reach them: over ground of one age, or over a gap a fold or a leap crosses, never inside stone', () => {
    fresh();
    const lights = placeSparks(story.brief.sparks);
    expect(lights.length).toBeGreaterThanOrEqual(28);
    for (const l of lights) {
      let free = false;
      for (const age of ['present', 'past'] as const) { setAge(age); if (!solidAt('aetheria', l.x, l.y, l.z)) free = true; }
      expect(free, `light at ${l.x.toFixed(1)}, ${l.z.toFixed(1)}`).toBe(true);
      expect(l.y).toBeGreaterThan(-1.5);
    }
    expect(SOLIDS.length).toBeGreaterThan(0);
  });

  it('never points into a hole', () => {
    const [sim] = fresh();
    for (let z = 66; z > -70; z -= 3) for (const x of [-14, 0, 12]) for (const era of ['present', 'past'] as const) {
      sim.pos = { x, y: Math.max(0, groundAt('aetheria', x, z)), z }; sim.era = era;
      const at = story.goal(sim).at;
      if (!at) continue;
      let top = -99;
      for (const age of ['present', 'past'] as const) { setAge(age); top = Math.max(top, groundAt('aetheria', at.x, at.z)); }
      expect(top, `goal "${story.goal(sim).text}" at ${at.x}, ${at.z}`).toBeGreaterThan(-3);
    }
  });
});

describe('the guide', () => {
  const start = (): [OpenSim, Guide] => { useLand(WAKING_GROVE_STORY.plan); const sim = WAKING_GROVE_STORY.sim(); sim.load(newOpenSave()); const g = new Guide(WAKING_GROVE_STORY.brief, WAKING_GROVE_STORY.goal); g.begin(sim); return [sim, g]; };

  it('celebrates a step once, and not again after going back', () => {
    const [sim, g] = start();
    (sim.save.goals as string[]).push('core');
    expect(g.update(0.02, sim).filter((e) => e.type === 'step')).toEqual([{ type: 'step', name: 'The Time Core is yours' }]);
    sim.pos = { x: 0, y: 0, z: 5 };
    expect(g.update(0.02, sim).some((e) => e.type === 'step')).toBe(true);
    sim.pos = { x: 0, y: 0, z: 30 }; g.update(0.02, sim); expect(g.at).toBe(1);
    sim.pos = { x: 0, y: 0, z: 5 };
    expect(g.update(0.02, sim).some((e) => e.type === 'step')).toBe(false);
  });

  it('lays the trail again when he gets no nearer for a while', () => {
    const [sim, g] = start();
    for (let i = 0; i < 70; i++) g.update(0.1, sim);
    expect(g.trail).toBe(0);
    for (let i = 0; i < 25; i++) g.update(0.1, sim);
    expect(g.trail).toBeGreaterThan(0);
  });

  it('names the button only beside the task, with its key at a desk', () => {
    const [sim, g] = start();
    (sim.save.goals as string[]).push('core');
    sim.pos = { x: 0, y: 0, z: 40 };
    for (let i = 0; i < 40; i++) g.update(0.1, sim);
    expect(g.helping).toBe(false); expect(g.help(String)).toBe('');
    sim.pos = { x: 0, y: 0, z: 18 };
    for (let i = 0; i < 20; i++) g.update(0.1, sim);
    expect(g.helping).toBe(true);
    expect(g.goal.press).toBe('timeShift');
    expect(g.help(() => 'Time Shift (T)')).toBe('Go back to when it was open: Time Shift (T)');
  });

  it('picks up a light once, in a rising row, and remembers it', () => {
    const [sim, g] = start(), rows: number[] = [];
    for (let z = 58; z > 35; z -= 0.4) { sim.pos = { x: 0, y: groundAt('aetheria', 0, z), z }; for (const e of g.update(0.05, sim)) if (e.type === 'spark') rows.push(e.row); }
    expect(rows).toEqual([0, 1, 2, 3, 4, 5]);
    const again = new Guide(WAKING_GROVE_STORY.brief, WAKING_GROVE_STORY.goal);
    again.begin(sim, [...g.taken, 999]);
    expect(again.taken.size).toBe(6);
  });
});
