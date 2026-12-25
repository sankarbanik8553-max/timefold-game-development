import type { Lane } from '../../config/road';
import { ROADS } from './roads';
import { layRoad } from '../road';
import type { BlockDef, DecorDef, LevelDef, TriggerDef } from '../LevelData';
import { num } from '../../config/levels';

const LANES: Lane[] = [0, 1, 2];
export const ROOM = 18;
/** Where each remembering of the room begins. */
export const ROOMS = [3, 3 + ROOM, 3 + ROOM * 2, 3 + ROOM * 3];
/** The doorway that leads on, in each room; the last room has none. */
export const TRUE_DOOR: (Lane | null)[] = [2, 0, 1, null];
export const doorAt = (room: number): number => ROOMS[room] + 15;

const PIT = [6.4, 9.6];
/** The floor: one long ground with the same pit in every room. */
const edges = [-14, ...ROOMS.flatMap((x) => PIT.map((p) => x + p)), 98];
const floor: BlockDef[] = Array.from({ length: edges.length / 2 }, (_, i) => {
  const [a, b] = [edges[i * 2], edges[i * 2 + 1]];
  return { x: (a + b) / 2, y: -2, w: b - a, h: 4, style: 'ground' };
});
/** The same furniture every time. */
const furniture: DecorDef[] = ROOMS.flatMap((x): DecorDef[] => [
  { kind: 'inscription', x: x + 3, y: 0, z: -3.6 },
  { kind: 'lampPost', x: x + 5.4, y: 0, z: -3 },
  { kind: 'statue', x: x + 11.4, y: 0, z: -3.2 },
]);
const gateways: DecorDef[] = ROOMS.flatMap((_, k) => LANES.map((lane): DecorDef => ({
  kind: 'gateway', x: doorAt(k), y: 0, z: 0, lane,
  // the first room tells the truth with its lanterns, the third one lies
  dark: (k === 0 && lane === 2) || (k === 2 && lane === 2),
  // the second room: in the Past one of them was never built
  presence: k === 1 && lane === 0 ? 'present' : undefined,
})));
const wrongDoors: TriggerDef[] = ROOMS.flatMap((x, k) => {
  const lanes = LANES.filter((l) => l !== TRUE_DOOR[k]);
  return lanes.map((l): TriggerDef => ({ id: `back-${k}-${l}`, kind: 'warp', x: doorAt(k), y: 1.7, w: 0.6, h: 3.4, lanes: [l], to: { x: x + 1, y: 0.82 } }));
});

/**
 * Chapter 5 · Level 16 — "The Memory Labyrinth". The same room four times. Three doorways at its end,
 * one on each path; a wrong one leads back to where the room began. Something is always different,
 * and what is different is the way. Story: memories can lie.
 *   1. One lantern is out.
 *   2. One doorway is missing in the Past.
 *   3. The lanterns lie now. Echo Sight shows a sign over two doors, and none over the true one.
 *   4. All three lead back. The way goes over them, on steps only Echo Sight shows.
 * No fall and no wrong door costs more than a few steps. Optional: the room before the first room
 * (secret: walk back from the start), a relic, a Ruby, a shard, two memories, a log.
 */
export const MEMORY_LABYRINTH: LevelDef = layRoad({
  id: 'ch5-memory-labyrinth',
  number: num('ch5-memory-labyrinth'),
  stage: 16,
  chapter: 5,
  name: 'The Memory Labyrinth',
  subtitle: 'What is different is the way',
  environment: 'echoCaverns',
  spawn: { x: 1, y: 1 },
  bounds: { minX: -13.5, maxX: 98 },
  timeShift: true,
  intro: {
    title: 'The Memory Labyrinth',
    text: 'A room. Aaron walks through it, and comes into a room. The same lamp. The same statue. "Have we been here?" asks Nyra. The statue looks as if it had been asked before.',
  },
  outro: 'Behind the last door there is no room at all, only the cave, dark and cold and honest. Somebody has scratched a line into the rock: "It remembers wrong on purpose. Ask who taught it to."',
  objectives: [
    'Leave the room',
    'Leave the room again',
    'Do not trust the lanterns',
    'Find the door that never was',
    'Get out of the labyrinth',
    'Step into the open cave',
  ],
  blocks: [
    ...floor,
    { x: -13.5, y: 3, w: 1, h: 10, style: 'stone' },
    { x: 92, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 97.5, y: 6, w: 1, h: 12, style: 'stone' },
  ],
  triggers: [
    ...ROOMS.map((x, k): TriggerDef => ({ id: `cp-room-${k + 1}`, kind: 'checkpoint', x: x + 1, y: 1, w: 1.6, h: 3, objective: k })),
    ...wrongDoors,
    { id: 'hint-room-1', kind: 'hint', x: ROOMS[0] + 11, y: 1, w: 1.4, h: 3, text: 'Three doorways, one on each path. One of them is not like the others.' },
    { id: 'hint-room-2', kind: 'hint', x: ROOMS[1] + 11, y: 1, w: 1.4, h: 3, text: 'The same room. How did it look a thousand years ago?' },
    { id: 'hint-room-3', kind: 'hint', x: ROOMS[2] + 11, y: 1, w: 1.4, h: 3, text: 'A lamp can lie. An echo cannot. Which door has none?' },
    { id: 'hint-room-4', kind: 'hint', x: ROOMS[3] + 11, y: 1, w: 1.4, h: 3, text: 'Three doors, all alike. Perhaps none of them ever was the way. Look higher.' },
    {
      id: 'secret-before', kind: 'secret', x: -9.6, y: 1.4, w: 4, h: 3,
      lore: { title: 'The Room Before the First', text: 'Everyone who enters a labyrinth walks forward. Here stands the desk of the one who built it, and on it a sign: "Congratulations. You turned round."' },
    },
    { id: 'obj-out', kind: 'objective', x: 75, y: 1.5, w: 1.4, h: 5, objective: 4 },
    { id: 'goal', kind: 'goal', x: 92, y: 1.4, w: 1.6, h: 3, objective: 5 },
  ],
  decor: [
    ...furniture, ...gateways,
    { kind: 'inscription', x: -9.6, y: 0, z: -3 },
    { kind: 'crystals', x: -11.8, y: 0, z: -2.8 },
    { kind: 'crystals', x: 77, y: 0, z: -3.2, scale: 1.4 },
    { kind: 'arch', x: 89, y: 0, z: -3.2 },
  ],
  echoes: [
    { id: 'wall-before', kind: 'veil', x: -4.4, y: 4, w: 1.4, h: 8 },
    { id: 'sign-back', kind: 'symbol', x: doorAt(2), y: 3.9, glyph: 'moon', lanes: [0] },
    { id: 'sign-front', kind: 'symbol', x: doorAt(2), y: 3.9, glyph: 'moon', lanes: [2] },
    { id: 'over-1', kind: 'path', x: ROOMS[3] + 10.6, y: 1.25, w: 1.8, h: 0.3 },
    { id: 'over-2', kind: 'path', x: ROOMS[3] + 12.7, y: 2.65, w: 1.8, h: 0.3 },
    { id: 'sign-above', kind: 'symbol', x: doorAt(3), y: 4.6, glyph: 'star' },
  ],
  collectibles: [
    {
      id: 'memory-same', kind: 'memory', x: ROOMS[0] + 4, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Same Morning', text: 'A man wakes, drinks his tea, forgets his hat, comes back for it. He wakes, drinks his tea, forgets his hat. After a while you notice that the hat is not his.' },
    },
    {
      id: 'shard-pit', kind: 'shard', x: ROOMS[1] + 8, y: 1.9, presence: 'past',
      lore: { title: 'Time Shard', text: 'It hangs over the same pit in every room, but only in one of them it is true.' },
    },
    {
      id: 'relic-hat', kind: 'relic', x: -11, y: 1.3,
      lore: { title: 'Chronari Relic · A Hat', text: 'An ordinary hat. The label inside says: "Property of whoever remembers it."' },
    },
    {
      id: 'ruby-behind', kind: 'ruby', x: ROOMS[2] + 11.4, y: 0.9, lane: 0, echoOnly: true,
      lore: { title: 'Ruby', text: 'Three rooms you have passed this statue. In the fourth memory someone finally looked behind it.' },
    },
    {
      id: 'log-order', kind: 'log', x: ROOMS[3] + 4, y: 1.3, lane: 2,
      lore: { title: 'Data Log · Corrections', text: '"New instruction from above. The memory of the last meeting is to be corrected. Also the memory of this instruction." The rest of the page has been written over, many times, in the same hand.' },
    },
    {
      id: 'memory-glove', kind: 'memory', x: 77, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Clean Glove', text: 'A crystal is lifted out of its niche by a hand in a very clean glove, held against the light, and put back a little to the left of where it was.' },
    },
  ],
}, ROADS.l16);
