import { ROADS } from './roads';
import { layRoad } from '../road';
import type { Lane } from '../../config/road';
import type { BlockDef, DecorDef, EchoDef, LevelDef, UnstableDef } from '../LevelData';
import { num } from '../../config/levels';

/** Packed snow over a drop, laid without a gap: whoever runs is across before it falls. */
const thin = (id: string, from: number, n: number, w: number, top: number): UnstableDef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, x: from + w * (i + 0.5), y: top - 0.25, w: w - 0.06, h: 0.5, crumbles: {} }));

/**
 * The snowfield: which paths of each row lie on rock. Everything else is only drifted snow. He
 * changes path on the rows that carry two.
 */
export const FIRM: Lane[][] = [[1], [0, 1], [0], [0, 1], [1, 2], [2]];
export const FIELD = { x: 57, w: 2.6, top: 5.6 } as const;
const all: Lane[] = [0, 1, 2];
const row = (i: number) => ({ x: FIELD.x + FIELD.w * (i + 0.5), y: FIELD.top - 0.2, w: FIELD.w, h: 0.4 });
const rock: BlockDef[] = FIRM.flatMap((on, i) => on.map((l) => ({ ...row(i), style: 'snow' as const, lanes: [l] })));
const drift: EchoDef[] = FIRM.flatMap((on, i) => all.filter((l) => !on.includes(l)).map((l) => ({ id: `drift-${i}-${l}`, kind: 'mirage' as const, snow: true, lanes: [l], ...row(i) })));
/** Red flags of those who crossed it first. They stood in the Past. */
const flags: DecorDef[] = FIRM.map((on, i) => ({ kind: 'flag', x: row(i).x, y: FIELD.top, z: 0, lane: on.length === 1 ? on[0] : FIRM[i + 1].length === 1 ? FIRM[i + 1][0] : 1, presence: 'past' }));

/**
 * Chapter 6 · Level 20 — "The Ascending Frontier". Out of the caves into an enormous sky. The
 * ground here cannot decide whether it has already fallen: it breaks underfoot, and mends.
 *
 * Mandatory route — Aaron alone:
 *   1. The snow bridge (x 13–31): packed snow that falls just after each step. Run, do not stop.
 *   2. The falling stair (x 40–51): three steps of the same snow, up to the plateau.
 *   3. The snowfield (x 57–72.6): only some of it lies on rock. In the Past red flags stand where
 *      it carries; Echo Sight sees the hollow snow too, and only the firm snow has rock under it.
 *   4. The road (roads.ts) to the first camp.
 * Optional: a ledge above the stair, from the boulder on the back path (secret, relic), a Ruby, a Time Shard in the Past, two memories, a log.
 */
export const ASCENDING_FRONTIER: LevelDef = layRoad({
  id: 'ch6-ascending-frontier',
  number: num('ch6-ascending-frontier'),
  stage: 20,
  chapter: 6,
  name: 'The Ascending Frontier',
  subtitle: 'Run, and do not look down',
  environment: 'temporalPeaks',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 100 },
  timeShift: true,
  intro: {
    title: 'The Ascending Frontier',
    text: 'Light. After all those caves, so much light. The mountain goes up and up, and above it the sky has a crack in it like an old cup. Two deep lines run through the snow, side by side. Something very heavy was pulled up here, long ago.',
  },
  outro: 'Three tents, still standing, and a kettle over ashes that are still warm after a thousand years. The sled tracks go on, straight up. Beside them, one single pair of footprints, very neat. And above, a whole mountainside of snow is falling, and does not move.',
  objectives: [
    'Step out into the light',
    'Cross the snow before it falls',
    'Climb the falling stair',
    'Cross the snowfield',
    'Reach the first camp',
  ],
  blocks: [
    { x: 4, y: -2, w: 18, h: 4, style: 'ground' }, // -5 → 13
    { x: -5.5, y: 4, w: 1, h: 12, style: 'stone' },
    // --- the snow bridge 13 → 31
    { x: 35.5, y: -2, w: 9, h: 4, style: 'ground' }, // 31 → 40
    // --- the falling stair 40 → 51
    { id: 'high-ledge', x: 47.1, y: 8.3, w: 3.4, h: 0.4, style: 'ruinStone' },
    { id: 'boulder', x: 51.9, y: 6.15, w: 1.6, h: 1.1, style: 'ruinStone', lanes: [0] },
    { x: 54, y: 0.8, w: 6, h: 9.6, style: 'ground' }, // 51 → 57, top 5.6
    // --- the snowfield 57 → 72.6
    ...rock,
    { x: 86.3, y: 0.8, w: 27.4, h: 9.6, style: 'ground' }, // 72.6 → 100
    { x: 92, y: 5.7, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 99.5, y: 11.6, w: 1, h: 12, style: 'stone' },
  ],
  unstables: [
    ...thin('bridge', 13, 5, 3.6, 0),
    { id: 'stair-0', x: 42.4, y: 1.15, w: 2.8, h: 0.5, crumbles: { hold: 1.2 } },
    { id: 'stair-1', x: 45.8, y: 2.55, w: 2.8, h: 0.5, crumbles: { hold: 1.2 } },
    { id: 'stair-2', x: 49.2, y: 3.95, w: 3.2, h: 0.5, crumbles: { hold: 1.2 } },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'cp-bridge', kind: 'checkpoint', x: 9.4, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'hint-bridge', kind: 'hint', x: 8, y: 1, w: 1.4, h: 3, text: 'This snow cracks under your feet, falls, and mends again. Run across and do not stop.' },
    { id: 'cp-stair', kind: 'checkpoint', x: 33.4, y: 1, w: 1.6, h: 3, objective: 2 },
    { id: 'hint-stair', kind: 'hint', x: 36.6, y: 1, w: 1.4, h: 3, text: 'Three steps of the same snow. If one falls, wait: it comes back.' },
    { id: 'cp-field', kind: 'checkpoint', x: 53.9, y: 6.6, w: 1.6, h: 3, objective: 3 },
    { id: 'hint-field', kind: 'hint', x: 55.4, y: 6.6, w: 1.2, h: 3, text: 'Some of this snow lies on rock, some on nothing. Others crossed here once, and marked their way.' },
    { id: 'cp-far', kind: 'checkpoint', x: 74.2, y: 6.6, w: 1.4, h: 3 },
    {
      id: 'secret-ledge', kind: 'secret', x: 46.8, y: 9.6, w: 2.4, h: 2.4,
      lore: { title: 'The Look-out', text: 'A bench cut into the rock, just wide enough for two. From here they watched the Engine go up, day after day. Someone scratched the days into the stone. The last scratch is not finished.' },
    },
    { id: 'obj-camp', kind: 'objective', x: 76, y: 7, w: 1.4, h: 4, objective: 4 },
    { id: 'goal', kind: 'goal', x: 92, y: 7, w: 1.6, h: 3 },
  ],
  decor: [
    { kind: 'arch', x: -2, y: 0, z: -3.2 },
    { kind: 'flag', x: 6, y: 0, z: 0, lane: 0 },
    { kind: 'brokenPillar', x: 34.8, y: 0, z: -2.8 },
    { kind: 'rock', x: 38.4, y: 0, z: -2.8 },
    ...flags,
    { kind: 'flag', x: 54, y: 5.6, z: 0, lane: 0, presence: 'past' },
    { kind: 'floatingRock', x: 22, y: 6.4, z: -7, scale: 1.6 },
    { kind: 'floatingRock', x: 64, y: 12, z: -8, scale: 2 },
    { kind: 'tent', x: 86, y: 5.6, z: -3.4, presence: 'present' },
    { kind: 'tent', x: 86, y: 5.6, z: -3.4, presence: 'past' },
    { kind: 'tent', x: 95.6, y: 5.6, z: -3.4, presence: 'present' },
    { kind: 'tent', x: 95.6, y: 5.6, z: -3.4, presence: 'past' },
  ],
  echoes: drift,
  collectibles: [
    {
      id: 'memory-sled', kind: 'memory', x: 5, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Sled', text: 'Forty people pull on ropes. On the sled, under a cloth, something hums to keep them in step. When the smallest of them stumbles, the humming stops until she is up again.' },
    },
    {
      id: 'shard-under', kind: 'shard', x: 38.6, y: 1, presence: 'past', lane: 0,
      lore: { title: 'Time Shard', text: 'Cold as a star. In it, a snowflake has been about to land for a very long time.' },
    },
    {
      id: 'relic-mitten', kind: 'relic', x: 46.2, y: 9.3,
      lore: { title: 'Chronari Relic · One Mitten', text: 'Red wool, a child\'s size. A name is sewn inside, and under the name: "If found, please wait here. She always comes back."' },
    },
    {
      id: 'ruby-field', kind: 'ruby', x: 74.6, y: 6.5, lane: 2, echoOnly: true,
      lore: { title: 'Ruby', text: 'A drop of red under the snow, exactly where the last flag fell over.' },
    },
    {
      id: 'log-flags', kind: 'log', x: 55.8, y: 6.7, lane: 2,
      lore: { title: 'Data Log · Pathfinder, Day 9', text: '"We mark the firm snow with red. The gentleman in the clean gloves asks why we do not simply go back and choose a day when nobody falls. I said: because then nobody would have crossed."' },
    },
    {
      id: 'memory-gloves', kind: 'memory', x: 84, y: 7.1, echoOnly: true,
      lore: { title: 'Memory Fragment · Tea', text: 'A man sits alone by the fire with his gloves on. The others laugh by the second tent. He holds his cup out to the thing under the cloth. "Show me again," he says. "Only the good one."' },
    },
  ],
}, ROADS.l20);
