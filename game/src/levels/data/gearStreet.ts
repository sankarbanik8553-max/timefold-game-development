import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 4 · Level 9 — "The Street of Gears".
 * Story: the city of machines where the parts of the Chrono Engine were made. Nobody lives
 * there, but the streets have been swept.
 *
 * New here: generators. Broken in the Present, whole in the Past: started there, they have been
 * running ever since. Mandatory route — Aaron alone (spec §8 rule 8):
 *   1. Works gate (x 17): shift to the Past and start the street generator (x 9).
 *   2. The canal (x 24–34): a tram car still runs across it. Aerin: grow a root bridge.
 *   3. The power court (x 34–66): two generators for one door. One stands on the high ledge
 *      (ride the lift), one behind rubble that did not lie there in the Past.
 *   4. Bell corner (x 84–98): the first Rift Hounds (encounters.ts).
 * Optional: Echo Sight steps to the Watchmaker's Room (secret, relic), a Time Shard over the
 * canal in the Past, two memories, a data log on the ledge.
 * Ground top surface is y = 0.
 */
export const GEAR_STREET: LevelDef = layRoad({
  id: 'ch4-gear-street',
  number: num('ch4-gear-street'),
  stage: 9,
  chapter: 4,
  name: 'The Street of Gears',
  subtitle: 'Wake the machines of the empty city',
  environment: 'abandonedCity',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 106 },
  timeShift: true,
  intro: {
    title: 'The Street of Gears',
    text: 'The city begins without a wall or a gate, as if it had never expected anyone to come from outside. Trees grow through the roofs. Under the ivy, bronze gears as tall as houses stand still. "No one has lived here since the Fracture," says Kael. Aerin points at the road. There are no leaves on it. Someone has swept.',
  },
  outro: 'Behind you a tram bell rings twice, politely, for passengers who are three hundred years late.',
  objectives: [
    'Enter the empty city',
    'Power the works gate',
    'Cross the canal',
    'Start both generators of the court',
    'Follow the swept road',
  ],
  blocks: [
    { x: 9.5, y: -2, w: 29, h: 4, style: 'ground' }, // -5 → 24
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- canal 24 → 34 (tram car, see `movers`)
    { x: 40.5, y: -2, w: 13, h: 4, style: 'ground' }, // 34 → 47
    { x: 48.2, y: -2.125, w: 2.4, h: 3.75, style: 'stone' }, // lift well, top -0.25
    { id: 'court-ledge', x: 51, y: 5.8, w: 2.6, h: 0.4, style: 'ruinStone' },
    { x: 77.7, y: -2, w: 56.6, h: 4, style: 'ground' }, // 49.4 → 106
    // a fallen front wall: it still stood in the Past
    { id: 'court-rubble', x: 57, y: 2.6, w: 1.6, h: 5.2, style: 'rubble', presence: 'present' },
    { id: 'watch-room', x: 77.5, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 102, y: 0.1, w: 4, h: 0.2, style: 'shrine' },
    { x: 106.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-generator', kind: 'hint', era: 'present', x: 6.6, y: 1, w: 1.4, h: 3,
      text: 'This generator fell apart long ago. In the Past (T) it still turned. Started then, it would run even now.',
      touchText: 'This generator fell apart long ago. In the Past it still turned. Started then, it would run even now.',
    },
    { id: 'cp-canal', kind: 'checkpoint', x: 22.2, y: 1, w: 1.2, h: 3, objective: 2 },
    { id: 'cp-court', kind: 'checkpoint', x: 36.4, y: 1, w: 1.6, h: 3, objective: 3 },
    { id: 'hint-court', kind: 'hint', x: 42, y: 1, w: 1.4, h: 3, text: 'Two generators, one door. One stands up on the ledge, one behind the fallen wall.' },
    { id: 'cp-road', kind: 'checkpoint', x: 68, y: 1, w: 1.6, h: 3, objective: 4 },
    {
      id: 'secret-watch', kind: 'secret', x: 77.5, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Watchmaker\'s Room', text: 'Forty clocks hang on one wall, and every one of them shows a different hour. Under each is a name. The largest has no name, only a small brass plate: "For the one who asked for more time."' },
    },
    { id: 'cp-corner', kind: 'checkpoint', x: 82.8, y: 1, w: 1.4, h: 3 },
    { id: 'goal', kind: 'goal', x: 102, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'gear', x: -1.5, y: 0, z: -3 },
    { kind: 'lampPost', x: 4, y: 0, z: -2.2 },
    { kind: 'machine', x: 13, y: 0, z: -2.8 },
    { kind: 'lampPost', x: 20.5, y: 0, z: -2.2 },
    { kind: 'vines', x: 17, y: 4.6, z: 0.4 },
    { kind: 'arch', x: 38, y: 0, z: -3.2 },
    { kind: 'machine', x: 44.6, y: 0, z: -2.8 },
    { kind: 'gear', x: 54.4, y: 0, z: -3, scale: 1.2 },
    { kind: 'lampPost', x: 63.4, y: 0, z: -2.2 },
    { kind: 'brokenPillar', x: 70.4, y: 0, z: -2.6, presence: 'present' },
    { kind: 'pillar', x: 70.4, y: 0, z: -2.6, presence: 'past' },
    { kind: 'machine', x: 80.6, y: 0, z: -2.8 },
    { kind: 'gear', x: 87, y: 0, z: -3.2 },
    { kind: 'lampPost', x: 96, y: 0, z: -2.2 },
    { kind: 'vines', x: 77.5, y: 3.5, z: 0.6 },
  ],
  interactables: [
    {
      id: 'gen-street', kind: 'generator', x: 9, y: 0, runsIn: 'past', opens: 'works-gate', objective: 1,
      dormantText: 'The coil is dust and the gear is cracked. It must have run once.',
      lore: { title: 'Started Long Ago', text: 'You pull a switch in one century and a gate opens in another. The generator has been running, all by itself, for every year in between.' },
    },
    {
      id: 'seed-canal', kind: 'vineSeed', x: 23.2, y: 0,
      grows: [{ x: 29, y: -0.15, w: 10.4, h: 0.3 }],
      lore: { title: 'Root Bridge', text: 'The tram rolls on beside it, unbothered. The roots leave the rails free.' },
    },
    { id: 'gen-ledge', kind: 'generator', x: 51.4, y: 6, runsIn: 'past', opens: 'court-door', dormantText: 'Birds have nested in the coil. In the Past there were no birds.' },
    { id: 'gen-yard', kind: 'generator', x: 60.4, y: 0, runsIn: 'past', opens: 'court-door', dormantText: 'The fallen wall broke its housing. Before the wall fell, it ran.' },
  ],
  doors: [
    sealDoor('l9-bell-corner', 98.4, 0),
    { id: 'works-gate', x: 17, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' },
    { id: 'court-door', x: 65.6, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' },
  ],
  movers: [
    { id: 'canal-tram', x: 25.6, y: -0.125, w: 2.6, h: 0.25, dx: 6.8, dy: 0, period: 5.5 },
    { id: 'court-lift', x: 48.2, y: -0.125, w: 2.3, h: 0.25, dx: 0, dy: 6, period: 3.2 },
  ],
  echoes: [
    { id: 'watch-step-1', kind: 'path', x: 71.5, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'watch-step-2', kind: 'path', x: 74, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-shift-bell', kind: 'memory', x: 13.4, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Last Shift', text: 'A bell rings and hundreds of people put down their tools at once. They laugh, they look for their coats. One machine keeps walking up and down the street. "Leave it," somebody says. "It will stop when it is told to."' },
    },
    {
      id: 'shard-canal', kind: 'shard', x: 29, y: 1.6, presence: 'past',
      lore: { title: 'Time Shard', text: 'It was riding the tram. It had a ticket.' },
    },
    {
      id: 'log-ledge', kind: 'log', x: 50.4, y: 6.9,
      lore: { title: 'Data Log · Works Order 1', text: '"One engine, in four thousand parts. No drawing shows the whole of it. When I asked what it was for, I was told: to keep. I asked: to keep what? The answer was: everything."' },
    },
    {
      id: 'memory-sweeper', kind: 'memory', x: 72.6, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Sweeper', text: 'The same street, year after year after year. Snow, leaves, dust, leaves. A heavy shape comes by each night and pushes them all aside, and then stands for a while and looks at the empty houses.' },
    },
    {
      id: 'relic-ticket', kind: 'relic', x: 78.4, y: 4.6,
      lore: { title: 'Chronari Relic · A Tram Ticket', text: 'Valid for one journey, any day, any year. It has never been stamped.' },
    },
  ],
}, ROADS.l9);
