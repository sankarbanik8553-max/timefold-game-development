import { ROADS } from './roads';
import { layRoad } from '../road';
import type { Lane } from '../../config/road';
import type { LevelDef, MoverDef } from '../LevelData';
import { num } from '../../config/levels';

/** Four seats of a great wheel that turns over the top to the right. */
const seats = (id: string, x: number, y: number, orbit: number, period: number): MoverDef[] =>
  [0, 1, 2, 3].map((k) => ({ id: `${id}-${k}`, x, y, w: 2.6, h: 0.25, dx: 0, dy: 0, orbit, period, start: k / 4 }));

/** The star map in the window: which stone sings first, second and third. High, middle, low. */
export const STAR_MAP: Lane[] = [2, 0, 1];
const STONES = ['star-high', 'star-middle', 'star-low'];

/**
 * Chapter 5 · Level 17 — "The Shattered Observatory". The machine the Chronari looked at futures
 * with still turns, and its wheels are the way.
 *
 * Mandatory route — Aaron alone:
 *   1. The great wheel (x 18–34): step on a seat, ride over the top, step off.
 *   2. The star map (x 36–62): three stones, on the floor, on a high ledge and on a middle one. The
 *      window shows the order by height (low, high, middle). The second wheel reaches both ledges.
 *   3. The road (roads.ts), where the drones watch together.
 * Optional: the observer's seat beside the first wheel (step off early) (secret, relic), a Ruby, a Time Shard in the
 * Past, two memories, a log.
 */
export const SHATTERED_OBSERVATORY: LevelDef = layRoad({
  id: 'ch5-shattered-observatory',
  number: num('ch5-shattered-observatory'),
  stage: 17,
  chapter: 5,
  name: 'The Shattered Observatory',
  subtitle: 'Ride the sky machine',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 92 },
  timeShift: true,
  intro: {
    title: 'The Shattered Observatory',
    text: 'They could not see the stars down here, so they built their own. Great wheels of gold turn in the dark, slowly, each seat empty. "It is not for stars," says Kael. "It is for looking at what comes next."',
  },
  outro: 'The wheels stop, all at once. In the last lens every future hangs like a drop of water, thousands of them. All but one have been painted over in black. Aerin touches it. The paint is still wet.',
  objectives: [
    'Find the sky machine',
    'Ride the great wheel',
    'Read the star map',
    'Cross the shattered dome',
    'Look through the last lens',
  ],
  blocks: [
    { x: 6.5, y: -2, w: 23, h: 4, style: 'ground' }, // -5 → 18
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- the great wheel 18 → 34
    { id: 'observers-seat', x: 35.4, y: 4.7, w: 3.4, h: 0.4, style: 'ruinStone' },
    { x: 38.5, y: -2, w: 9, h: 4, style: 'ground' }, // 34 → 43
    // --- the second wheel 43 → 57
    { id: 'ledge-middle', x: 41.4, y: 4.4, w: 3, h: 0.4, style: 'ruinStone' },
    { id: 'ledge-high', x: 58.9, y: 8, w: 4, h: 0.4, style: 'ruinStone' },
    { x: 74.5, y: -2, w: 35, h: 4, style: 'ground' }, // 57 → 92
    { x: 86, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 91.5, y: 6, w: 1, h: 12, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'cp-wheel', kind: 'checkpoint', x: 15.4, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'hint-wheel', kind: 'hint', x: 13, y: 1, w: 1.4, h: 3, text: 'The seats come up on this side. Step on, ride over the top, step off. No need to hurry.' },
    { id: 'cp-map', kind: 'checkpoint', x: 35.4, y: 1, w: 1.4, h: 3, objective: 2 },
    { id: 'hint-map', kind: 'hint', x: 37.4, y: 1, w: 1.2, h: 3, text: 'Three star stones: low, middle, high. The window knows which one sings first.' },
    { id: 'cp-far', kind: 'checkpoint', x: 59.6, y: 1, w: 1.4, h: 3 },
    {
      id: 'secret-seat', kind: 'secret', x: 35.6, y: 6.1, w: 2.6, h: 2,
      lore: { title: 'The Observer\'s Seat', text: 'A chair bolted high above the hall. From here you see all the wheels at once, and that they were never meant to stop at one future. Someone has wedged a spoon into the gears.' },
    },
    { id: 'obj-dome', kind: 'objective', x: 66, y: 1.5, w: 1.4, h: 4, objective: 3 },
    { id: 'goal', kind: 'goal', x: 86, y: 1.4, w: 1.6, h: 3, objective: 4 },
  ],
  decor: [
    { kind: 'arch', x: 5, y: 0, z: -3.2 },
    { kind: 'gear', x: 9.6, y: 0, z: -3.2, scale: 1.4 },
    { kind: 'wheel', x: 26, y: 0, z: -3.6, scale: 6 },
    { kind: 'songWindow', x: 36.8, y: 0, z: -3.4, notes: STAR_MAP },
    { kind: 'wheel', x: 50, y: 4.4, z: -3.6, scale: 5.4 },
    { kind: 'machine', x: 65.4, y: 0, z: -3 },
    { kind: 'gear', x: 70, y: 0, z: -3.2 },
    { kind: 'crystals', x: 82, y: 0, z: -3.2, scale: 1.6 },
  ],
  interactables: [
    { id: 'star-low', kind: 'glyphStone', glyph: 'moon', x: 39.6, y: 0, puzzle: 'star-map' },
    { id: 'star-middle', kind: 'glyphStone', glyph: 'star', x: 41, y: 4.6, puzzle: 'star-map' },
    { id: 'star-high', kind: 'glyphStone', glyph: 'sun', x: 58.4, y: 8.2, puzzle: 'star-map' },
  ],
  puzzles: [{ id: 'star-map', order: STAR_MAP.map((n) => STONES[n]), opens: 'dome-door', objective: 3 }],
  doors: [{ id: 'dome-door', x: 62.6, y: 7, w: 1.2, h: 14 }],
  movers: [...seats('wheel', 26, -0.13, 6, 16), ...seats('dial', 50, 4.4, 5.4, 16)],
  collectibles: [
    {
      id: 'memory-lens', kind: 'memory', x: 7.4, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · A Hundred Weddings', text: 'Two young people look through the lens together, giggling. In one future they marry. In one they never speak again. In one they are both here, very old, still looking. "That one," they say at the same time.' },
    },
    {
      id: 'shard-pit', kind: 'shard', x: 42.2, y: 1.2, presence: 'past', lane: 0,
      lore: { title: 'Time Shard', text: 'A splinter of the lens. Hold it to your eye and you see yourself, holding it to your eye, a second from now.' },
    },
    {
      id: 'relic-spoon', kind: 'relic', x: 34.6, y: 6,
      lore: { title: 'Chronari Relic · A Bent Spoon', text: 'Bent by a machine as big as a mountain. It held for an hour. For that hour, there was more than one future.' },
    },
    {
      id: 'ruby-seat', kind: 'ruby', x: 60.6, y: 0.9, lane: 0, echoOnly: true,
      lore: { title: 'Ruby', text: 'It fell off the wheel at the very top. It must have been quite a view.' },
    },
    {
      id: 'log-one', kind: 'log', x: 68, y: 1.3, lane: 2,
      lore: { title: 'Data Log · Visitor\'s Book', text: '"Our guest came again tonight and asked for the same future as always. We offered others. He was very polite. He said he had already chosen, and would we please stop showing him the rest."' },
    },
    {
      id: 'memory-black', kind: 'memory', x: 72.2, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Black Paint', text: 'A tin of paint, a small brush, a ladder. It takes all night. One drop after another goes dark. At the end the hand stops to clean its glove.' },
    },
  ],
}, ROADS.l17);
