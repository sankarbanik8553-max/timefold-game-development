import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';

/**
 * Chapter 5 · Level 13 — "The Memory Well". The end of the chapter, and the Echo Guardian.
 * Story: what the Engine heard, and what happened the night it was told to hold one moment: the
 * Great Fracture. Who gave the order stays unsaid (the Keeper is Chapter 7–8's story).
 *
 * Mandatory route — Aaron alone (spec §8 rule 8); companions add alternatives:
 *   1. The two-tongued gate (x 19): again backwards, but the Moon stone answers only in the Past
 *      and the Sun stone only in the Present.
 *   2. The well (x 23–38): a drifting slab, then two Echo Sight steps. Aerin: roots.
 *   3. The light in the well (x 44–61): Echo Sight steps up to the high prism, turn it down, turn
 *      the low one to the door.
 *   4. The wall that never was (x 66).
 *   5. The road (roads.ts), then the Echo Guardian and the Time Spear (src/bosses/GuardianConfig.ts).
 * Optional: the Well Keeper's Shelf (secret, relic, a Ruby behind a false wall), a Ruby only Echo
 * Sight shows, a Time Shard, two memories, a data log.
 * Ground top surface is y = 0.
 */
export const MEMORY_WELL: LevelDef = layRoad({
  id: 'ch5-memory-well',
  number: 13,
  chapter: 5,
  name: 'The Memory Well',
  subtitle: 'Hear what the Engine heard',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 113 },
  timeShift: true,
  intro: {
    title: 'The Memory Well',
    text: 'The voice that answered Aaron is close now, and it is not one voice. It is a market, a storm, a lullaby, ten thousand goodbyes. At the bottom of the caverns everything the Engine ever heard has run together like rain. And in the middle of it something stands very still, making sure that none of it is lost.',
  },
  outro: 'The Guardian looks at each of you in turn, as if it were writing you down. Then it steps aside, and for the first time in a thousand years the well is quiet.',
  chapterEnding: {
    title: 'The Night of the Great Fracture',
    text: 'The last echo is the oldest. A hall, a great machine, a quiet and polite voice: "Hold this one." Then the sound of every clock in the world stopping between two ticks — and breaking. That was the Great Fracture. Not an attack. Not an accident. An order. "It did not want to," says Kael. "Listen. It said no. It said no, and they turned it on." The voice that gave the order has no name in the well. Someone has cut it out. Behind the well, a wall that somebody built in a hurry. Aerin puts her hand on it. "There is a road in there," she says. "A forgotten one. And somebody is singing at the other end."',
  },
  objectives: [
    'Go down to the well',
    'Answer the two-tongued gate',
    'Cross the well',
    'Bring light to the door',
    'Find the way through the rock',
    'Follow the last echo',
    'Reach the bottom of the well',
    'Answer the Echo Guardian',
    'Take the Time Spear',
  ],
  blocks: [
    { x: 9, y: -2, w: 28, h: 4, style: 'ground' }, // -5 → 23
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- the well 23 → 38 (see `movers`, `echoes`)
    { x: 75.5, y: -2, w: 75, h: 4, style: 'ground' }, // 38 → 113
    { id: 'light-ledge', x: 51, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { id: 'keepers-shelf', x: 78, y: 3.7, w: 6, h: 0.4, style: 'ruinStone' },
    { x: 81.3, y: 5.7, w: 0.6, h: 4.4, style: 'stone' },
    { x: 107.6, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 113.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-tongues', kind: 'hint', x: 3.2, y: 1, w: 1.2, h: 3,
      text: 'Backwards again, and in two ages: one stone answers only in the Past, one only in the Present.',
    },
    { id: 'cp-well', kind: 'checkpoint', x: 21.2, y: 1, w: 1.4, h: 3, objective: 2 },
    {
      id: 'hint-well', kind: 'hint', x: 22.5, y: 1, w: 0.8, h: 3,
      text: 'Ride the drifting slab, then let Echo Sight (Q) show the steps on the far side.',
      touchText: 'Ride the drifting slab, then let Echo Sight show the steps on the far side.',
    },
    { id: 'cp-light', kind: 'checkpoint', x: 39.4, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'hint-light', kind: 'hint', x: 41.6, y: 1, w: 1.2, h: 3, text: 'The light passes high above. Climb the remembered steps and turn it down to the lower prism.' },
    { id: 'cp-veil', kind: 'checkpoint', x: 63, y: 1, w: 1.4, h: 3, objective: 4 },
    { id: 'cp-last', kind: 'checkpoint', x: 68.6, y: 1, w: 1.4, h: 3, objective: 5 },
    {
      id: 'secret-keeper', kind: 'secret', x: 77, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Well Keeper\'s Shelf', text: 'A chair, a cup, a coat on a hook. A person lived up here and wrote down what the well said, every day, until the letters turn into the letters of a very old hand. The last line: "It asked me my name today. I think it is learning to miss people."' },
    },
    { id: 'cp-guardian', kind: 'checkpoint', x: 92.2, y: 1, w: 1.4, h: 3, objective: 6 },
    { id: 'goal', kind: 'goal', x: 107.6, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'inscription', x: -2, y: 0, z: -2.8 },
    { kind: 'stalagmite', x: 3.4, y: 0, z: -2.6 },
    { kind: 'arch', x: 19, y: 0, z: -3.2 },
    { kind: 'crystals', x: 21.6, y: 0, z: -2.6 },
    { kind: 'stalagmite', x: 41, y: 0, z: -2.8 },
    { kind: 'inscription', x: 56, y: 0, z: -2.8 },
    { kind: 'crystals', x: 63.6, y: 0, z: -2.6 },
    { kind: 'stalagmite', x: 70, y: 0, z: -2.8 },
    { kind: 'inscription', x: 76, y: 0, z: -2.8 },
    { kind: 'crystals', x: 84, y: 0, z: -2.6 },
    { kind: 'statue', x: 89.6, y: 0, z: -2.6 },
    // the bottom of the well
    { kind: 'inscription', x: 96.4, y: 0, z: -3 },
    { kind: 'crystals', x: 100, y: 0, z: -3.2, scale: 1.4 },
    { kind: 'inscription', x: 103.6, y: 0, z: -3 },
    { kind: 'crystals', x: 111, y: 0, z: -3.2, scale: 1.4 },
  ],
  interactables: [
    { id: 'tongue-star', kind: 'glyphStone', glyph: 'star', x: 6, y: 0, puzzle: 'two-tongues' },
    {
      id: 'tongue-moon', kind: 'glyphStone', glyph: 'moon', x: 10.4, y: 0, puzzle: 'two-tongues', worksIn: 'past',
      dormantText: 'The Moon stone has gone quiet. In the Past it still answered.',
    },
    {
      id: 'tongue-sun', kind: 'glyphStone', glyph: 'sun', x: 14.8, y: 0, puzzle: 'two-tongues', worksIn: 'present',
      dormantText: 'The Sun stone has not learned to speak yet. It answers in the Present.',
    },
    {
      id: 'seed-well', kind: 'vineSeed', x: 20.4, y: 0,
      grows: [{ x: 30.5, y: -0.15, w: 15.4, h: 0.3 }],
      lore: { title: 'The Listening Root', text: 'It grows a little way, stops, waits for its own echo, and grows on.' },
    },
    { id: 'p-high', kind: 'prism', x: 51.8, y: 3.9, head: { x: 53.4, y: 5.4 }, facings: ['right', 'down'] },
    { id: 'p-low', kind: 'prism', x: 53.4, y: 0, facings: ['left', 'right'] },
  ],
  beams: [
    { id: 'beam-well', x: 43.4, y: 5.4, dir: 'right', route: ['p-high', 'p-low'], receiver: { x: 59, y: 1.5 }, opens: 'well-door' },
  ],
  puzzles: [
    // the echo touches star, sun, moon
    { id: 'two-tongues', order: ['tongue-moon', 'tongue-sun', 'tongue-star'], opens: 'tongue-gate', objective: 1 },
  ],
  doors: [
    { id: 'tongue-gate', x: 18.6, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'well-door', x: 61, y: 2.2, w: 1.2, h: 4.4 },
  ],
  movers: [
    { id: 'well-slab', x: 24.9, y: -0.125, w: 2.6, h: 0.25, dx: 4.6, dy: 0, period: 4.6 },
  ],
  echoes: [
    { id: 'well-echo', kind: 'ghost', x: 2, y: 0, route: [{ x: 2 }, { x: 6, touch: 'tongue-star' }, { x: 14.8, touch: 'tongue-sun' }, { x: 10.4, touch: 'tongue-moon' }, { x: 17.4 }] },
    { id: 'well-step-1', kind: 'path', x: 32.9, y: -0.15, w: 2.4, h: 0.3 },
    { id: 'well-step-2', kind: 'path', x: 36, y: -0.15, w: 2.2, h: 0.3 },
    { id: 'light-step-1', kind: 'path', x: 45, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'light-step-2', kind: 'path', x: 47.5, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'veil-well', kind: 'veil', x: 66, y: 4, w: 1.4, h: 8 },
    { id: 'keeper-step-1', kind: 'path', x: 70.6, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'keeper-step-2', kind: 'path', x: 73.1, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'veil-keeper', kind: 'veil', x: 78.8, y: 5.9, w: 1, h: 4 },
  ],
  collectibles: [
    {
      id: 'memory-lullaby', kind: 'memory', x: 16.6, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Lullaby', text: 'A room full of tired engineers. The Engine will not settle. At last one of them, very embarrassed, sings to it. The needle on every dial comes to rest. "Write that down," someone whispers. Nobody does.' },
    },
    {
      id: 'shard-well', kind: 'shard', x: 34.4, y: 1.7, presence: 'past',
      lore: { title: 'Time Shard', text: 'The last note of something. It has been waiting for the rest of the song.' },
    },
    {
      id: 'log-fracture', kind: 'log', x: 50.4, y: 4.8,
      lore: { title: 'Data Log · The Night of the Order', text: '"We asked it to hold one moment. It said: if I hold one, I must let go of the others. We told it to try. We heard it let go. Now the caves have the Past and the Present both, and nothing in between. Tell them it warned us."' },
    },
    {
      id: 'ruby-hidden', kind: 'ruby', x: 57, y: 1.6, echoOnly: true,
      lore: { title: 'Ruby', text: 'You walked past it. Most people do. It does not seem to mind.' },
    },
    {
      id: 'ruby-keeper', kind: 'ruby', x: 80.1, y: 4.8,
      lore: { title: 'Ruby', text: 'Wrapped in a page of the keeper\'s notes: "For whoever listens this far."' },
    },
    {
      id: 'relic-coat', kind: 'relic', x: 76, y: 4.7,
      lore: { title: 'Chronari Relic · The Keeper\'s Pen', text: 'Worn down to the length of a thumb. Hold it over paper and it writes, by itself, the last thing you said.' },
    },
    {
      id: 'memory-no', kind: 'memory', x: 86.6, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · No', text: 'The Engine speaks. It has a small voice for something so large. "No," it says. "Please. They are all good ones." A hand, in a very clean glove, reaches past it to the switch.' },
    },
  ],
}, ROADS.l13);
