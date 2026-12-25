import type { Lane } from '../../config/road';
import { ROADS } from './roads';
import { layRoad } from '../road';
import type { BlockDef, EchoDef, LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/** The song in the window: high is the path behind, low the one in front. One note for each pane of the glass floor. */
export const CATHEDRAL_SONG: Lane[] = [1, 0, 0, 1, 2, 2];
export const PANE = 3;
export const GLASS_FROM = 22;

/** Panes that carry: the one he comes on and the one he leaves on. All others are only remembered. */
const carries = CATHEDRAL_SONG.map((to, i) => new Set<Lane>([CATHEDRAL_SONG[i - 1] ?? 1, to]));
const pane = (i: number) => ({ x: GLASS_FROM + PANE * (i + 0.5), y: -0.2, w: PANE - 0.08, h: 0.4 });
const LANES: Lane[] = [0, 1, 2];
const glass: BlockDef[] = carries.flatMap((on, i) => LANES.filter((l) => on.has(l)).map((l) => ({ ...pane(i), style: 'pane' as const, lanes: [l] })));
const remembered: EchoDef[] = carries.flatMap((on, i) => LANES.filter((l) => !on.has(l)).map((l) => ({ id: `pane-${i}-${l}`, kind: 'mirage' as const, ...pane(i), lanes: [l] })));

/**
 * Chapter 5 · Level 14 — "The Crystal Cathedral", reached by the Forgotten Passage. The way goes up.
 * Story: the Chronari feared forgetting more than death, so they taught crystal to remember for them.
 *
 * Mandatory route — Aaron alone:
 *   1. The glass floor (x 22–40): three paths of glass, but some panes are only remembered. The song
 *      in the window says which path carries (high = behind, low = in front); Echo Sight shows it too.
 *   2. The climb (x 50–60): two lifts up to the choir, 8 m higher.
 *   3. The lamp (x 44–70): it burned only in the Past. Turn its light up to the choir, then to the door.
 *   4. Three organ pipes (x 78): one of them was never there. It is the one that gives no echo.
 *   5. The road (roads.ts) to the great crystal.
 * Optional: the bell ringer's loft (secret, relic), a Ruby on the path nobody takes, a Time Shard in
 * the Past, two memories, a data log.
 */
export const CRYSTAL_CATHEDRAL: LevelDef = layRoad({
  id: 'ch5-crystal-cathedral',
  number: num('ch5-crystal-cathedral'),
  stage: 14,
  chapter: 5,
  name: 'The Crystal Cathedral',
  subtitle: 'Follow the song upward',
  environment: 'echoCaverns',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 110 },
  timeShift: true,
  intro: {
    title: 'The Forgotten Passage',
    text: 'Behind the well a road was walled up from the other side. It climbs. At its end stands a hall as tall as a mountain, all of crystal, and every crystal is humming the same six notes.',
  },
  outro: 'The great crystal fills with light from the bottom to the top. For a moment every voice in it speaks at once, and what they say is only names. Thousands of names. Then, very softly, the last one: "Aaron."',
  objectives: [
    'Go into the cathedral',
    'Cross the floor of glass',
    'Climb to the choir',
    'Bring light to the choir door',
    'Find the pipe that was never there',
    'Follow the song',
    'Light the great crystal',
  ],
  blocks: [
    { x: 8.5, y: -2, w: 27, h: 4, style: 'ground' }, // -5 → 22
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    ...glass, // 22 → 40
    { x: 50, y: -2, w: 20, h: 4, style: 'ground' }, // 40 → 60
    { x: 85, y: 2, w: 50, h: 12, style: 'ground' }, // 60 → 110, top 8
    { id: 'half-way', x: 54.2, y: 4, w: 2.6, h: 0.4, style: 'ruinStone' },
    { id: 'loft', x: 66.4, y: 12.2, w: 4.6, h: 0.4, style: 'ruinStone' },
    { id: 'loft-step', x: 62, y: 8.6, w: 2, h: 1.2, style: 'ruinStone' },
    { id: 'pipe-middle', x: 78, y: 11, w: 1.4, h: 6, style: 'ruinStone', lanes: [1] },
    { id: 'pipe-front', x: 78, y: 11, w: 1.4, h: 6, style: 'ruinStone', lanes: [2] },
    { x: 104, y: 8.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 109.5, y: 14, w: 1, h: 12, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0.8, y: 1, w: 1.6, h: 3 },
    { id: 'hint-window', kind: 'hint', x: 12.4, y: 1, w: 2, h: 3, text: 'Six lights: high, middle, low. Six panes of glass ahead, on three paths…', objective: 1 },
    { id: 'cp-glass', kind: 'checkpoint', x: 20, y: 1, w: 1.6, h: 3, objective: 1 },
    { id: 'cp-lifts', kind: 'checkpoint', x: 42, y: 1, w: 1.6, h: 3, objective: 2 },
    { id: 'hint-lamp', kind: 'hint', era: 'present', x: 44.6, y: 1, w: 1.6, h: 3, text: 'The lamp is cold. It burned here once, long ago.' },
    { id: 'cp-choir', kind: 'checkpoint', x: 62.6, y: 9, w: 1.4, h: 3, objective: 3 },
    { id: 'hint-pipes', kind: 'hint', x: 74.4, y: 9, w: 1.6, h: 3, text: 'Three great pipes close the way. Only two of them give back an echo.' , objective: 4 },
    {
      id: 'secret-loft', kind: 'secret', x: 66.6, y: 13.6, w: 2.6, h: 2,
      lore: { title: 'The Bell Ringer\'s Loft', text: 'A chair, a rope, and scratched into the wood one mark for every day the bell was rung. The marks stop in the middle of a row.' },
    },
    { id: 'obj-road', kind: 'objective', x: 82, y: 9, w: 1.4, h: 4, objective: 5 },
    { id: 'goal', kind: 'goal', x: 104, y: 9.4, w: 1.6, h: 3, objective: 6 },
  ],
  decor: [
    { kind: 'arch', x: 6, y: 0, z: -3.2 },
    { kind: 'songWindow', x: 13.4, y: 0, z: -3.2, notes: CATHEDRAL_SONG },
    { kind: 'crystals', x: 3, y: 0, z: -3, scale: 1.3 },
    { kind: 'crystals', x: 18.6, y: 0, z: -3.4, scale: 1.6 },
    { kind: 'crystals', x: 48.6, y: 0, z: -3.6, scale: 1.8 },
    { kind: 'inscription', x: 57, y: 0, z: -3.4 },
    { kind: 'arch', x: 71, y: 8, z: -3.2 },
    { kind: 'crystals', x: 73.4, y: 8, z: -3.4, scale: 1.5 },
    { kind: 'statue', x: 81.4, y: 8, z: -3 },
    { kind: 'crystals', x: 84.6, y: 8, z: -3.4, scale: 1.8 },
    { kind: 'crystals', x: 100.4, y: 8, z: -3.4, scale: 2 },
    { kind: 'crystals', x: 106.8, y: 8, z: -3.4, scale: 2.2 },
  ],
  interactables: [
    { id: 'choir-low', kind: 'prism', x: 48, y: 0, facings: ['right', 'up'] },
    { id: 'choir-high', kind: 'prism', x: 67, y: 8, facings: ['up', 'right'] },
  ],
  mirrors: [{ id: 'choir-mirror', x: 48, y: 9.5, dir: 'right' }],
  beams: [
    { id: 'beam-choir', x: 44.6, y: 1.5, dir: 'right', worksIn: 'past', route: ['choir-low', 'choir-mirror', 'choir-high'], receiver: { x: 70.4, y: 9.5 }, opens: 'choir-door' },
  ],
  doors: [{ id: 'choir-door', x: 72, y: 12.5, w: 1.2, h: 9 }],
  movers: [
    { id: 'lift-low', x: 51.2, y: -0.12, w: 2.6, h: 0.25, dx: 0, dy: 4.2, period: 6 },
    { id: 'lift-high', x: 57.8, y: 4.08, w: 2.6, h: 0.25, dx: 0, dy: 4, period: 6 },
  ],
  echoes: [
    ...remembered,
    { id: 'pipe-back', kind: 'veil', x: 78, y: 11, w: 1.4, h: 6, lanes: [0] },
    { id: 'loft-echo', kind: 'path', x: 63.4, y: 10.6, w: 1.6, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-names', kind: 'memory', x: 9, y: 1.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Names', text: 'A long line of people waits in front of a crystal no bigger than a loaf. Each leans in and says one name. Not their own. Somebody they are afraid of forgetting.' },
    },
    {
      id: 'ruby-aside', kind: 'ruby', x: 47, y: 0.9, lane: 2,
      lore: { title: 'Ruby', text: 'It lay on the path nobody takes. Somebody must have hoped that you look around.' },
    },
    {
      id: 'shard-lamp', kind: 'shard', x: 54.2, y: 5.4, presence: 'past',
      lore: { title: 'Time Shard', text: 'Warm, like a lamp that was put out a moment ago. A moment, or a thousand years.' },
    },
    {
      id: 'relic-rope', kind: 'relic', x: 65.2, y: 13.4,
      lore: { title: 'Chronari Relic · The Bell Rope', text: 'Pull it, and somewhere a bell rings that was melted down long ago. It is always exactly on time.' },
    },
    {
      id: 'log-glass', kind: 'log', x: 75.6, y: 9.4, lane: 2,
      lore: { title: 'Data Log · Glass', text: '"Crystal keeps what it hears, but it keeps no order. Ask it for a floor and it gives you every floor it ever was. So we wrote the true one down as a song. A song you do not forget."' },
    },
    {
      id: 'memory-below', kind: 'memory', x: 84, y: 9.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The One Who Followed', text: 'A traveller with a lantern and a heavy pack stops at the walled-up road. They write on the stone: "If you can read this, I was right, and I should not have gone alone."' },
    },
  ],
}, ROADS.l14);
