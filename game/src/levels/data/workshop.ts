import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 4 · Level 10 — "The Engineer's Workshop".
 * Story: behind the foundry someone is repairing machines that nobody needs any more. Nyra, the
 * Engineer, joins (spec §7.4: recruited in Level 10, Abandoned City).
 *
 * Mandatory route — Aaron alone (spec §8 rule 8); companions add alternatives:
 *   1. The shift clock (x 20): three stones in order, but the Moon stone works only in the Past
 *      and the Sun stone only in the Present. Echo Sight shows the order.
 *   2. The assembly line (x 24–36): plates that flicker in the Present and are whole in the
 *      Past. Kael holds them; Aerin grows a root bridge.
 *   3. The assembly hall (x 38–52): the first Memory Phantoms (encounters.ts).
 *   4. Nyra (x 58) joins. Waystone x 61.6.
 *   5. Workshop door (x 79): two generators, one on the ground, one up on the crane ledge (ride
 *      the lift). Nyra repairs them where they stand; Aaron starts them in the Past.
 * Optional: Echo Sight steps to the Drawing Room (secret, relic), a Time Shard over the line in
 * the Past, two memories, a data log on the crane ledge.
 * Ground top surface is y = 0.
 */
export const WORKSHOP: LevelDef = layRoad({
  id: 'ch4-workshop',
  number: num('ch4-workshop'),
  stage: 10,
  chapter: 4,
  name: 'The Engineer\'s Workshop',
  subtitle: 'Find who is still working here',
  environment: 'abandonedCity',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 103 },
  timeShift: true,
  intro: {
    title: 'The Engineer\'s Workshop',
    text: 'Somewhere ahead, metal strikes metal. Three knocks, a pause, a word you can not quite hear, then three knocks again. In a city that has been silent for centuries it is the loudest sound there is. "That is not a machine," says Aerin. "Machines do not swear."',
  },
  outro: 'Four of you walk out of the workshop. Nyra locks the door behind her, looks at the key, and hangs it on a nail outside. "In case somebody needs it," she says.',
  objectives: [
    'Follow the sound of the hammer',
    'Set the shift clock',
    'Cross the assembly line',
    'Reach the workshop',
    'Power the workshop door',
    'Leave the foundry quarter',
  ],
  blocks: [
    { x: 9.5, y: -2, w: 29, h: 4, style: 'ground' }, // -5 → 24
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- assembly line 24 → 36 (see `unstables`)
    { x: 52, y: -2, w: 32, h: 4, style: 'ground' }, // 36 → 68
    { x: 69.2, y: -2.125, w: 2.4, h: 3.75, style: 'stone' }, // lift well, top -0.25
    { id: 'crane-ledge', x: 72, y: 5.8, w: 2.6, h: 0.4, style: 'ruinStone' },
    { x: 86.7, y: -2, w: 32.6, h: 4, style: 'ground' }, // 70.4 → 103
    { id: 'drawing-room', x: 91.4, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 99, y: 0.1, w: 4, h: 0.2, style: 'shrine' },
    { x: 103.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-clock', kind: 'hint', x: 3.4, y: 1, w: 1.4, h: 3,
      text: 'One stone for each shift: some worked then, some work now. Echo Sight (Q) shows the order.',
      touchText: 'One stone for each shift: some worked then, some work now. Echo Sight shows the order.',
    },
    { id: 'cp-line', kind: 'checkpoint', x: 22.4, y: 1, w: 1.2, h: 3, objective: 2 },
    {
      id: 'hint-line', kind: 'hint', era: 'present', x: 23.4, y: 1, w: 0.8, h: 3,
      text: 'The plates of the assembly line flicker. Kael can hold them still, or cross while the line was whole (T).',
      touchText: 'The plates of the assembly line flicker. Kael can hold them still, or cross while the line was whole.',
    },
    { id: 'cp-hall', kind: 'checkpoint', x: 37, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'cp-nyra', kind: 'checkpoint', x: 61.6, y: 1, w: 1.8, h: 3 },
    {
      id: 'hint-power', kind: 'hint', era: 'present', x: 64, y: 1, w: 1.2, h: 3,
      text: 'Both generators feed the door. Nyra (C) repairs them here and now. In the Past anyone can start them.',
      touchText: 'Both generators feed the door. Nyra repairs them here and now. In the Past anyone can start them.',
    },
    { id: 'cp-exit', kind: 'checkpoint', x: 81.6, y: 1, w: 1.6, h: 3, objective: 5 },
    {
      id: 'secret-drawing', kind: 'secret', x: 91.4, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Drawing Room', text: 'Four thousand sheets of paper, each with one small part on it. On the floor someone has laid them all together. It took years. From up here you can see the whole Engine for the first time, and it looks like a hand, closing.' },
    },
    { id: 'goal', kind: 'goal', x: 99, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'machine', x: -2, y: 0, z: -2.8 },
    { kind: 'lampPost', x: 3.2, y: 0, z: -2.2 },
    { kind: 'gear', x: 13.4, y: 0, z: -3 },
    { kind: 'arch', x: 20, y: 0, z: -3.2 },
    { kind: 'lampPost', x: 37.4, y: 0, z: -2.2 },
    { kind: 'gear', x: 45, y: 0, z: -3.2, scale: 1.3 },
    { kind: 'machine', x: 55, y: 0, z: -2.8 },
    { kind: 'gear', x: 58.4, y: 0, z: -3.2 },
    { kind: 'machine', x: 61.4, y: 0, z: -2.8 },
    { kind: 'lampPost', x: 75.6, y: 0, z: -2.2 },
    { kind: 'machine', x: 83, y: 0, z: -2.8, presence: 'present' },
    { kind: 'vines', x: 91.4, y: 3.5, z: 0.6 },
    { kind: 'lampPost', x: 94.4, y: 0, z: -2.2 },
  ],
  interactables: [
    { id: 'clock-star', kind: 'glyphStone', glyph: 'star', x: 6, y: 0, puzzle: 'shift-clock' },
    {
      id: 'clock-moon', kind: 'glyphStone', glyph: 'moon', x: 11, y: 0, puzzle: 'shift-clock', worksIn: 'past',
      dormantText: 'The night shift ended long ago. In the Past the Moon stone still answered.',
    },
    {
      id: 'clock-sun', kind: 'glyphStone', glyph: 'sun', x: 16, y: 0, puzzle: 'shift-clock', worksIn: 'present',
      dormantText: 'Not set in yet: the Sun stone was added later. It works in the Present.',
    },
    {
      id: 'seed-line', kind: 'vineSeed', x: 23.2, y: 0,
      grows: [{ x: 30, y: -0.15, w: 12.4, h: 0.3 }],
      lore: { title: 'Root Bridge', text: 'Green shoots run along the belt and out through the last machine, tied in a neat bow.' },
    },
    {
      id: 'recruit-nyra', kind: 'recruit', character: 'nyra', x: 58, y: 0, objective: 4,
      lore: {
        title: 'Nyra · The Engineer',
        text: 'She does not look up. "If you are here to tell me these machines are dead, get in line." Three knocks, and a lamp that has been dark for centuries comes on. Only then does she see the light on Aaron\'s wrist, and the spanner stops in the air. "That is a Core. A working one." She walks around you once. "I have been trying to find out what this city was building. Every part, every order, one engine. The answer is behind the big gate, and something walks up and down in front of it." She picks up her bag. "I can repair what is broken here. You can keep it from stepping on me." Nyra joins: she repairs broken generators, and her Shock Pulse stops machines.',
      },
    },
    { id: 'gen-bench', kind: 'generator', x: 65.6, y: 0, runsIn: 'past', opens: 'workshop-door' },
    { id: 'gen-crane', kind: 'generator', x: 72.4, y: 6, runsIn: 'past', opens: 'workshop-door' },
  ],
  puzzles: [
    { id: 'shift-clock', order: ['clock-star', 'clock-moon', 'clock-sun'], opens: 'clock-gate', objective: 1 },
  ],
  doors: [
    sealDoor('l10-assembly-hall', 52.4, 0),
    { id: 'clock-gate', x: 20, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'workshop-door', x: 79, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' },
  ],
  movers: [
    { id: 'crane-lift', x: 69.2, y: -0.125, w: 2.3, h: 0.25, dx: 0, dy: 6, period: 3.2 },
  ],
  unstables: [
    { id: 'line-1', x: 25.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'line-2', x: 28.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.65 },
    { id: 'line-3', x: 31.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.3 },
    { id: 'line-4', x: 34.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.95 },
  ],
  echoes: [
    { id: 'sym-star', kind: 'symbol', glyph: 'star', marks: 1, x: 6, y: 2.6 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 2, x: 11, y: 2.6 },
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 3, x: 16, y: 2.6 },
    { id: 'drawing-step-1', kind: 'path', x: 85.4, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'drawing-step-2', kind: 'path', x: 87.9, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-line', kind: 'memory', x: 13.6, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Assembly Line', text: 'A long row of people, each fitting one bolt. A child on someone\'s shoulders asks what it will be. The row goes quiet. "A clock," says the parent at last. "A very big clock."' },
    },
    {
      id: 'shard-line', kind: 'shard', x: 30, y: 1.5, presence: 'past',
      lore: { title: 'Time Shard', text: 'Part number 4,001. Nobody ordered it.' },
    },
    {
      id: 'memory-gate', kind: 'memory', x: 55.4, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Order', text: 'An engineer speaks to a very large machine. "Let nothing through until I come back. Do you understand? Nothing." The machine bows its head. The engineer walks out of the gate and does not come back.' },
    },
    {
      id: 'log-crane', kind: 'log', x: 71.4, y: 6.9,
      lore: { title: 'Data Log · Works Order 4,000', text: '"Last part delivered. They took the Engine east, into the caves, where the echoes are. They say it has to listen before it can speak. I am staying. Somebody should be here when the Warden finally asks if it may stop."' },
    },
    {
      id: 'relic-spanner', kind: 'relic', x: 92.3, y: 4.6,
      lore: { title: 'Chronari Relic · The First Spanner', text: 'Its handle is worn to the shape of a hand. Nyra tries it. It fits.' },
    },
  ],
}, ROADS.l10);
