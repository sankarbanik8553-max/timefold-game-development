import { num } from '../../config/levels';
import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';

/** The rows of shelves: which paths each closes, and in which age. */
const shelf = (id: string, x: number, lanes: (0 | 1 | 2)[], presence?: 'past' | 'present') =>
  ({ id, x, y: 1.8, w: 1.2, h: 3.6, style: presence === 'present' ? 'rubble' as const : 'ruinStone' as const, lanes, ...(presence ? { presence } : {}) });

/**
 * Chapter 2 · "The Sunken Library", below the vault where Kael was held.
 * Mystery: who asked for him to be locked away? The page with the name is torn out.
 *
 * Mandatory route, Aaron alone:
 *   1. The reading hall (x 9–31): four rows of shelves on three paths. In the Present they have fallen one way,
 *      in the Past they stood another way; the third row lets nobody through in the Present. In the last
 *      row one shelf was never there: Echo Sight sees through it.
 *   2. The flooded stacks (x 36–50): the librarians' barge drifts on while somebody stands on it.
 *   3. The catalogue (x 54–66): three stones in the order of their marks, each awake in its own age.
 *   4. The gallery of paused minutes (x 72–81): stones that flicker; whole in the Past, or held by Kael.
 *   5. The road (roads.ts) to the last desk.
 * Optional: the reading nook on the pier behind the road (secret, relic), a shard behind a shelf of the Past.
 */
export const SUNKEN_LIBRARY: LevelDef = layRoad({
  id: 'ch2-sunken-library',
  number: num('ch2-sunken-library'),
  stage: 6,
  chapter: 2,
  name: 'The Sunken Library',
  subtitle: 'Find the page that was torn out',
  environment: 'sunkenRuins',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 114 },
  timeShift: true,
  intro: {
    title: 'The Sunken Library',
    text: 'Below the vault the stair goes on, down to the place where the Chronari wrote everything in books. "Somebody signed the order that locked me in," says Kael. "They wrote down everything. So they wrote that down, too."',
  },
  outro: 'The order is there: the date, the reason, the seal. Where the name should be, the page is torn. The tear is fresh, and on the desk stands a ring of lamp oil.',
  objectives: [
    'Go down into the library',
    'Find a way between the shelves',
    'Cross the flooded stacks',
    'Wake the three marks of the catalogue',
    'Cross the gallery of paused minutes',
    'Follow the trail of lamp oil',
    'Reach the last desk',
  ],
  blocks: [
    { x: 15.5, y: -2, w: 41, h: 4, style: 'ground' }, // -5 → 36
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // the reading hall
    shelf('shelf-a', 10, [0, 1]),
    shelf('shelf-b-fallen', 16, [1, 2], 'present'),
    shelf('shelf-b', 16, [0, 1], 'past'),
    shelf('shelf-c-fallen-1', 22, [0, 1], 'present'),
    shelf('shelf-c-fallen-2', 22, [2], 'present'),
    shelf('shelf-c-1', 22, [0], 'past'),
    shelf('shelf-c-2', 22, [2], 'past'),
    shelf('shelf-d-1', 29, [0]),
    shelf('shelf-d-2', 29, [1]),
    // over the flooded stacks (36 → 50) to the catalogue
    { x: 61, y: -2, w: 22, h: 4, style: 'ground' }, // 50 → 72
    { x: 97.5, y: -2, w: 33, h: 4, style: 'ground' }, // 81 → 114
    { id: 'nook-pier', x: 88.6, y: 2, w: 3, h: 4, style: 'ruinStone', lanes: [0] },
    { x: 105, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 113.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  movers: [
    { id: 'barge', x: 38.3, y: -0.15, w: 3.6, h: 0.3, dx: 9.4, dy: 0, period: 7, still: true },
  ],
  unstables: [
    { id: 'minute-1', x: 73.5, y: -0.2, w: 3, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'minute-2', x: 76.5, y: -0.2, w: 3, h: 0.4, stableIn: 'past', offset: 0.85 },
    { id: 'minute-3', x: 79.5, y: -0.2, w: 3, h: 0.4, stableIn: 'past', offset: 1.7 },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-shelves', kind: 'hint', x: 5, y: 1, w: 1.6, h: 3, objective: 1, text: 'The shelves have fallen. Before the flood they stood in another way.' },
    { id: 'cp-hall', kind: 'checkpoint', x: 25.4, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'hint-false-shelf', kind: 'hint', x: 26.8, y: 1, w: 1, h: 3, text: 'Three shelves, but only two were ever built. Look at them with Echo Sight.' },
    { id: 'cp-barge', kind: 'checkpoint', x: 33.6, y: 1, w: 1.6, h: 3, objective: 2 },
    { id: 'hint-barge', kind: 'hint', x: 35, y: 1, w: 1, h: 3, text: 'The librarians\' barge. It has waited for somebody to step on it.' },
    { id: 'cp-catalogue', kind: 'checkpoint', x: 52, y: 1, w: 1.6, h: 3, objective: 3 },
    { id: 'hint-catalogue', kind: 'hint', x: 53.6, y: 1, w: 1, h: 3, text: 'One, two, three marks. But not every stone is awake in every age.' },
    { id: 'cp-gallery', kind: 'checkpoint', x: 70, y: 1, w: 1.6, h: 3, objective: 4 },
    { id: 'hint-gallery', kind: 'hint', era: 'present', x: 71.2, y: 1, w: 0.8, h: 3, text: 'These minutes were paused, and they flicker. In their own time they never stopped.' },
    { id: 'cp-pier', kind: 'checkpoint', x: 82.6, y: 1, w: 1.6, h: 3, objective: 5 },
    { id: 'hint-nook', kind: 'hint', x: 84.2, y: 1, w: 1, h: 3, text: 'A reading lamp burns up there, on the pier behind the road.' },
    {
      id: 'secret-nook', kind: 'secret', x: 88.6, y: 5.2, w: 2.4, h: 2.2, lanes: [0],
      lore: { title: 'Hidden Place · The Reading Nook', text: 'A chair, a cushion, a cup of tea that has been hot for a thousand years. Somebody underlined one sentence in the open book: "He did not ask to be saved. He asked to be kept."' },
    },
    { id: 'goal', kind: 'goal', x: 105, y: 1.4, w: 3, h: 3, objective: 6 },
  ],
  decor: [
    { kind: 'pillar', x: 3, y: 0, z: -2.4 },
    { kind: 'statue', x: 7, y: 0, z: -2.8 },
    { kind: 'arch', x: 13, y: 0, z: -3 },
    { kind: 'brokenPillar', x: 19, y: 0, z: -2.4, presence: 'present' },
    { kind: 'pillar', x: 19, y: 0, z: -2.4, presence: 'past' },
    { kind: 'arch', x: 32.4, y: 0, z: -3 },
    { kind: 'pillar', x: 51, y: 0, z: -2.4 },
    { kind: 'statue', x: 60.6, y: 0, z: -2.8 },
    { kind: 'pillar', x: 68, y: 0, z: -2.4 },
    { kind: 'rock', x: 84, y: 0, z: -2 },
    { kind: 'statue', x: 92, y: 0, z: -2.8 },
    { kind: 'pillar', x: 101, y: 0, z: -2.4 },
    { kind: 'pillar', x: 109, y: 0, z: -2.4 },
  ],
  interactables: [
    {
      id: 'mark-moon', kind: 'glyphStone', glyph: 'moon', x: 55.6, y: 0, puzzle: 'catalogue', worksIn: 'present',
      dormantText: 'The mark is not carved yet. They will add it after the flood.',
    },
    { id: 'mark-star', kind: 'glyphStone', glyph: 'star', x: 59, y: 0, puzzle: 'catalogue' },
    {
      id: 'mark-sun', kind: 'glyphStone', glyph: 'sun', x: 62.6, y: 0, puzzle: 'catalogue', worksIn: 'past',
      dormantText: 'The water has washed this mark away. Once it was sharp and clear.',
    },
  ],
  puzzles: [{ id: 'catalogue', order: ['mark-star', 'mark-sun', 'mark-moon'], opens: 'catalogue-door', objective: 4 }],
  doors: [{ id: 'catalogue-door', x: 66.4, y: 2.6, w: 1.2, h: 5.2 }],
  echoes: [
    { id: 'false-shelf', kind: 'veil', x: 29, y: 1.8, w: 1.2, h: 3.6, lanes: [2] },
    { id: 'sym-star', kind: 'symbol', glyph: 'star', marks: 1, x: 59, y: 2.6 },
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 2, x: 62.6, y: 2.6 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 3, x: 55.6, y: 2.6 },
    { id: 'nook-step-1', kind: 'path', x: 83.4, y: 1.15, w: 2, h: 0.3, lanes: [0] },
    { id: 'nook-step-2', kind: 'path', x: 85.8, y: 2.5, w: 1.6, h: 0.3, lanes: [0] },
  ],
  collectibles: [
    {
      id: 'shard-shelf', kind: 'shard', x: 19, y: 1, presence: 'past', lane: 0,
      lore: { title: 'Time Shard', text: 'Used as a bookmark. The page it kept is blank, and has been read many times.' },
    },
    {
      id: 'memory-readers', kind: 'memory', x: 13, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Quiet, Please', text: 'Rows of readers. Nobody speaks. Then all of them look up at once, at the same thing, and nobody reads on.' },
    },
    {
      id: 'log-order', kind: 'log', x: 64.4, y: 0.9,
      lore: { title: 'Data Log · Lending List', text: '"Lent: one building plan of the Engine. Lent to: the usual reader. Due back: whenever they like, says the Director. The usual reader still leaves lamp oil on the tables."' },
    },
    {
      id: 'relic-stamp', kind: 'relic', x: 89.2, y: 4.9, lane: 0,
      lore: { title: 'Relic · The Date Stamp', text: 'It prints the day a book must come back. It has been turned by hand to a day that does not exist.' },
    },
    {
      id: 'memory-torn', kind: 'memory', x: 92, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Torn Page', text: 'Someone in a heavy coat holds a page to a lantern, reads one name, and folds it very small. "Not yet," they say to nobody. "He would stop walking."' },
    },
  ],
}, ROADS.library);
