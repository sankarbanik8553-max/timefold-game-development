import type { Lane } from '../../config/road';
import { ROADS } from './roads';
import { layRoad } from '../road';
import type { BlockDef, EchoDef, LevelDef, MoverDef, TriggerDef } from '../LevelData';
import { num } from '../../config/levels';

const LANES: Lane[] = [0, 1, 2];
const TOP = 8;
const wheel: MoverDef[] = [0, 1, 2, 3].map((k) => ({ id: `wheel-${k}`, x: 21, y: 4.4, w: 2.6, h: 0.25, dx: 0, dy: 0, orbit: 5.4, period: 16, start: k / 4 }));

/** The floor of light: which paths carry, row by row. The way changes path twice. */
export const CARRIES: Lane[][] = [[1], [1, 2], [2], [1, 2], [0, 1], [0]];
export const rowAt = (i: number): number => 39.4 + 2.7 * i;
const row = (i: number) => ({ x: rowAt(i), y: TOP - 0.15, w: 2.5, h: 0.3 });
const panes: BlockDef[] = CARRIES.flatMap((on, i) => on.map((l) => ({ ...row(i), style: 'pane' as const, lanes: [l] })));
const lies: EchoDef[] = CARRIES.flatMap((on, i) => LANES.filter((l) => !on.includes(l)).map((l) => ({ id: `lie-${i}-${l}`, kind: 'mirage' as const, ...row(i), lanes: [l] })));

/** The doorway that leads on: the one the Past has never seen. */
export const DOOR_X = 63;
export const TRUE_DOOR: Lane = 2;
const back: TriggerDef[] = LANES.filter((l) => l !== TRUE_DOOR).map((l) => ({ id: `back-${l}`, kind: 'warp', x: DOOR_X, y: TOP + 1.7, w: 0.6, h: 3.4, lanes: [l], to: { x: 56, y: TOP + 0.82 } }));

/**
 * Chapter 5 · Level 19 — "The Guardian of the Caverns". The last climb, and the real Echo Guardian.
 * Everything the caverns taught comes back once, short: the great wheel (17), the floor that lies
 * (14), the three doorways (16), the beat (18). Then the road, the Guardian and the third Time Spear
 * (src/bosses/GuardianConfig.ts). Story: whose voice was cut out of the well.
 * Aaron alone can do all of it. Optional: the singer's box beside the wheel (secret, relic), a Ruby,
 * a shard, two memories, a log.
 */
export const GUARDIAN_OF_THE_CAVERNS: LevelDef = layRoad({
  id: 'ch5-guardian-of-the-caverns',
  number: num('ch5-guardian-of-the-caverns'),
  stage: 19,
  chapter: 5,
  name: 'The Guardian of the Caverns',
  subtitle: 'Everything you have learned, once more',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 108 },
  timeShift: true,
  rhythm: { from: 66, to: 83, every: 5, warn: 1.5 },
  intro: {
    title: 'The Guardian of the Caverns',
    text: 'The last stair of the caverns goes up, and the caverns do not want to let you go. Every trick they know is waiting on it, one after another, like old friends at a farewell. At the top someone is humming.',
  },
  outro: 'The Guardian steps aside. Behind it is a door, behind the door is wind, and in the wind, after nineteen roads under leaves and water and stone, there is the sky.',
  chapterEnding: {
    title: 'The Voice That Was Cut Out',
    text: 'The Guardian gives back what it kept: one voice, cut out of every memory with great care. It is the Engine\'s. "I counted all their futures," it says, "and he asked me to keep only his." Who he is, it cannot say. That word is gone, everywhere, even here. But far above, on the peaks where the sky broke, something still remembers it.',
  },
  objectives: [
    'Follow the humming',
    'Ride the great wheel up',
    'Cross the floor of light',
    'Find the doorway that is new',
    'Go with the beat',
    'Climb to the deepest hall',
    'Enter the hall',
    'Answer the Echo Guardian',
    'Take the Time Spear',
  ],
  blocks: [
    { x: 4.5, y: -2, w: 19, h: 4, style: 'ground' }, // -5 → 14
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    { id: 'singers-box', x: 12.2, y: 6.6, w: 3.2, h: 0.4, style: 'ruinStone' },
    // --- the great wheel 14 → 28
    { x: 33, y: 2, w: 10, h: 12, style: 'ground' }, // 28 → 38, top 8
    // --- the floor of light 38 → 54.3
    ...panes,
    { x: 61.15, y: 2, w: 13.7, h: 12, style: 'ground' }, // 54.3 → 68
    // --- the beat 68 → 80.8
    { x: 70.6, y: TOP - 0.3, w: 2.8, h: 0.6, style: 'bridge', presence: 'past' },
    { x: 74.4, y: TOP - 0.3, w: 2.8, h: 0.6, style: 'ruinStone' },
    { x: 78.2, y: TOP - 0.3, w: 2.8, h: 0.6, style: 'bridge', presence: 'present' },
    { x: 94.4, y: 2, w: 27.2, h: 12, style: 'ground' }, // 80.8 → 108
    { x: 102.6, y: TOP + 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 108.5, y: TOP + 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'cp-wheel', kind: 'checkpoint', x: 9, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'hint-wheel', kind: 'hint', x: 11, y: 1, w: 1.2, h: 3, text: 'You know this wheel. Ride it up to the ledge. (Someone sat beside it once.)' },
    { id: 'cp-light', kind: 'checkpoint', x: 34, y: TOP + 1, w: 1.6, h: 3, objective: 2 },
    { id: 'hint-light', kind: 'hint', x: 36.4, y: TOP + 1, w: 1.2, h: 3, text: 'Some of this floor is only remembered. Echo Sight sees through what carries nobody.' },
    { id: 'cp-doors', kind: 'checkpoint', x: 56, y: TOP + 1, w: 1.4, h: 3, objective: 3 },
    { id: 'hint-doors', kind: 'hint', x: 59, y: TOP + 1, w: 1.2, h: 3, text: 'Three doorways, all alike. One of them was built much later than the others.' },
    ...back,
    { id: 'cp-beat', kind: 'checkpoint', x: 65.4, y: TOP + 1, w: 1.4, h: 3, objective: 4 },
    { id: 'cp-road', kind: 'checkpoint', x: 82.4, y: TOP + 1, w: 1.4, h: 3, objective: 5 },
    {
      id: 'secret-box', kind: 'secret', x: 11.8, y: 8, w: 2.2, h: 2,
      lore: { title: 'Hidden Place · The Singer\'s Box', text: 'A stool, a glass of water a thousand years dry, a note pinned to the wall: "It sleeps better when somebody sings. Whoever has the night shift: please sing." Under it a long list of names, and next to each one a song.' },
    },
    { id: 'cp-guardian', kind: 'checkpoint', x: 87.2, y: TOP + 1, w: 1.4, h: 3, objective: 6 },
    { id: 'goal', kind: 'goal', x: 102.6, y: TOP + 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'statue', x: 5.4, y: 0, z: -3 },
    { kind: 'crystals', x: 2.4, y: 0, z: -3, scale: 1.3 },
    { kind: 'wheel', x: 21, y: 4.4, z: -3.6, scale: 5.4 },
    { kind: 'arch', x: 36, y: TOP, z: -3.4 },
    { kind: 'inscription', x: 57.6, y: TOP, z: -3.2 },
    ...LANES.map((lane) => ({ kind: 'gateway' as const, x: DOOR_X, y: TOP, z: 0, lane, presence: lane === TRUE_DOOR ? ('present' as const) : undefined })),
    { kind: 'arch', x: 66.6, y: TOP, z: -3.4 },
    { kind: 'inscription', x: 91, y: TOP, z: -3 },
    { kind: 'crystals', x: 95, y: TOP, z: -3.2, scale: 1.6 },
    { kind: 'inscription', x: 99, y: TOP, z: -3 },
    { kind: 'crystals', x: 106, y: TOP, z: -3.2, scale: 1.6 },
  ],
  movers: wheel,
  echoes: lies,
  collectibles: [
    {
      id: 'memory-hum', kind: 'memory', x: 6.6, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Night Shift', text: 'A young engineer sings to a machine as big as a cathedral, out of tune, blushing. After the second verse the machine joins in. It is also out of tune. Neither of them ever tells anyone.' },
    },
    {
      id: 'relic-glass', kind: 'relic', x: 11.4, y: 7.8,
      lore: { title: 'Chronari Relic · The Song List', text: 'Two hundred names, two hundred songs. The last line has a song, and where the name should be, a neat rectangular hole.' },
    },
    {
      id: 'shard-light', kind: 'shard', x: rowAt(3), y: TOP + 1.2, lane: 2,
      lore: { title: 'Time Shard', text: 'It lies on a floor that is there, between two that are not.' },
    },
    {
      id: 'ruby-door', kind: 'ruby', x: 57.6, y: TOP + 0.9, lane: 0, echoOnly: true,
      lore: { title: 'Ruby', text: 'Behind the one place in this room nobody looks at, because there is no door in it.' },
    },
    {
      id: 'log-hole', kind: 'log', x: 60.6, y: TOP + 1.3, lane: 0,
      lore: { title: 'Data Log · The Order of Removal', text: '"All recordings of the voice are to be cut. Reason: it causes distress to staff." In the margin, small and furious: "It did not cause distress. It asked for HELP."' },
    },
    {
      id: 'memory-only-his', kind: 'memory', x: 84.4, y: TOP + 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · A Polite Request', text: 'Scissors, very sharp, held by a clean glove. A ribbon of sound is lifted out of the light and cut. For a moment the ribbon sings, one small word, twice. Then it is put into a box, and the box is labelled "nothing".' },
    },
  ],
}, ROADS.l19);
