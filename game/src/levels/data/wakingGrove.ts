import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 1 · Level 1 — "The Waking Grove" (Milestone 4).
 * Story: Aaron, lost in the Ancient Forest, finds the Time Core on a Chronari
 * altar and learns Time Shift (spec §11: discover the Time Core, learn Time Shift).
 *
 * Mandatory route (Aaron, 3 Time Shifts):
 *   1. Clearing → the altar (x 26). Taking the Time Core unlocks Time Shift.
 *      The only way on is sealed by a rockfall (Present).
 *   2. Shift → Past: the archway still stands; walk through.
 *   3. Sunken hollow (x 38–46, 8 m): open in the Past. Shift → Present: the
 *      great tree has fallen across it since. (The Present helps too.)
 *   4. Cliff (top 3.6): in the Present the oak's roots have heaved old stones
 *      into steps; in the Past they lie flat.
 *   5. Broken cliff path (x 64–70): Shift → Past, the Chronari walkway is whole.
 *   6. The Forest Gate overlook (goal).
 * Optional: hidden Root Cellar under the cliff (open only in the Past) with a
 * relic, a data log at the altar, a Time Shard by the root steps and one
 * memory fragment that needs Echo Sight (learnt in Level 2 — come back later).
 * Ground top surface is y = 0; the cliff top is y = 3.6.
 */
export const WAKING_GROVE: LevelDef = layRoad({
  id: 'ch1-waking-grove',
  number: num('ch1-waking-grove'),
  stage: 1,
  chapter: 1,
  name: 'The Waking Grove',
  subtitle: 'Find the light in the forest',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 97 },
  timeShift: true,
  intro: {
    title: 'The Waking Grove',
    text: 'Aaron followed a light into the Ancient Forest and the path closed behind him. Somewhere ahead, something cyan is pulsing — slowly, like a heartbeat.',
  },
  outro: 'The Time Core has chosen Aaron. Beyond the overlook waits the Forest Gate.',
  objectives: [
    'Explore the clearing',
    'Find the source of the light',
    'Find a way past the collapsed passage',
    'Cross the sunken hollow',
    'Climb to the cliff path',
    'Cross the broken cliff path',
    'Reach the overlook',
  ],
  blocks: [
    // --- Clearing (ground A: -5 → 38)
    { x: 16.5, y: -2, w: 43, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    { x: 9, y: 0.4, w: 2.4, h: 0.8, style: 'ruinStone' },
    { x: 11.3, y: 0.75, w: 2.2, h: 1.5, style: 'ruinStone' },
    // --- Sanctum exit: a rockfall seals it in the Present (too tall to climb); in the Past the archway is open
    { id: 'rockfall', x: 31.2, y: 3, w: 1.6, h: 6, style: 'rubble', presence: 'present' },
    // --- Sunken hollow 38 → 46: the great tree has fallen across it in the Present
    { id: 'fallenTree', x: 42, y: -0.35, w: 9, h: 0.7, style: 'log', presence: 'present' },
    { x: 49.5, y: 3, w: 1.3, h: 6, style: 'trunk', presence: 'past', solid: false }, // the tree, still standing
    // --- Oak yard (ground B: 46 → 64), the Root Cellar under the cliff slab
    { x: 55, y: -2, w: 18, h: 4, style: 'ground' },
    { id: 'rootStep1', x: 52, y: 0.7, w: 2, h: 1.4, style: 'ruinStone', presence: 'present' },
    { id: 'rootStep2', x: 54.6, y: 1.4, w: 2, h: 2.8, style: 'ruinStone', presence: 'present' },
    { x: 61, y: 3.0, w: 6, h: 1.2, style: 'stone' }, // cliff slab, top 3.6 (the cellar's ceiling)
    { x: 63.8, y: 1.2, w: 0.4, h: 2.4, style: 'ruinStone' }, // cellar back wall
    { id: 'cellarRockfall', x: 58.4, y: 1.2, w: 0.8, h: 2.4, style: 'rubble', presence: 'present' },
    // --- Broken cliff path 64 → 70 (falls to the kill plane); whole in the Past
    { id: 'pastWalkway', x: 67, y: 3.4, w: 6.4, h: 0.4, style: 'bridge', presence: 'past' },
    { x: 64.4, y: 3.4, w: 0.8, h: 0.4, style: 'bridge', presence: 'present' },
    { x: 69.6, y: 3.4, w: 0.8, h: 0.4, style: 'bridge', presence: 'present' },
    // --- Overlook (cliff: 70 → 97, top 3.6)
    { x: 83.5, y: -0.2, w: 27, h: 7.6, style: 'stone' },
    { x: 90, y: 3.7, w: 5, h: 0.2, style: 'shrine' },
    { x: 97.5, y: 8, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-move', kind: 'hint', x: 4, y: 1, w: 6, h: 3, text: 'Move with ←/→ or A/D · Jump with Space', touchText: 'Slide your left thumb to move · Tap the big button to jump' },
    { id: 'cp-altar', kind: 'checkpoint', x: 20, y: 1, w: 2, h: 3, objective: 1 },
    { id: 'hint-paths', kind: 'hint', x: 15.5, y: 1, w: 3, h: 3, text: 'Three paths lie side by side. W and S step to the one behind or in front', touchText: 'Three paths lie side by side. Push the stick up or down to change path' },
    { id: 'hint-altar', kind: 'hint', x: 23.6, y: 1, w: 2, h: 3, text: 'A Chronari altar. Something glows inside it. Press E (touch: the hand button) to take it.' },
    { id: 'hint-passage', kind: 'hint', era: 'present', x: 29.2, y: 1, w: 1.8, h: 3, text: 'A rockfall seals the passage. Before it fell, an archway stood here…' },
    { id: 'cp-hollow', kind: 'checkpoint', x: 35, y: 1, w: 2, h: 3, objective: 3 },
    { id: 'hint-hollow', kind: 'hint', era: 'past', x: 36.6, y: 1, w: 1.6, h: 3, text: 'In the Past the hollow is open. Centuries from now, a great tree will fall right here…' },
    { id: 'cp-oak', kind: 'checkpoint', x: 48, y: 1, w: 2, h: 3, objective: 4 },
    { id: 'hint-oak', kind: 'hint', era: 'present', x: 49.8, y: 1, w: 1.4, h: 3, text: 'The old oak\'s roots have heaved fallen stones into steps.' },
    { id: 'hint-oak-past', kind: 'hint', era: 'past', x: 49.8, y: 1, w: 1.4, h: 3, text: 'The cliff is too high here. In the Present, something has grown…' },
    { id: 'hint-cellar', kind: 'hint', era: 'past', x: 56.8, y: 1, w: 1.2, h: 3, text: 'Cool air drifts from under the cliff.' },
    { id: 'cp-cliff', kind: 'checkpoint', x: 60.5, y: 4.6, w: 2, h: 3, objective: 5 },
    { id: 'hint-walkway', kind: 'hint', era: 'present', x: 62.8, y: 4.6, w: 1.6, h: 3, text: 'The cliff path has crumbled away. Was it whole long ago?' },
    { id: 'obj-overlook', kind: 'objective', x: 73, y: 4.6, w: 2, h: 3, objective: 6 },
    {
      id: 'secret-cellar', kind: 'secret', x: 61.3, y: 1.2, w: 3.4, h: 2.4,
      lore: { title: 'Hidden Room · The Root Cellar', text: 'A Chronari storeroom, sealed by a rockfall centuries ago. Clay seed jars line the walls, each one labelled in gold script with a season that never came.' },
    },
    { id: 'goal', kind: 'goal', x: 90, y: 5, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'mushrooms', x: 5, y: 0, z: 1.4 },
    { kind: 'rock', x: 14.5, y: 0, z: -1.7 },
    { kind: 'vines', x: 11.3, y: 1.5, z: 0.6, presence: 'present' },
    { kind: 'brokenPillar', x: 22.5, y: 0, z: -2.4, presence: 'present' },
    { kind: 'pillar', x: 22.5, y: 0, z: -2.4, presence: 'past' },
    { kind: 'statue', x: 28.8, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 28.8, y: 0, z: -2.6, scale: 0.7, presence: 'present' },
    { kind: 'arch', x: 31.2, y: 0, z: -0.2, presence: 'past' },
    { kind: 'mushrooms', x: 36, y: 0, z: 1.3, presence: 'present' },
    { kind: 'rock', x: 47, y: 0, z: -1.8 },
    { kind: 'vines', x: 54.6, y: 2.8, z: 0.7, presence: 'present' },
    { kind: 'mushrooms', x: 62, y: 0, z: 0.9 },
    { kind: 'pillar', x: 76, y: 3.6, z: -2.4, presence: 'past' },
    { kind: 'brokenPillar', x: 76, y: 3.6, z: -2.4, presence: 'present' },
    { kind: 'statue', x: 86, y: 3.6, z: -2.8 },
    { kind: 'pillar', x: 93, y: 3.6, z: -2.2 },
  ],
  interactables: [
    {
      id: 'time-core', kind: 'timeCore', x: 26, y: 0, objective: 2,
      lore: {
        title: 'The Time Core',
        text: 'The light lifts from the altar and closes around Aaron\'s wrist like a hand. For a heartbeat the grove flickers — whole stone, then ruin, then whole again. The Chronari built this to step between what was and what is.',
      },
    },
  ],
  collectibles: [
    {
      id: 'log-altar', kind: 'log', x: 28.2, y: 0.9,
      lore: { title: 'Data Log · Altar Keeper', text: '"Core seven returned to the grove altar. Since the Engine\'s last test the Cores are restless — they pull their bearers between now and then without being asked. We let it sleep here until the tremors pass." The record ends there.' },
    },
    {
      id: 'shard-roots', kind: 'shard', x: 57, y: 4.7,
      lore: { title: 'Time Shard', text: 'A splinter of frozen time, humming against the Core. Rare — the Chronari used them to tune their devices.' },
    },
    {
      id: 'relic-seed-jar', kind: 'relic', x: 62.6, y: 0.9,
      lore: { title: 'Chronari Relic · Seed Jar', text: 'A sealed clay jar painted with a sun and a leaf. Inside, seeds still dry and whole. Chronari gardeners kept the forest\'s memory in jars like this.' },
    },
    {
      id: 'memory-bearer', kind: 'memory', x: 26, y: 1.9, echoOnly: true,
      lore: { title: 'Memory Fragment · The Last Bearer', text: 'A Chronari woman lays the Core on the altar and does not look back. "If it wakes again," she tells the trees, "let it choose someone curious."' },
    },
  ],
}, ROADS.l1);
