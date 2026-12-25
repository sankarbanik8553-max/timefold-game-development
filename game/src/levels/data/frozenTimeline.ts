import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 6 · Level 21 — "The Frozen Timeline". An avalanche stopped in the middle of its fall a
 * thousand years ago. It is still falling. It has only not got any further.
 *
 * Mandatory route — Aaron alone:
 *   1. The frozen stair (x 17–28): lumps of the avalanche that hang still. They carry.
 *   2. Two boulders (x 34–56): stuck in time. They go on falling only while someone stands on them.
 *   3. The chase (x 67–128): the slope over the road wakes behind him. Gap, wall, thin snow, wall, a
 *      bridge of the Present; then the stone shelter, where it lies still again. It is slower than
 *      he is. (Who waits in the Past until it has gone by has understood something, too.)
 *   4. The road (roads.ts).
 * Optional: a nest above the first ledge (secret, relic), a Ruby, a Time Shard in the Past, two memories, a log.
 */
export const FROZEN_TIMELINE: LevelDef = layRoad({
  id: 'ch6-frozen-timeline',
  number: num('ch6-frozen-timeline'),
  stage: 21,
  chapter: 6,
  name: 'The Frozen Timeline',
  subtitle: 'Do not wake the mountain',
  environment: 'temporalPeaks',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 166 },
  timeShift: true,
  avalanche: { wake: 67, from: 57, to: 127, speed: 4.4, hang: 7 },
  intro: {
    title: 'The Frozen Timeline',
    text: 'Snow as high as a house, and it hangs in the air. Boulders, broken trees, a hat. Nothing moves. "One second," says Nyra, very quietly. "Somebody stopped one single second. And it has lasted ever since."',
  },
  outro: 'The second is over. All at once, far below, there is a cheer: forty small voices, a thousand years late. They all got away. They were always going to get away. Somebody only wanted to be certain.',
  objectives: [
    'Look at the snow that does not fall',
    'Climb the frozen stair',
    'Ride the sleeping boulders',
    'Outrun the avalanche',
    'Follow the pass',
    'Reach the warm stone',
  ],
  blocks: [
    { x: 5.5, y: -2, w: 21, h: 4, style: 'ground' }, // -5 → 16
    { x: -5.5, y: 4, w: 1, h: 12, style: 'stone' },
    // --- the frozen stair
    { x: 18.4, y: 0.75, w: 2.8, h: 0.7, style: 'snow' }, // top 1.1
    { x: 21.7, y: 2, w: 2.8, h: 0.7, style: 'snow' }, // 2.35
    { x: 25, y: 3.25, w: 2.8, h: 0.7, style: 'snow' }, // 3.6
    { x: 31.3, y: 0.4, w: 6.6, h: 8.8, style: 'ground' }, // 28 → 34.6, top 4.8
    { id: 'nest-step', x: 31.2, y: 5.5, w: 1.8, h: 1.4, style: 'ruinStone', lanes: [0] }, // 6.2
    { id: 'nest', x: 26.9, y: 7.75, w: 3, h: 0.4, style: 'ruinStone' }, // 7.95
    // --- the chase
    { x: 68.2, y: -2, w: 23.6, h: 4, style: 'ground' }, // 56.4 → 80
    { x: 89.1, y: -2, w: 11.8, h: 4, style: 'ground' }, // 83.2 → 95
    { x: 89.4, y: 1.6, w: 1.1, h: 3.2, style: 'ruinStone', lanes: [0, 1] },
    { x: 111.4, y: -2, w: 11.2, h: 4, style: 'ground' }, // 105.8 → 117
    { x: 111.6, y: 1.6, w: 1.1, h: 3.2, style: 'ruinStone', lanes: [1, 2] },
    { id: 'chase-bridge', x: 121, y: -0.2, w: 8.4, h: 0.4, style: 'bridge', presence: 'present' },
    { x: 145.5, y: -2, w: 41, h: 4, style: 'ground' }, // 125 → 166
    { x: 158, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 165.5, y: 6, w: 1, h: 12, style: 'stone' },
  ],
  movers: [
    { id: 'boulder-a', x: 36.5, y: 4.55, w: 3.2, h: 0.5, dx: 7, dy: -2.4, period: 6, still: true },
    { id: 'boulder-b', x: 48.4, y: 1.75, w: 3.2, h: 0.5, dx: 5.6, dy: -1.6, period: 6, still: true },
  ],
  unstables: [0, 1, 2].map((i) => ({ id: `chase-snow-${i}`, x: 95 + 3.6 * (i + 0.5), y: -0.25, w: 3.54, h: 0.5, crumbles: {} })),
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'cp-stair', kind: 'checkpoint', x: 12.6, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'cp-ride', kind: 'checkpoint', x: 29.6, y: 5.8, w: 1.4, h: 3, objective: 2 },
    { id: 'hint-ride', kind: 'hint', x: 32.6, y: 5.8, w: 1.2, h: 3, text: 'These boulders are stuck in time. One moves only while you stand on it. Ride it, then jump to the next.' },
    { id: 'cp-chase', kind: 'checkpoint', x: 59.4, y: 1, w: 1.6, h: 3, objective: 3 },
    { id: 'hint-chase', kind: 'hint', x: 62.4, y: 1, w: 1.4, h: 3, text: 'A whole slope hangs above you. Past the red flags it will wake. Run right, all the way to the stone arch.' },
    { id: 'hint-past', kind: 'hint', era: 'past', x: 114.8, y: 1, w: 1.6, h: 3, text: 'There is no bridge here in the Past. The snow has not fallen here yet, so nobody built one.' },
    { id: 'cp-shelter', kind: 'checkpoint', x: 131.6, y: 1, w: 1.6, h: 3, objective: 4 },
    {
      id: 'secret-nest', kind: 'secret', x: 26.8, y: 9, w: 2.4, h: 2.4,
      lore: { title: 'The Bird That Did Not Leave', text: 'A nest on a ledge in the middle of an avalanche. The bird sits in it with one wing spread over the eggs. It is warm to the touch. It has been one second.' },
    },
    { id: 'obj-warm', kind: 'objective', x: 141, y: 1.5, w: 1.4, h: 4, objective: 5 },
    { id: 'goal', kind: 'goal', x: 158, y: 1.4, w: 1.6, h: 3 },
  ],
  decor: [
    { kind: 'flag', x: 4, y: 0, z: 0, lane: 0 },
    { kind: 'rock', x: 9, y: 0, z: -2.8 },
    { kind: 'flag', x: 66, y: 0, z: 0, lane: 0 },
    { kind: 'flag', x: 66, y: 0, z: 2.6, lane: 2 },
    { kind: 'brokenPillar', x: 72, y: 0, z: -2.8 },
    { kind: 'rock', x: 86, y: 0, z: -2.8 },
    { kind: 'pillar', x: 108, y: 0, z: -2.8 },
    { kind: 'arch', x: 129.4, y: 0, z: -3 },
    { kind: 'tent', x: 137, y: 0, z: -3.6, presence: 'past' },
    { kind: 'tent', x: 137, y: 0, z: -3.6, presence: 'present' },
    { kind: 'statue', x: 152, y: 0, z: -3 },
  ],
  echoes: [
    { id: 'the-children', kind: 'ghost', x: 70, y: 0, route: [{ x: 66 }, { x: 78 }] },
  ],
  collectibles: [
    {
      id: 'memory-whistle', kind: 'memory', x: 6.8, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Forty Children', text: 'A school on its way over the pass, two by two, holding a rope. The one in front counts them. She hears something and looks up. She does not scream. She says: "Now we will see who is fastest."' },
    },
    {
      id: 'shard-hat', kind: 'shard', x: 77.6, y: 1, presence: 'past', lane: 2,
      lore: { title: 'Time Shard', text: 'One second, broken off the end. It is heavier than it looks.' },
    },
    {
      id: 'relic-feather', kind: 'relic', x: 26, y: 8.7,
      lore: { title: 'Chronari Relic · A Feather', text: 'It hung in the air beside the nest. Now it has begun to fall, very slowly, and does not seem to mind.' },
    },
    {
      id: 'ruby-bank', kind: 'ruby', x: 54.6, y: 2.2, lane: 0, echoOnly: true,
      lore: { title: 'Ruby', text: 'It was halfway to the ground when the second stopped. You were quicker.' },
    },
    {
      id: 'log-second', kind: 'log', x: 135, y: 1.3, lane: 2,
      lore: { title: 'Data Log · The Engine\'s First Word', text: '"It was not built to stop things. It was built to look. But when the slope came down on the children it said, quite clearly, WAIT. And everything did. The gentleman wrote that down twice."' },
    },
    {
      id: 'memory-certain', kind: 'memory', x: 139.4, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Let It Go On', text: '"They are safe," says the woman with the rope. "Look, they were fast enough. You can let it go on now." The machine hums. The man beside it puts a gloved hand on the lever. "Not yet," he says. "I want to see what else it can stop."' },
    },
  ],
}, ROADS.l21);
