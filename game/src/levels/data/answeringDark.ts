import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 5 · Level 12 — "The Answering Dark".
 * Story: the Chrono Engine was taken into caverns where every sound comes back changed. Here the
 * party finds the first Ruby (RUBY_FIRST_LEVEL): a drop of time that hardened when the Engine
 * first listened to the world.
 *
 * Mandatory route — Aaron alone (spec §8 rule 8); companions add alternatives:
 *   1. The answering stones (x 20): an echo of a keeper touches three stones. The cave answers
 *      backwards, says the inscription: touch them in the reverse order.
 *   2. The remembered steps (x 24–41): Echo Sight steps, first a memory of the Present, then —
 *      after shifting on the islet — a memory of the Past. Aerin grows a root bridge.
 *   3. The first Ruby (x 48), on the way.
 *   4. The wall that never was (x 56): Echo Sight shows there is nothing there.
 * Optional: the Listening Room (secret, relic), a Ruby on the way up, a Ruby behind a second
 * false wall, a Time Shard over the chasm in the Past, two memories, a data log.
 * Ground top surface is y = 0.
 */
export const ANSWERING_DARK: LevelDef = layRoad({
  id: 'ch5-answering-dark',
  number: num('ch5-answering-dark'),
  stage: 12,
  chapter: 5,
  name: 'The Answering Dark',
  subtitle: 'Follow the Engine into the caves',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 100 },
  timeShift: true,
  intro: {
    title: 'The Answering Dark',
    text: 'The wagon tracks run down into the mountain and the daylight stops following them. "Hello?" calls Aaron. For a while there is nothing. Then, from very far below, a voice that is almost his calls back — and it does not say hello. It says, "Who is it this time?"',
  },
  outro: 'Behind you the cave tries out your footsteps, one after another, like someone learning a song. It is nearly right. "It has been doing that for a thousand years," says Aerin softly. "Practising people."',
  objectives: [
    'Go down after the wagon tracks',
    'Answer the stones',
    'Cross the remembered steps',
    'Take the red light',
    'Find the way through the rock',
    'Follow the voice below',
  ],
  blocks: [
    { x: 9.5, y: -2, w: 29, h: 4, style: 'ground' }, // -5 → 24
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- the chasm 24 → 41, an islet in the middle
    { id: 'islet', x: 32.5, y: -1.5, w: 2.8, h: 3, style: 'stone' },
    { x: 70.5, y: -2, w: 59, h: 4, style: 'ground' }, // 41 → 100
    { id: 'listening-room', x: 66, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { id: 'red-shelf', x: 77, y: 3.7, w: 5, h: 0.4, style: 'ruinStone' },
    { x: 79.8, y: 5.7, w: 0.6, h: 4.4, style: 'stone' }, // the shelf's back wall
    { x: 96, y: 0.1, w: 4, h: 0.2, style: 'shrine' },
    { x: 100.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-stones', kind: 'hint', x: 5.8, y: 1, w: 1.2, h: 3,
      text: 'Someone once opened this gate. Watch them with Echo Sight (Q), but remember: the cave answers backwards.',
      touchText: 'Someone once opened this gate. Watch them with Echo Sight, but remember: the cave answers backwards.',
    },
    { id: 'cp-steps', kind: 'checkpoint', x: 22, y: 1, w: 1.2, h: 3, objective: 2 },
    {
      id: 'hint-steps', kind: 'hint', x: 23.4, y: 1, w: 0.8, h: 3,
      text: 'Memories can carry you, each in its own age. Use Echo Sight (Q), and shift (T) on the rock in the middle.',
      touchText: 'Memories can carry you, each in its own age. Use Echo Sight, and shift on the rock in the middle.',
    },
    { id: 'cp-islet', kind: 'checkpoint', x: 32.5, y: 1, w: 1.6, h: 3 },
    { id: 'cp-ruby', kind: 'checkpoint', x: 42.4, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'cp-veil', kind: 'checkpoint', x: 52, y: 1, w: 1.4, h: 3, objective: 4 },
    {
      id: 'hint-veil', kind: 'hint', x: 54, y: 1, w: 1.4, h: 3,
      text: 'No draught, no echo, no cracks. A wall this quiet was never built. Look at it with Echo Sight (Q).',
      touchText: 'No draught, no echo, no cracks. A wall this quiet was never built. Look at it with Echo Sight.',
    },
    { id: 'cp-below', kind: 'checkpoint', x: 58.4, y: 1, w: 1.4, h: 3, objective: 5 },
    {
      id: 'secret-listening', kind: 'secret', x: 66, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Listening Room', text: 'Two hundred small cushions in a ring, and in the middle nothing at all. The Chronari came here to be quiet together. On the wall, in a child\'s hand: "I heard tomorrow. It was humming."' },
    },
    { id: 'goal', kind: 'goal', x: 96, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'stalagmite', x: -2.4, y: 0, z: -2.8 },
    { kind: 'crystals', x: 8, y: 0, z: -3 },
    { kind: 'arch', x: 20, y: 0, z: -3.2 },
    { kind: 'stalagmite', x: 21.8, y: 0, z: -2.6 },
    { kind: 'inscription', x: 45, y: 0, z: -2.6 },
    { kind: 'crystals', x: 48, y: 0, z: -2.6, scale: 1.3 },
    { kind: 'inscription', x: 51, y: 0, z: -2.6 },
    { kind: 'stalagmite', x: 60, y: 0, z: -2.8 },
    { kind: 'brokenPillar', x: 63.4, y: 0, z: -2.4 },
    { kind: 'crystals', x: 69, y: 0, z: -2.8 },
    { kind: 'inscription', x: 74, y: 0, z: -2.8 },
    { kind: 'stalagmite', x: 82, y: 0, z: -2.6 },
    { kind: 'statue', x: 92, y: 0, z: -2.6 },
  ],
  interactables: [
    {
      id: 'mural-answer', kind: 'mural', x: 3.4, y: 0,
      lore: { title: 'Inscription · How to Speak to a Cave', text: '"It hears the last thing first. Say your name and it gives you the end of it. So when the keepers wish to come in, they do not repeat what was done. They answer it: last to first."' },
    },
    { id: 'answer-star', kind: 'glyphStone', glyph: 'star', x: 8.4, y: 0, puzzle: 'answering-stones' },
    { id: 'answer-moon', kind: 'glyphStone', glyph: 'moon', x: 12, y: 0, puzzle: 'answering-stones' },
    { id: 'answer-sun', kind: 'glyphStone', glyph: 'sun', x: 15.6, y: 0, puzzle: 'answering-stones' },
    {
      id: 'seed-chasm', kind: 'vineSeed', x: 21.6, y: 0,
      grows: [{ x: 27.6, y: -0.15, w: 7.4, h: 0.3 }, { x: 37.4, y: -0.15, w: 7.4, h: 0.3 }],
      lore: { title: 'Pale Roots', text: 'They have never seen the sun and do not seem to mind. They find the far side by listening for it.' },
    },
  ],
  puzzles: [
    // the echo touches moon, star, sun; the cave wants it back to front
    { id: 'answering-stones', order: ['answer-sun', 'answer-star', 'answer-moon'], opens: 'answer-gate', objective: 1 },
  ],
  doors: [{ id: 'answer-gate', x: 19.4, y: 2.2, w: 1.2, h: 4.4 }],
  echoes: [
    { id: 'keeper-echo', kind: 'ghost', x: 5, y: 0, route: [{ x: 5 }, { x: 12, touch: 'answer-moon' }, { x: 8.4, touch: 'answer-star' }, { x: 15.6, touch: 'answer-sun' }, { x: 18 }] },
    { id: 'step-now-1', kind: 'path', presence: 'present', x: 26.3, y: -0.15, w: 2.2, h: 0.3 },
    { id: 'step-now-2', kind: 'path', presence: 'present', x: 29.3, y: -0.15, w: 2.2, h: 0.3 },
    { id: 'step-then-1', kind: 'path', presence: 'past', x: 35.7, y: -0.15, w: 2.2, h: 0.3 },
    { id: 'step-then-2', kind: 'path', presence: 'past', x: 38.7, y: -0.15, w: 2.2, h: 0.3 },
    { id: 'veil-road', kind: 'veil', x: 56, y: 4, w: 1.4, h: 8 },
    { id: 'listen-step-1', kind: 'path', x: 60, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'listen-step-2', kind: 'path', x: 62.5, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'shelf-step-1', kind: 'path', x: 70, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'shelf-step-2', kind: 'path', x: 72.5, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'veil-shelf', kind: 'veil', x: 77.2, y: 5.9, w: 1, h: 4 },
  ],
  collectibles: [
    {
      id: 'ruby-first', kind: 'ruby', x: 48, y: 1.2,
      lore: { title: 'The First Ruby', text: 'It is warm, and it ticks. "When the Engine first listened, time held its breath," Aaron reads from the wall. "Some of that breath fell here, and hardened." A Ruby. There are few of them, and the caves below keep more. Someone will know what they are worth.' },
    },
    {
      id: 'ruby-listening', kind: 'ruby', x: 62.5, y: 3.5, echoOnly: true,
      lore: { title: 'Ruby', text: 'It hung in the air above a step that is not there. Only someone who listens could have reached it.' },
    },
    {
      id: 'ruby-shelf', kind: 'ruby', x: 78.6, y: 4.8,
      lore: { title: 'Ruby', text: 'Hidden behind a wall that was never built. The best kind of hiding place.' },
    },
    {
      id: 'memory-wagons', kind: 'memory', x: 17.4, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · Forty Wagons', text: 'Ropes creak. Forty wagons go down into the dark with their lamps covered. "Why covered?" asks a young driver. "So it is not frightened," says the one in front. Nobody asks what "it" is.' },
    },
    {
      id: 'shard-chasm', kind: 'shard', x: 37.2, y: 1.7, presence: 'past',
      lore: { title: 'Time Shard', text: 'If you hold it to your ear you can hear yourself picking it up.' },
    },
    {
      id: 'log-listeners', kind: 'log', x: 60.6, y: 1.2,
      lore: { title: 'Data Log · The Listeners', text: '"Day nine. The Engine has begun to hear. Not us: everything. Every step ever taken in the world, all at once. We asked it to choose one moment and hold it. It asked us which one was the good one. Nobody here could agree."' },
    },
    {
      id: 'relic-bell', kind: 'relic', x: 66.9, y: 4.6,
      lore: { title: 'Chronari Relic · The Silent Bell', text: 'It has no clapper and never had. Ring it, and for a moment every other sound in the cave stops to look at you.' },
    },
    {
      id: 'memory-argument', kind: 'memory', x: 82.4, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · Which Moment', text: 'Two Chronari stand over a map of the whole world. "If it holds the hour before the flood, my city lives." "And mine is not founded yet." A third voice, quiet and polite: "Then I will choose."' },
    },
  ],
}, ROADS.l12);
