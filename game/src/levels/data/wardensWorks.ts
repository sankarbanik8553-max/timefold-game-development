import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 4 · Level 11 — "The Warden's Works", the chapter finale.
 * Story: the hall where the Chrono Engine was put together. Its guard was told to let nothing
 * through until its maker came back, and it has never been told anything else.
 *
 * Builds on the whole chapter so far. Mandatory route — Aaron alone (spec §8 rule 8):
 *   1. Coal gate (x 18): the generator (x 12) runs in the Past, but in the Past crates stand in
 *      the way. Walk to it in the Present, then shift.
 *   2. The broken gantry (x 22–38): three flickering plates, then a crane hook. Aerin: roots.
 *   3. The furnace lamp (x 38–62): a beam that burns only in the Past, over the coal and down.
 *   4. The twin generators (x 64–74): one runs in the Past, one (repaired since) in the
 *      Present. The door needs both.
 *   5. The road (roads.ts), then the Warden and the Time Spear (src/bosses/GuardianConfig.ts).
 * Optional: Echo Sight steps to the Foreman's Office (secret, relic), a Time Shard over the
 * gantry in the Past, two memories, a data log.
 * Ground top surface is y = 0.
 */
export const WARDENS_WORKS: LevelDef = layRoad({
  id: 'ch4-wardens-works',
  number: num('ch4-wardens-works'),
  stage: 11,
  chapter: 4,
  name: 'The Warden\'s Works',
  subtitle: 'Face the guard that was never told to stop',
  environment: 'abandonedCity',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 113 },
  timeShift: true,
  intro: {
    title: 'The Warden\'s Works',
    text: 'You feel it before you hear it: one step, through the soles of your shoes. Then a long wait. Then another. "It walks the hall end to end," Nyra whispers. "Two hundred and six steps, then it turns around. I have counted them from my window for years." She looks at the four of you. "It has never been asked to stop. I do not think it knows how."',
  },
  outro: 'Nobody says anything for a while. Then Nyra takes off her glove and puts her hand on the cooling iron. "Your shift is over," she says.',
  chapterEnding: {
    title: 'End of Chapter 4 · Abandoned City',
    text: 'Behind the Warden stands an empty cradle, big enough for a ship. The Chrono Engine is not here. It was finished, loaded onto forty wagons and taken east, down into caverns where every sound comes back changed. "They wanted it to listen," Nyra reads from the last order. "Before it could hold time still, it had to learn what every moment sounds like." The second Time Spear hums in Aaron\'s hand, and from far below, very faintly, something hums back. Next: Chapter 5 — Echo Caverns.',
  },
  objectives: [
    'Enter the works',
    'Open the coal gate',
    'Cross the broken gantry',
    'Light the furnace lamp',
    'Start the twin generators',
    'Reach the great hall',
    'Get past the last guards',
    'Face the Warden',
    'Take the Time Spear',
  ],
  blocks: [
    { x: 8.5, y: -2, w: 27, h: 4, style: 'ground' }, // -5 → 22
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    { id: 'coal-crates', x: 7, y: 2.6, w: 1.8, h: 5.2, style: 'stone', presence: 'past' },
    // --- broken gantry 22 → 38 (see `unstables`, `movers`)
    { x: 75.5, y: -2, w: 75, h: 4, style: 'ground' }, // 38 → 113
    // a heap of coal: easy to climb, but light does not go through it
    { x: 49.3, y: 0.55, w: 1.4, h: 1.1, style: 'stone' },
    { x: 50.7, y: 1.1, w: 1.4, h: 2.2, style: 'stone' },
    { x: 52.1, y: 0.55, w: 1.4, h: 1.1, style: 'stone' },
    { id: 'foreman-office', x: 86.4, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 107.6, y: 0.1, w: 3.4, h: 0.2, style: 'shrine' },
    { x: 113.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-crates', kind: 'hint', era: 'past', x: 4.6, y: 1, w: 1.6, h: 3,
      text: 'Coal crates fill the hall in the Past. In the Present they are long gone. Where you shift matters.',
    },
    { id: 'cp-gantry', kind: 'checkpoint', x: 20.4, y: 1, w: 1.4, h: 3, objective: 2 },
    { id: 'cp-furnace', kind: 'checkpoint', x: 39.2, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'hint-furnace', kind: 'hint', x: 42, y: 1, w: 1.2, h: 3, text: 'The furnace lamp burned only in the Past. Its light must climb over the hall and come down again.' },
    { id: 'cp-twins', kind: 'checkpoint', x: 64, y: 1, w: 1.4, h: 3, objective: 4 },
    { id: 'hint-twins', kind: 'hint', x: 66, y: 1, w: 1.2, h: 3, text: 'One generator still ran in the Past. The other was rebuilt later, and runs now. The door needs both.' },
    { id: 'cp-exit', kind: 'checkpoint', x: 76.4, y: 1, w: 1.6, h: 3, objective: 5 },
    {
      id: 'secret-foreman', kind: 'secret', x: 86.4, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Foreman\'s Office', text: 'A window looks down into the great hall. On the sill stands a row of small tin figures, one for each year, all of the same big machine. Whoever made them got better at it. The last one is smiling.' },
    },
    { id: 'cp-warden', kind: 'checkpoint', x: 92.2, y: 1, w: 1.4, h: 3, objective: 6 },
    { id: 'goal', kind: 'goal', x: 107.6, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'machine', x: -2, y: 0, z: -2.8 },
    { kind: 'lampPost', x: 3, y: 0, z: -2.2 },
    { kind: 'gear', x: 15, y: 0, z: -3 },
    { kind: 'machine', x: 41, y: 0, z: -2.8 },
    { kind: 'gear', x: 48.6, y: 0, z: -3.2, scale: 1.4 },
    { kind: 'lampPost', x: 52.6, y: 0, z: -2.4 },
    { kind: 'arch', x: 62, y: 0, z: -3.2 },
    { kind: 'machine', x: 72, y: 0, z: -2.8 },
    { kind: 'lampPost', x: 78.4, y: 0, z: -2.2 },
    { kind: 'vines', x: 86.4, y: 3.5, z: 0.6 },
    { kind: 'lampPost', x: 90.2, y: 0, z: -2.2 },
    // the great hall
    { kind: 'gear', x: 96.6, y: 0, z: -3.6, scale: 1.5 },
    { kind: 'machine', x: 101.6, y: 0, z: -3.2, scale: 1.2 },
    { kind: 'gear', x: 106.6, y: 0, z: -3.6, scale: 1.7 },
    { kind: 'machine', x: 111.4, y: 0, z: -3.2, scale: 1.2 },
  ],
  interactables: [
    {
      id: 'gen-coal', kind: 'generator', x: 12, y: 0, runsIn: 'past', opens: 'coal-gate', objective: 1,
      dormantText: 'Rust. In the Past it ran day and night, but how to reach it then?',
    },
    {
      id: 'seed-gantry', kind: 'vineSeed', x: 21.3, y: 0,
      grows: [{ x: 26, y: -0.15, w: 8.4, h: 0.3 }, { x: 34.1, y: -0.15, w: 8.2, h: 0.3 }],
      lore: { title: 'The Iron Root', text: 'It wraps itself around the old rails as if it had only been waiting for something to climb.' },
    },
    { id: 'p-furnace', kind: 'prism', x: 44, y: 0, facings: ['right', 'up'] },
    { id: 'p-hall', kind: 'prism', x: 55, y: 0, facings: ['left', 'up', 'right'] },
    { id: 'gen-old', kind: 'generator', x: 67.6, y: 0, runsIn: 'past', opens: 'hall-door' },
    { id: 'gen-new', kind: 'generator', x: 71, y: 0, runsIn: 'present', opens: 'hall-door', dormantText: 'Not built yet. In the Present it stands here, patched together, ready to run.' },
  ],
  mirrors: [
    { id: 'm-rise', x: 44, y: 6, dir: 'right' },
    { id: 'm-fall', x: 55, y: 6, dir: 'down' },
  ],
  beams: [
    { id: 'beam-furnace', x: 40.6, y: 1.5, dir: 'right', worksIn: 'past', route: ['p-furnace', 'm-rise', 'm-fall', 'p-hall'], receiver: { x: 59.4, y: 1.5 }, opens: 'furnace-door' },
  ],
  doors: [
    { id: 'coal-gate', x: 18, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' },
    { id: 'furnace-door', x: 62, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'hall-door', x: 74.4, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' },
  ],
  movers: [
    { id: 'gantry-hook', x: 32.2, y: -0.125, w: 2.4, h: 0.25, dx: 4.6, dy: 0, period: 4.4 },
  ],
  unstables: [
    { id: 'gantry-1', x: 23.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'gantry-2', x: 26.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.8 },
    { id: 'gantry-3', x: 29.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.6 },
  ],
  echoes: [
    { id: 'foreman-step-1', kind: 'path', x: 80.4, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'foreman-step-2', kind: 'path', x: 82.9, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-first-day', kind: 'memory', x: 14.6, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The First Day', text: 'A boiler is lit for the first time. Something enormous opens its eyes, sees a ring of cheering people, and does not know what to do with its hands. "You will look after us," an engineer tells it. It nods, very carefully.' },
    },
    {
      id: 'shard-gantry', kind: 'shard', x: 26.5, y: 1.4, presence: 'past',
      lore: { title: 'Time Shard', text: 'Warm, like a rivet that has just been set.' },
    },
    {
      id: 'log-furnace', kind: 'log', x: 50.7, y: 3.1,
      lore: { title: 'Data Log · The Founder\'s Visit', text: '"The one who ordered the Engine came today. Quiet. Polite. Looked at everything and touched nothing. On the way out they stopped at the Warden and said: \'You at least will never leave.\' I have not slept well since."' },
    },
    {
      id: 'memory-cradle', kind: 'memory', x: 79, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Empty Cradle', text: 'Forty wagons roll out by night. The Warden holds the gate open for every one of them. When the last is gone it closes the gate, turns around, and begins to walk.' },
    },
    {
      id: 'relic-tin', kind: 'relic', x: 87.3, y: 4.6,
      lore: { title: 'Chronari Relic · The Tin Warden', text: 'Small enough for a pocket. If you wind the key in its back it takes three steps, stops, and salutes.' },
    },
  ],
}, ROADS.l11);
