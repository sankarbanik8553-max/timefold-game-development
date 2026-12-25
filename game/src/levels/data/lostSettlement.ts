import { ROADS } from './roads';
import { layRoad } from '../road';
import type { DecorDef, LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/** A home in both ages. */
const home = (x: number): DecorDef[] => (['past', 'present'] as const).map((presence) => ({ kind: 'house', x, y: 0, z: -4.4, presence }));

/**
 * Chapter 5 · Level 15 — "The Lost Settlement". A quiet level: hide and seek with the echo of a child.
 * Story: what happened to ordinary people when the Chrono Engine was told to hold one moment.
 *
 * Mandatory route — Aaron alone: Mira hides five times and each time says where she goes next
 * (behind the first house; on a roof that stands only in the Past; in front of the well; inside a
 * wall that is not there; on top of the market hall). Found five times, she opens the village gate.
 * Echo Sight shows her; without it there is a small spark where she hides.
 * On the way: two flickering stones over the brook, and carts that leave only one path open.
 * Optional: the attic (secret, relic), a Time Shard in the Past, a hidden Ruby, two memories, a log.
 */
export const LOST_SETTLEMENT: LevelDef = layRoad({
  id: 'ch5-lost-settlement',
  number: num('ch5-lost-settlement'),
  stage: 15,
  chapter: 5,
  name: 'The Lost Settlement',
  subtitle: 'Somebody is still playing',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 104 },
  timeShift: true,
  intro: {
    title: 'The Lost Settlement',
    text: 'Houses. A well, a school, a market. Nobody has lived here for a thousand years, and somebody is giggling.',
  },
  outro: 'The bell rings over the empty village, and in every window a light goes on, for one breath. "They are all home now," says a small voice. "You can go. Thank you for playing."',
  objectives: [
    'Somebody is giggling. Look with Echo Sight',
    'Mira: "On the roof, when it still IS a roof!"',
    'Mira: "By the well. Right in front!"',
    'Mira: "Inside the school wall that isn\'t!"',
    'Mira: "The highest place in the market!"',
    'Go through the village gate',
    'Ring the bell',
  ],
  blocks: [
    { x: 12, y: -2, w: 34, h: 4, style: 'ground' }, // -5 → 29
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- the brook 29 → 36 (see `unstables`)
    { x: 70, y: -2, w: 68, h: 4, style: 'ground' }, // 36 → 104
    // the mender's roof, and the attic beside it
    { id: 'ladder-low', x: 16.4, y: 1.2, w: 2, h: 0.4, style: 'bridge', presence: 'past' },
    { id: 'ladder-high', x: 19, y: 2.6, w: 1.8, h: 0.4, style: 'bridge', presence: 'past' },
    { id: 'roof', x: 22.6, y: 4, w: 4.2, h: 0.4, style: 'bridge', presence: 'past' },
    { id: 'attic', x: 27, y: 5.2, w: 2.6, h: 0.4, style: 'ruinStone' },
    // market carts: only one path is open each time
    { id: 'cart-1', x: 56, y: 1.2, w: 1.4, h: 2.4, style: 'ruinStone', lanes: [0, 1] },
    { id: 'cart-2', x: 59.4, y: 1.2, w: 1.4, h: 2.4, style: 'ruinStone', lanes: [1, 2] },
    { id: 'market-roof', x: 67.4, y: 4.8, w: 3.6, h: 0.4, style: 'ruinStone' },
    { x: 98, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 103.5, y: 6, w: 1, h: 12, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'hint-seek', kind: 'hint', x: 6.4, y: 1, w: 1.6, h: 3, text: 'A spark, there and gone. Echo Sight (Q) shows who hides. Walk right up to find them.', touchText: 'A spark, there and gone. Echo Sight shows who hides. Walk right up to find them.' },
    { id: 'cp-brook', kind: 'checkpoint', x: 27, y: 1, w: 1.4, h: 3 },
    { id: 'cp-well', kind: 'checkpoint', x: 37.4, y: 1, w: 1.4, h: 3 },
    { id: 'cp-market', kind: 'checkpoint', x: 54, y: 1, w: 1.4, h: 3 },
    { id: 'hint-gate', kind: 'hint', x: 71.4, y: 1, w: 1.2, h: 3, text: 'The gate has no lock. It waits until the game is over: five hiding places.' },
    {
      id: 'secret-attic', kind: 'secret', x: 27.2, y: 6.5, w: 2.2, h: 2,
      lore: { title: 'The Attic', text: 'A blanket tent, a jar with a dead firefly, and a list: places nobody has found yet. There are nineteen of them.' },
    },
    { id: 'obj-bell', kind: 'objective', x: 77, y: 1, w: 1.4, h: 4, objective: 6 },
    { id: 'goal', kind: 'goal', x: 98, y: 1.4, w: 1.6, h: 3 },
  ],
  decor: [
    ...[10.6, 22.6, 43, 67.4, 79.4, 90].flatMap(home),
    { kind: 'lampPost', x: 5, y: 0, z: -2.9 },
    { kind: 'statue', x: 39.6, y: 0, z: -3 },
    { kind: 'lampPost', x: 53, y: 0, z: -2.9 },
    { kind: 'arch', x: 62, y: 0, z: -3.2 },
    { kind: 'inscription', x: 49.4, y: 0, z: -4 },
    { kind: 'lampPost', x: 75.6, y: 0, z: -2.9 },
    { kind: 'arch', x: 95, y: 0, z: -3.2 },
  ],
  seek: {
    id: 'mira', opens: 'village-gate', objective: 0,
    hides: [
      { x: 12.4, y: 0, lane: 0, found: { title: 'Mira', text: '"Found me! Now I go where Papa mends the roof. When it still IS a roof."' } },
      { x: 23.6, y: 4.2, lane: 1, era: 'past', found: { title: 'Mira', text: '"You climb well! Next: by the well. I sit right in front of your nose."' } },
      { x: 40.4, y: 0, lane: 2, found: { title: 'Mira', text: '"Hihi! Now the school. I hide inside the wall. It isn\'t really there."' } },
      { x: 49.6, y: 0, lane: 0, found: { title: 'Mira', text: '"How did you see me? One more. The highest place in the market!"' } },
      { x: 67.6, y: 5, lane: 1, found: { title: 'Mira', text: '"Nobody ever came to the last one. The clocks stopped first. Come, I open the gate."' } },
    ],
  },
  doors: [{ id: 'village-gate', x: 74, y: 4, w: 1.2, h: 8 }],
  unstables: [
    { id: 'brook-1', x: 31.2, y: -0.15, w: 1.9, h: 0.3, period: 3, solidFor: 2 },
    { id: 'brook-2', x: 34, y: -0.15, w: 1.9, h: 0.3, period: 3, solidFor: 2, offset: 2 },
  ],
  movers: [{ id: 'market-lift', x: 64, y: -0.12, w: 2.4, h: 0.25, dx: 0, dy: 5, period: 7 }],
  echoes: [
    { id: 'school-wall', kind: 'veil', x: 49.6, y: 1.6, w: 4.4, h: 3.2, lanes: [0] },
  ],
  collectibles: [
    {
      id: 'memory-supper', kind: 'memory', x: 5.4, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Supper', text: 'A mother calls out of a window. Once, twice. The third time she smiles and lays the plate on the sill, because she knows this game, and she knows who is winning it.' },
    },
    {
      id: 'shard-brook', kind: 'shard', x: 44.6, y: 1.2, presence: 'past', lane: 2,
      lore: { title: 'Time Shard', text: 'A child\'s treasure: a bit of broken evening.' },
    },
    {
      id: 'relic-top', kind: 'relic', x: 26.4, y: 6.2,
      lore: { title: 'Chronari Relic · The Spinning Top', text: 'Set it turning and it does not stop. It is not magic. It only does not know yet that the hand has gone.' },
    },
    {
      id: 'ruby-cart', kind: 'ruby', x: 57.7, y: 0.9, lane: 1, echoOnly: true,
      lore: { title: 'Ruby', text: 'Fallen off a cart, on the last market day. The seller will not miss it now.' },
    },
    {
      id: 'log-school', kind: 'log', x: 52.8, y: 1.2, lane: 0,
      lore: { title: 'Data Log · The Teacher', text: '"Eleven children today. The Engine hums louder every night, so we count together to drown it out. Tomorrow I will teach them what a second is. It is a short lesson."' },
    },
    {
      id: 'memory-gate', kind: 'memory', x: 78.6, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Evening It Stopped', text: 'The whole village on the square, looking up. No one is afraid. The light is beautiful. A small girl tugs a sleeve. "Count to twenty," she says, and runs. They begin to count.' },
    },
  ],
}, ROADS.l15);
