import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 1 · Level 5: "The Rootway", the old pilgrim road from the Heartwood down to the lake.
 * Mystery: somebody with a lantern walked it not long ago, and knew the way.
 *
 * Mandatory route, Aaron alone:
 *   1. The fallen trunks (x 9–21): each closes some of the three paths. Before the last pair thorns
 *      fill the middle in the Present; in the Past nothing grows there yet.
 *   2. The ravine (x 24–44): the giant that fell bridges the first half in the Present. On the rock in the
 *      middle thorns close the way; in the Past the pilgrims' bridge leads on.
 *   3. The root stair (x 46–60) up into the hollow tree and down behind it.
 *   4. Three way stones (x 69–77). Echo Sight shows the lantern bearer touching them, and in which order.
 *   5. The road (roads.ts) to the view over the lake.
 * Optional: the lantern nest on a dead tree on the path behind (secret, relic), a shard on the bridge of the Past.
 */
export const ROOTWAY: LevelDef = layRoad({
  id: 'ch1-rootway',
  number: num('ch1-rootway'),
  stage: 4,
  chapter: 1,
  name: 'The Rootway',
  subtitle: 'Follow the lantern down to the lake',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 110 },
  timeShift: true,
  intro: {
    title: 'The Rootway',
    text: 'The light in the roots runs downhill, and so does an old road. Pilgrims walked it once. But the moss on it is freshly trodden, and beside each step is a drop of lamp oil. "We are not the first," says Aerin.',
  },
  outro: 'On the last stone stands a small lantern, still warm. Next to it somebody has scratched three words into the moss: "Not too late."',
  objectives: [
    'Follow the old road',
    'Find a way between the trunks',
    'Cross the ravine',
    'Climb through the hollow tree',
    'Touch the way stones in their order',
    'Follow the lantern bearer',
    'Reach the view over the lake',
  ],
  blocks: [
    { x: 9.5, y: -2, w: 29, h: 4, style: 'ground' }, // -5 → 24
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // the fallen trunks
    { id: 'trunk-a', x: 9.5, y: 1.7, w: 1.4, h: 3.4, style: 'trunk', lanes: [1, 2] },
    { id: 'trunk-b', x: 14.5, y: 1.7, w: 1.4, h: 3.4, style: 'trunk', lanes: [0, 1] },
    { id: 'trunk-c', x: 20, y: 1.7, w: 1.4, h: 3.4, style: 'trunk', lanes: [0] },
    { id: 'trunk-d', x: 20, y: 1.7, w: 1.4, h: 3.4, style: 'trunk', lanes: [2] },
    { id: 'thorns-a', x: 20, y: 1.8, w: 1.2, h: 3.6, style: 'thorns', presence: 'present', lanes: [1] },
    // the ravine, 24 → 44
    { id: 'fallen-giant', x: 28.5, y: -0.45, w: 10, h: 0.9, style: 'log', presence: 'present' },
    { id: 'mid-rock', x: 35, y: -2, w: 5, h: 4, style: 'stone' }, // 32.5 → 37.5
    { id: 'thorns-b', x: 36.8, y: 3, w: 1.2, h: 6, style: 'thorns', presence: 'present' },
    { id: 'pilgrim-bridge', x: 40.75, y: -0.2, w: 7, h: 0.4, style: 'bridge', presence: 'past' },
    { x: 77, y: -2, w: 66, h: 4, style: 'ground' }, // 44 → 110
    // the root stair and the hollow tree
    { id: 'root-1', x: 47.6, y: 0.6, w: 2.4, h: 1.2, style: 'trunk' },
    { id: 'root-2', x: 50.4, y: 1.25, w: 3.2, h: 2.5, style: 'trunk' },
    { id: 'hollow', x: 56, y: 1.9, w: 8, h: 3.8, style: 'trunk' },
    { id: 'dead-tree', x: 64.6, y: 3.2, w: 2.8, h: 6.4, style: 'trunk', lanes: [0] },
    { x: 101, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 109.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-trunks', kind: 'hint', x: 5, y: 1, w: 1.6, h: 3, objective: 1, text: 'Three paths lead between the trunks. Not every one is open.' },
    { id: 'hint-thorns', kind: 'hint', era: 'present', x: 17.4, y: 1, w: 1.4, h: 3, text: 'Thorns, no older than the Fracture. There was a time without them.' },
    { id: 'cp-ravine', kind: 'checkpoint', x: 22.4, y: 1, w: 1.6, h: 3, objective: 2 },
    { id: 'hint-giant', kind: 'hint', era: 'past', x: 22.4, y: 1, w: 1.6, h: 3, text: 'The giant at the edge still stands. In the Present it lies where you need it.' },
    { id: 'hint-rock', kind: 'hint', era: 'present', x: 34.4, y: 1, w: 1.4, h: 3, text: 'Old bridge posts, and no bridge. The pilgrims had one.' },
    { id: 'cp-stair', kind: 'checkpoint', x: 45.2, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'hint-nest', kind: 'hint', x: 58.4, y: 5, w: 1.4, h: 3, text: 'A light on the dead tree behind the road. How did anyone get up there?' },
    {
      id: 'secret-nest', kind: 'secret', x: 64.6, y: 7.6, w: 2.4, h: 2.2, lanes: [0],
      lore: { title: 'Hidden Place · The Lantern Nest', text: 'A bed of moss, a cup, a map of the forest with a cross at every place where you have woken something. The last cross is drawn in ink that has not dried.' },
    },
    { id: 'cp-stones', kind: 'checkpoint', x: 66.8, y: 1, w: 1.4, h: 3, objective: 4 },
    { id: 'hint-stones', kind: 'hint', x: 68.6, y: 1, w: 1.2, h: 3, text: 'Three way stones, one door. Whoever carried the lantern knew the order. Their echo still does.' },
    { id: 'obj-road', kind: 'objective', x: 83.4, y: 1, w: 1.6, h: 3, objective: 5 },
    { id: 'goal', kind: 'goal', x: 101, y: 1.4, w: 3, h: 3, objective: 6 },
  ],
  decor: [
    { kind: 'mushrooms', x: 4, y: 0, z: 1.3 },
    { kind: 'statue', x: 7, y: 0, z: -2.8 },
    { kind: 'vines', x: 14.5, y: 3.4, z: 0.4 },
    { kind: 'rock', x: 17, y: 0, z: -2 },
    { kind: 'arch', x: 44.6, y: 0, z: -2.8 },
    { kind: 'mushrooms', x: 53, y: 0, z: 1.8 },
    { kind: 'vines', x: 56, y: 3.8, z: 0.6 },
    { kind: 'mushrooms', x: 62, y: 0, z: 1.3 },
    { kind: 'pillar', x: 71, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 71, y: 0, z: -2.6, presence: 'present' },
    { kind: 'pillar', x: 79.4, y: 0, z: -2.4 },
    { kind: 'statue', x: 85, y: 0, z: -2.8 },
    { kind: 'pillar', x: 98, y: 0, z: -2.4 },
    { kind: 'pillar', x: 104, y: 0, z: -2.4 },
  ],
  interactables: [
    { id: 'way-moon', kind: 'glyphStone', glyph: 'moon', x: 70, y: 0, puzzle: 'way-seal' },
    { id: 'way-sun', kind: 'glyphStone', glyph: 'sun', x: 73.5, y: 0, puzzle: 'way-seal' },
    { id: 'way-star', kind: 'glyphStone', glyph: 'star', x: 77, y: 0, puzzle: 'way-seal' },
  ],
  puzzles: [{ id: 'way-seal', order: ['way-sun', 'way-star', 'way-moon'], opens: 'way-door', objective: 5 }],
  doors: [{ id: 'way-door', x: 81.4, y: 2.6, w: 1.2, h: 5.2 }],
  echoes: [
    {
      id: 'lantern-bearer', kind: 'ghost', x: 67.6, y: 0,
      route: [{ x: 67.6 }, { x: 73.5, touch: 'way-sun' }, { x: 77, touch: 'way-star' }, { x: 70, touch: 'way-moon' }, { x: 80 }],
    },
    { id: 'nest-step', kind: 'path', x: 61.7, y: 4.95, w: 1.8, h: 0.3, lanes: [0] },
  ],
  collectibles: [
    {
      id: 'memory-pilgrim-road', kind: 'memory', x: 30, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Last Pilgrims', text: 'They come down the road in the wrong direction, away from the tree, and nobody is singing. A woman counts the children on the bridge. She counts them twice.' },
    },
    {
      id: 'shard-bridge', kind: 'shard', x: 41, y: 1.3, presence: 'past',
      lore: { title: 'Time Shard', text: 'Wedged between two planks. When the bridge fell, this second refused to fall with it.' },
    },
    {
      id: 'log-roots', kind: 'log', x: 55, y: 4.7,
      lore: { title: 'Data Log · What Roots Know', text: '"The forest is one tree. We measured it. Hurt a root here, and a leaf falls forty leagues away. I asked the Director what happens to such a tree if one second is taken out of it. I got no answer."' },
    },
    {
      id: 'relic-lantern', kind: 'relic', x: 65.2, y: 7.3, lane: 0,
      lore: { title: 'Relic · The Second Lantern', text: 'Chronari work, but mended with a piece of red cloth. The cloth is cut from a scarf. It looks very much like yours.' },
    },
    {
      id: 'memory-lantern', kind: 'memory', x: 86, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Lantern Bearer', text: 'Someone in a heavy coat kneels here and listens to the ground. "Still behind me," they say, and smile, and turn the lantern a little brighter, so that it can be followed.' },
    },
  ],
}, ROADS.rootway);
