import type { Brief } from './guide';
import { GOALS, SKY_LIGHTS, UNDER_GOAL } from './land';

/** The open test place, told as one task after another. */
export const OPEN_PLACE_BRIEF: Brief = {
  why: 'Three lights have gone out in this land. Wake them, rise into the sky, and fly through the torn gate.',
  end: { x: 0, y: 0, z: -46 }, patience: 4,
  steps: [
    ...GOALS.map((_, i) => ({ name: `Light ${i + 1} of ${GOALS.length} is awake`, done: (s: { save: { goals: unknown[] } }) => s.save.goals.length > i })),
    ...SKY_LIGHTS.map((_, i) => ({ name: `Sky light ${i + 1} of ${SKY_LIGHTS.length}`, done: (s: { save: { lights: unknown[] } }) => s.save.lights.length > i })),
    { name: 'Into the Underfold', done: (s) => s.world === 'underfold' && UNDER_GOAL.z < 0 },
    { name: 'The last light', done: (s) => s.save.done },
  ],
  sparks: [
    { from: [0, 39], to: [0, 13], n: 9 }, { from: [-13, -1], to: [-27, -2], n: 5 }, { from: [0, -14], to: [0, -30], n: 6 }, { from: [13, 2], to: [30, 5], n: 6 },
  ],
};
