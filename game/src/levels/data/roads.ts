import type { RoadDef } from '../road';

/**
 * The road at the end of each level. Every level's is longer than the one before, and from
 * Level 3 on it is held by enemies. With the fights already in the levels (encounters.ts) that
 * makes 5 enemies in Levels 3 and 4, then 7, 8, 9, 10, 11, 12 and 13.
 */
const walk = (w: number) => ({ kind: 'walk', w }) as const;
const gap = { kind: 'gap' } as const;
const stones = { kind: 'stones' } as const;
const mover = { kind: 'mover' } as const;
const steps = { kind: 'steps' } as const;
const past = { kind: 'bridge', in: 'past' } as const;
const present = { kind: 'bridge', in: 'present' } as const;

const paths = { kind: 'paths' } as const;
const walls = { kind: 'walls' } as const;
const thin = { kind: 'thin' } as const;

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
  rootway: {
    level: 4, levelId: 'ch1-rootway', at: 90, top: 0, look: 'forest',
    pieces: [
      walk(6), walls,
      { kind: 'fight', id: 'rw-oil-trail', name: 'The Oil Trail', objective: 'They follow the light, too', enemies: ['shadowling', 'shadowling', 'thornCrawler'], together: 2 },
      gap, paths, past,
      { kind: 'fight', id: 'rw-last-roots', name: 'The Last Roots', objective: 'Open the way to the lake', enemies: ['thornCrawler', 'shadowling', 'thornCrawler', 'shadowling'], together: 3 },
      walk(9),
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
  library: {
    level: 6, levelId: 'ch2-sunken-library', at: 95, top: 0, look: 'ruins',
    pieces: [
      walk(6), paths,
      { kind: 'fight', id: 'lib-overdue', name: 'Overdue', objective: 'Clear the aisle', enemies: ['shadowling', 'echoWisp', 'thornCrawler', 'shadowling'], together: 3 },
      gap, walls, present,
      { kind: 'fight', id: 'lib-last-readers', name: 'The Last Readers', objective: 'Reach the last desk', enemies: ['echoWisp', 'shadowling', 'thornCrawler', 'echoWisp', 'shadowling'], together: 3 },
      past, walk(14),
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
        kind: 'fight', id: 'l8-iron-gate', name: 'The Iron Gate', objective: 'Break the last guard', enemies: ['chronariDrone', 'thornCrawler', 'shadowling', 'crystalStalker'], together: 3, post: true,
      },
      gap, mover, stones, walk(10),
    ],
  },
  l9: {
    level: 9, levelId: 'ch4-gear-street', at: 99.6, top: 0, look: 'city',
    pieces: [
      walk(8), stones,
      {
        kind: 'fight', id: 'l9-tram-square', name: 'Tram Square', objective: 'Clear the square', enemies: ['riftHound', 'shadowling', 'chronariDrone', 'shadowling'], together: 3, bell: true,
      },
      mover, past, steps,
      {
        kind: 'fight', id: 'l9-long-market', name: 'The Long Market', objective: 'Break through', enemies: ['shadowling', 'riftHound', 'thornCrawler', 'echoWisp', 'riftHound'], together: 3, bell: true,
      },
      walk(6), gap, stones, mover, walk(10),
    ],
  },
  l10: {
    level: 10, levelId: 'ch4-workshop', at: 96, top: 0, look: 'city',
    pieces: [
      walk(7), gap,
      {
        kind: 'fight', id: 'l10-foundry-row', name: 'Foundry Row', objective: 'Clear the row', enemies: ['chronariDrone', 'shadowling', 'memoryPhantom', 'shadowling', 'chronariDrone'], together: 3, post: true,
      },
      steps, mover, present, stones,
      {
        kind: 'fight', id: 'l10-night-shift', name: 'The Night Shift', objective: 'Win the crossing', enemies: ['riftHound', 'shadowling', 'memoryPhantom', 'riftHound', 'crystalStalker'], together: 3, bell: true,
      },
      gap, stones, mover, steps, walk(10),
    ],
  },
  l11: {
    level: 11, levelId: 'ch4-wardens-works', at: 91, top: 0, look: 'city',
    pieces: [
      walk(6), stones,
      {
        kind: 'fight', id: 'l11-outer-yard', name: 'The Outer Yard', objective: 'Clear the yard', enemies: ['shadowling', 'riftHound', 'chronariDrone', 'shadowling'], together: 3, post: true,
      },
      mover, steps,
      {
        kind: 'fight', id: 'l11-boiler-hall', name: 'The Boiler Hall', objective: 'Break through', enemies: ['thornCrawler', 'memoryPhantom', 'riftHound', 'shadowling'], together: 3, bell: true,
      },
      past, gap, stones,
      {
        kind: 'fight', id: 'l11-last-guard', name: 'The Last Guard', objective: 'Reach the Warden', enemies: ['riftHound', 'crystalStalker', 'chronariDrone', 'memoryPhantom', 'shadowling'], together: 3, post: true,
      },
      steps, walk(14),
    ],
  },
  l12: {
    level: 12, levelId: 'ch5-answering-dark', at: 86, top: 0, look: 'cavern',
    pieces: [
      walk(6), gap, stones,
      {
        kind: 'fight', id: 'l12-whispers', name: 'The Whispers', objective: 'Quiet the hall', enemies: ['memoryPhantom', 'shadowling', 'echoWisp', 'shadowling', 'riftHound'], together: 3, bell: true,
      },
      steps, mover, present,
      {
        kind: 'fight', id: 'l12-crystal-throat', name: 'The Crystal Throat', objective: 'Break through', enemies: ['crystalStalker', 'thornCrawler', 'memoryPhantom', 'riftHound'], together: 3,
      },
      gap, stones, past,
      {
        kind: 'fight', id: 'l12-lost-wagons', name: 'The Lost Wagons', objective: 'Clear the tracks', enemies: ['chronariDrone', 'shadowling', 'riftHound', 'memoryPhantom', 'crystalStalker'], together: 2, post: true,
      },
      mover, steps, walk(12),
    ],
  },
  l13: {
    level: 13, levelId: 'ch5-memory-well', at: 91, top: 0, look: 'cavern',
    pieces: [
      walk(6), stones, gap,
      {
        kind: 'fight', id: 'l13-old-voices', name: 'The Old Voices', objective: 'Answer them', enemies: ['shadowling', 'memoryPhantom', 'riftHound', 'echoWisp', 'memoryPhantom'], together: 3, bell: true,
      },
      mover, steps, past,
      {
        kind: 'fight', id: 'l13-deep-watch', name: 'The Deep Watch', objective: 'Get past the watch', enemies: ['chronariDrone', 'shadowling', 'thornCrawler', 'memoryPhantom', 'riftHound'], together: 3, post: true,
      },
      gap, stones, present, mover,
      {
        kind: 'fight', id: 'l13-last-chorus', name: 'The Last Chorus', objective: 'Reach the bottom', enemies: ['riftHound', 'memoryPhantom', 'thornCrawler', 'crystalStalker', 'shadowling'], together: 3, bell: true,
      },
      steps, stones, walk(14),
    ],
  },
  l14: {
    level: 14, levelId: 'ch5-crystal-cathedral', at: 88, top: 8, look: 'cavern',
    pieces: [
      walk(6), paths,
      {
        kind: 'fight', id: 'l14-choir', name: 'The Silent Choir', objective: 'Let the choir rest', enemies: ['memoryPhantom', 'shadowling', 'echoWisp', 'crystalStalker', 'riftHound'], together: 3, bell: true,
      },
      walls, gap, stones,
      {
        kind: 'fight', id: 'l14-glass-aisle', name: 'The Glass Aisle', objective: 'Hold the aisle', enemies: ['crystalStalker', 'riftHound', 'thornCrawler', 'memoryPhantom', 'crystalStalker'], together: 3,
      },
      mover, paths, steps, past,
      {
        kind: 'fight', id: 'l14-last-bell', name: 'The Last Bell', objective: 'Ring in the light', enemies: ['riftHound', 'shadowling', 'memoryPhantom', 'shadowling', 'crystalStalker', 'riftHound'], together: 2, bell: true,
      },
      walls, stones, walk(14),
    ],
  },
  l15: {
    level: 15, levelId: 'ch5-lost-settlement', at: 82, top: 0, look: 'village',
    pieces: [
      walk(6), walls, gap,
      {
        kind: 'fight', id: 'l15-back-yards', name: 'The Back Yards', objective: 'They were waiting', enemies: ['riftHound', 'shadowling', 'riftHound', 'thornCrawler', 'memoryPhantom'], together: 3, bell: true,
      },
      paths, steps, present,
      {
        kind: 'fight', id: 'l15-market-day', name: 'Market Day', objective: 'Clear the market', enemies: ['shadowling', 'thornCrawler', 'echoWisp', 'crystalStalker', 'shadowling'], together: 3,
      },
      stones, mover, walls, past,
      {
        kind: 'fight', id: 'l15-last-watch', name: 'The Last Watch', objective: 'Reach the bell', enemies: ['memoryPhantom', 'riftHound', 'crystalStalker', 'shadowling', 'thornCrawler', 'riftHound'], together: 2, bell: true,
      },
      paths, gap, walk(14),
    ],
  },
  l16: {
    level: 16, levelId: 'ch5-memory-labyrinth', at: 79, top: 0, look: 'cavern',
    pieces: [
      walk(6), paths, walls,
      {
        kind: 'fight', id: 'l16-twice-met', name: 'Twice Met', objective: 'You know them already', enemies: ['memoryPhantom', 'shadowling', 'memoryPhantom', 'riftHound', 'shadowling'], together: 2, bell: true,
      },
      gap, stones, past, steps,
      {
        kind: 'fight', id: 'l16-wrong-turn', name: 'The Wrong Turn', objective: 'Find the way out', enemies: ['thornCrawler', 'echoWisp', 'crystalStalker', 'shadowling', 'riftHound'], together: 3, bell: true,
      },
      mover, paths, walls, present,
      {
        kind: 'fight', id: 'l16-the-corrector', name: 'The Correctors', objective: 'Keep your memory', enemies: ['chronariDrone', 'memoryPhantom', 'shadowling', 'thornCrawler', 'memoryPhantom', 'crystalStalker'], together: 2, post: true,
      },
      stones, gap, walk(18),
    ],
  },
  l17: {
    level: 17, levelId: 'ch5-shattered-observatory', at: 74, top: 0, look: 'city',
    pieces: [
      walk(6), walls, mover,
      {
        kind: 'fight', id: 'l17-lookouts', name: 'The Lookouts', objective: 'Do not be seen', enemies: ['chronariDrone', 'shadowling', 'chronariDrone', 'riftHound', 'shadowling'], together: 2, post: true,
      },
      paths, steps, gap, past,
      {
        kind: 'fight', id: 'l17-lens-hall', name: 'The Hall of Lenses', objective: 'Cross the hall', enemies: ['crystalStalker', 'echoWisp', 'memoryPhantom', 'thornCrawler', 'shadowling'], together: 2,
      },
      stones, mover, paths, present, walls,
      {
        kind: 'fight', id: 'l17-night-shift', name: 'The Night Shift', objective: 'Reach the last lens', enemies: ['chronariDrone', 'riftHound', 'memoryPhantom', 'shadowling', 'shadowling', 'crystalStalker'], together: 2, post: true,
      },
      gap, walk(22),
    ],
  },
  l18: {
    level: 18, levelId: 'ch5-heart-of-echoes', at: 72, top: 0, look: 'cavern',
    pieces: [
      walk(6), paths, present,
      {
        kind: 'fight', id: 'l18-first-beat', name: 'The First Beat', objective: 'Stand your ground', enemies: ['riftHound', 'memoryPhantom', 'shadowling', 'crystalStalker', 'riftHound'], together: 3, bell: true,
      },
      stones, walls, mover, steps,
      {
        kind: 'fight', id: 'l18-second-beat', name: 'The Second Beat', objective: 'Do not lose the beat', enemies: ['thornCrawler', 'riftHound', 'echoWisp', 'memoryPhantom', 'shadowling', 'riftHound'], together: 2, bell: true,
      },
      gap, paths, past, walls, mover,
      {
        kind: 'fight', id: 'l18-silence', name: 'The Silence After', objective: 'Reach the still centre', enemies: ['memoryPhantom', 'crystalStalker', 'riftHound', 'shadowling', 'shadowling', 'memoryPhantom'], together: 2, bell: true,
      },
      stones, gap, walk(20),
    ],
  },
  l19: {
    level: 19, levelId: 'ch5-guardian-of-the-caverns', at: 86, top: 8, look: 'cavern',
    pieces: [
      walk(6), walls, stones,
      {
        kind: 'fight', id: 'l19-last-doubts', name: 'The Last Doubts', objective: 'Do not turn back', enemies: ['shadowling', 'riftHound', 'memoryPhantom', 'shadowling', 'crystalStalker', 'shadowling'], together: 2, bell: true,
      },
      past, paths, mover, steps,
      {
        kind: 'fight', id: 'l19-silencers', name: 'The Silencers', objective: 'Keep the voices safe', enemies: ['chronariDrone', 'memoryPhantom', 'shadowling', 'riftHound', 'thornCrawler', 'memoryPhantom'], together: 2, post: true,
      },
      gap, walls, present, paths, mover,
      {
        kind: 'fight', id: 'l19-honour-guard', name: 'The Guard of Honour', objective: 'Reach the deepest hall', enemies: ['memoryPhantom', 'crystalStalker', 'riftHound', 'shadowling', 'shadowling', 'memoryPhantom'], together: 2, bell: true,
      },
      stones, steps, gap, walk(24),
    ],
  },
  l20: {
    level: 20, levelId: 'ch6-ascending-frontier', at: 77, top: 5.6, look: 'peaks',
    pieces: [
      walk(6), thin, stones,
      {
        kind: 'fight', id: 'l20-first-snow', name: 'The First Snow', objective: 'Hold the slope', enemies: ['shadowling', 'riftHound', 'echoWisp', 'shadowling', 'riftHound', 'memoryPhantom'], together: 2, bell: true,
      },
      walls, thin, mover, steps,
      {
        kind: 'fight', id: 'l20-sled-road', name: 'The Sled Road', objective: 'Follow the sled tracks', enemies: ['memoryPhantom', 'shadowling', 'riftHound', 'crystalStalker', 'shadowling', 'riftHound'], together: 2, bell: true,
      },
      past, paths, gap, thin, mover,
      {
        kind: 'fight', id: 'l20-camp-gate', name: 'The Gate of the Camp', objective: 'Reach the first camp', enemies: ['shadowling', 'memoryPhantom', 'riftHound', 'chronariDrone', 'shadowling', 'memoryPhantom'], together: 2, post: true,
      },
      stones, thin, gap, walk(24),
    ],
  },
  l21: {
    level: 21, levelId: 'ch6-frozen-timeline', at: 142, top: 0, look: 'peaks',
    pieces: [
      walk(6), stones, thin, walls,
      {
        kind: 'fight', id: 'l21-snow-blind', name: 'Snow Blind', objective: 'Clear the slope', enemies: ['riftHound', 'shadowling', 'memoryPhantom', 'riftHound', 'shadowling', 'echoWisp'], together: 2, bell: true,
      },
      mover, thin, paths, steps,
      {
        kind: 'fight', id: 'l21-stopped-clock', name: 'The Stopped Clock', objective: 'Hold on to the second', enemies: ['shadowling', 'memoryPhantom', 'chronariDrone', 'riftHound', 'shadowling', 'memoryPhantom'], together: 2, post: true,
      },
      present, thin, walls, gap, mover,
      {
        kind: 'fight', id: 'l21-thaw', name: 'The Thaw', objective: 'Reach the warm stone', enemies: ['memoryPhantom', 'riftHound', 'shadowling', 'crystalStalker', 'shadowling', 'riftHound'], together: 2, bell: true,
      },
      thin, stones, gap, walk(26),
    ],
  },
} satisfies Record<string, RoadDef>;
