import type { RoadDef } from '../road';

/**
 * The road at the end of each level. Every level's is longer than the one before, and from
 * Level 3 on it is held by enemies. With the fights already in the levels (encounters.ts) that
 * makes 5 enemies in Levels 3 and 4, then 7, 8, 9 and 10.
 */
const walk = (w: number) => ({ kind: 'walk', w }) as const;
const gap = { kind: 'gap' } as const;
const stones = { kind: 'stones' } as const;
const mover = { kind: 'mover' } as const;
const steps = { kind: 'steps' } as const;
const past = { kind: 'bridge', in: 'past' } as const;
const present = { kind: 'bridge', in: 'present' } as const;

export const ROADS = {
  l1: {
    level: 1, levelId: 'ch1-waking-grove', at: 87.3, top: 3.6, look: 'forest',
    pieces: [walk(8), gap, walk(6), steps, stones, walk(8), gap, walk(8)],
  },
  l2: {
    level: 2, levelId: 'proto-forest-gate', at: 97.3, top: 3.6, look: 'forest',
    pieces: [walk(8), stones, steps, past, walk(8), mover, gap, walk(8)],
  },
  l3: {
    level: 3, levelId: 'ch1-thornwood', at: 93.3, top: 0, look: 'forest',
    pieces: [
      walk(8), gap, steps,
      { kind: 'fight', id: 'l3-old-road', name: 'The Old Road', objective: 'Clear the road', enemies: ['shadowling', 'shadowling', 'shadowling'], together: 2 },
      stones, present, walk(9),
    ],
  },
  l4: {
    level: 4, levelId: 'ch1-heartwood', at: 115.4, top: 0, look: 'forest',
    pieces: [
      walk(7), stones,
      { kind: 'fight', id: 'l4-bramble-road', name: 'The Bramble Road', objective: 'Break through', enemies: ['shadowling', 'thornCrawler', 'shadowling'], together: 3 },
      mover, steps, gap, past, walk(9),
    ],
  },
  l5: {
    level: 5, levelId: 'ch2-drowned-causeway', at: 97.4, top: 0, look: 'ruins',
    pieces: [
      walk(6), gap,
      { kind: 'fight', id: 'l5-sunken-street', name: 'The Sunken Street', objective: 'Clear the street', enemies: ['shadowling', 'thornCrawler', 'shadowling'], together: 3 },
      mover, steps,
      { kind: 'fight', id: 'l5-tide-gate', name: 'The Tide Gate', objective: 'Win the gate', enemies: ['echoWisp', 'shadowling'], together: 2 },
      stones, past, walk(9),
    ],
  },
  l6: {
    level: 6, levelId: 'ch2-stillwater-vault', at: 92.45, top: 0, look: 'ruins',
    pieces: [
      walk(6), stones,
      { kind: 'fight', id: 'l6-lower-hall', name: 'The Lower Hall', objective: 'Clear the hall', enemies: ['shadowling', 'thornCrawler', 'echoWisp'], together: 3 },
      steps, present,
      { kind: 'fight', id: 'l6-spear-road', name: 'The Road to the Spear', objective: 'Reach the Time Spear', enemies: ['echoWisp', 'shadowling', 'shadowling'], together: 3 },
      mover, gap, walk(17),
    ],
  },
  l7: {
    level: 7, levelId: 'ch3-prism-road', at: 101.3, top: 0, look: 'canyon',
    pieces: [
      walk(6), gap,
      { kind: 'fight', id: 'l7-glass-pass', name: 'The Glass Pass', objective: 'Take the pass', enemies: ['shadowling', 'shadowling', 'echoWisp'], together: 3 },
      stones, mover, steps,
      { kind: 'fight', id: 'l7-caravan-end', name: 'The Caravan\'s End', objective: 'Clear the road', enemies: ['thornCrawler', 'shadowling', 'echoWisp'], together: 3 },
      past, gap, stones, walk(9),
    ],
  },
  l8: {
    level: 8, levelId: 'ch3-stillpoint', at: 139.8, top: 0, look: 'canyon',
    pieces: [
      walk(6), mover,
      {
        kind: 'fight', id: 'l8-crystal-yard', name: 'The Crystal Yard', objective: 'Clear the yard', enemies: ['shadowling', 'crystalStalker', 'shadowling', 'echoWisp'], together: 3,
      },
      present, stones, steps,
      {
        kind: 'fight', id: 'l8-iron-gate', name: 'The Iron Gate', objective: 'Break the last guard', enemies: ['thornCrawler', 'chronariDrone', 'crystalStalker', 'shadowling'], together: 3, post: true,
      },
      gap, mover, stones, walk(10),
    ],
  },
} satisfies Record<string, RoadDef>;
