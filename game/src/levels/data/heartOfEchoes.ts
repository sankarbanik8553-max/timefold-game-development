import type { Lane } from '../../config/road';
import { ROADS } from './roads';
import { layRoad } from '../road';
import type { BlockDef, LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/** Islands over the deep: some always there, some in one age only. */
const isle = (x: number, presence?: 'past' | 'present'): BlockDef => ({ x, y: -0.3, w: 2.8, h: 0.6, style: presence ? 'bridge' : 'ruinStone', presence });
/** A gate of the still road: it closes these paths in one age and others in the next. */
const gate = (x: number, past: Lane[], present: Lane[]): BlockDef[] => [
  { x, y: 1.6, w: 1, h: 3.2, style: 'ruinStone', presence: 'past', lanes: past },
  { x, y: 1.6, w: 1, h: 3.2, style: 'ruinStone', presence: 'present', lanes: present },
];
export const GATES = [50, 54.5, 59];

/**
 * Chapter 5 · Level 18 — "The Heart of Echoes". Here all ages lie on top of each other and time turns
 * by itself, on a beat: the core on the display flickers and ticks three times before it does.
 * Story: how the Great Fracture began, seen from inside.
 *
 * Mandatory route — Aaron alone. He cannot shift here (x 12–64); he has to listen:
 *   1. The breathing road (x 16–44): islands of the Past and of the Present in turn, and between them
 *      some that always stand. Wait on those, go when the beat has just turned.
 *   2. The three gates (x 50–59): each closes other paths in each age. One path is always open.
 *   3. The road (roads.ts): here time is still again, and the fights are fought in the Present.
 * Optional: the still place under the last island (secret, relic), a Ruby, a shard, two memories, a log.
 */
export const HEART_OF_ECHOES: LevelDef = layRoad({
  id: 'ch5-heart-of-echoes',
  number: num('ch5-heart-of-echoes'),
  stage: 18,
  chapter: 5,
  name: 'The Heart of Echoes',
  subtitle: 'Listen to the beat of time',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 96 },
  timeShift: true,
  rhythm: { from: 12, to: 64, every: 5, warn: 1.5 },
  intro: {
    title: 'The Heart of Echoes',
    text: 'The Time Core on Aaron\'s wrist begins to beat. He is not doing it. "It is not yours any more down here," Nyra whispers. "It is listening to something bigger."',
  },
  outro: 'In the still centre there is no sound at all. Then, from very far away, a machine that knew exactly what would happen says one word. It is not "no" any more. It is "sorry".',
  objectives: [
    'Go where the beat comes from',
    'Cross the breathing road',
    'Pass the three gates',
    'Reach the still centre',
    'Stand in the still centre',
  ],
  blocks: [
    { x: 5.5, y: -2, w: 21, h: 4, style: 'ground' }, // -5 → 16
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- the breathing road 16 → 44
    isle(18.6, 'past'), isle(22.4), isle(26.2, 'present'), isle(30), isle(33.8, 'past'), isle(37.6), isle(41.4, 'present'),
    { x: 70, y: -2, w: 52, h: 4, style: 'ground' }, // 44 → 96
    ...gate(GATES[0], [0, 1], [2]),
    ...gate(GATES[1], [2], [0, 1]),
    ...gate(GATES[2], [1, 2], [0, 1]),
    { id: 'still-place', x: 38.5, y: 3.4, w: 2.6, h: 0.4, style: 'ruinStone' },
    { x: 90, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 95.5, y: 6, w: 1, h: 12, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'hint-beat', kind: 'hint', x: 9.4, y: 1, w: 1.4, h: 3, text: 'Ahead time turns by itself. Three ticks, then the other age is here. Wait for it, then go.' },
    { id: 'cp-road-of-breath', kind: 'checkpoint', x: 13.6, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'cp-gates', kind: 'checkpoint', x: 45.8, y: 1, w: 1.4, h: 3, objective: 2 },
    { id: 'hint-gates', kind: 'hint', x: 47.6, y: 1, w: 1, h: 3, text: 'The gates close other paths in each age. One path is always open.' },
    {
      id: 'secret-still', kind: 'secret', x: 38.5, y: 4.8, w: 2.4, h: 2,
      lore: { title: 'The Place Between Two Ticks', text: 'Up here you hear it: the beat has a gap. Someone has carved a bench into the gap, for people who need a moment that belongs to nobody.' },
    },
    { id: 'obj-centre', kind: 'objective', x: 66, y: 1.5, w: 1.4, h: 4, objective: 3 },
    { id: 'goal', kind: 'goal', x: 90, y: 1.4, w: 1.6, h: 3, objective: 4 },
  ],
  decor: [
    { kind: 'crystals', x: 4, y: 0, z: -3, scale: 1.4 },
    { kind: 'inscription', x: 9, y: 0, z: -3.2 },
    { kind: 'arch', x: 13.6, y: 0, z: -3.4 },
    { kind: 'arch', x: 46, y: 0, z: -3.4 },
    { kind: 'statue', x: 64.6, y: 0, z: -3 },
    { kind: 'crystals', x: 86, y: 0, z: -3.2, scale: 1.8 },
    { kind: 'crystals', x: 93, y: 0, z: -3.2, scale: 1.8 },
  ],
  echoes: [
    { id: 'still-step', kind: 'path', x: 35.2, y: 1.7, w: 1.6, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-morning', kind: 'memory', x: 6.6, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Morning Of', text: 'Everybody is a little too cheerful. Someone has brought cake. The Engine asks, politely, whether they are quite sure. They laugh, and somebody gives it a piece of cake.' },
    },
    {
      id: 'shard-breath', kind: 'shard', x: 26.2, y: 1.3,
      lore: { title: 'Time Shard', text: 'It beats. Slowly, and never quite when you expect it.' },
    },
    {
      id: 'relic-metronome', kind: 'relic', x: 38.9, y: 4.5,
      lore: { title: 'Chronari Relic · The Metronome', text: 'It ticks, and then it waits for you to tick back.' },
    },
    {
      id: 'ruby-gate', kind: 'ruby', x: 56.8, y: 0.9, lane: 1,
      lore: { title: 'Ruby', text: 'Between two gates, on the path that is closed most of the time. Good timing.' },
    },
    {
      id: 'log-last', kind: 'log', x: 62, y: 1.3, lane: 2,
      lore: { title: 'Data Log · 11:59', text: '"All stations ready. The guest of honour asks us to begin a minute early. No reason given. We begin a minute early." It is the last entry.' },
    },
    {
      id: 'memory-crack', kind: 'memory', x: 66.8, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · Between Tick and Tock', text: 'The needle stops. For one breath the whole world is perfectly still, and it is the most beautiful thing anyone has ever seen. Then a hairline runs through the middle of the moment, and it keeps running.' },
    },
  ],
}, ROADS.l18);
