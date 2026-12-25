import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 3 · Level 7 — "The Prism Road", the first level of the Crystal Canyons.
 * Story: a Chronari road through the canyon was lit by beams of light, bent from prism
 * to prism. The Fracture filled the road with crystal, but the lamps still burn.
 *
 * New idea: light beams (levels/Beams.ts). Mandatory route — Aaron alone (spec §8 rule 8):
 *   1. First light (x 4–18): one prism (x 9). Turn it once and the beam reaches the
 *      receiver; the light door (x 18) opens.
 *   2. Broken road (x 22–32): ride the floating rock. Aerin: grow a root bridge.
 *      Kael: his field slows the rock.
 *   3. Crystal wall (x 46): it exists in the Present only, and so does the lamp's power.
 *      Turn the first prism (x 40) up so the light goes over the wall, walk through in the
 *      Past, return to the Present and turn the second prism (x 52) → door (x 56).
 *   4. Hanging stones (x 60–70): they flicker in the Present. Aaron: whole in the Past.
 *      Kael: his field holds them.
 *   5. The open road (x 70–87): a mixed fight that seals the way (encounters.ts), then the long road (roads.ts) and the goal.
 * Optional: Echo Sight steps to the Lamplighter's Rest (secret, relic), a Time Shard over the
 * hanging stones in the Past, two memories, a data log behind the crystal wall in the Past.
 * Ground top surface is y = 0.
 */
export const PRISM_ROAD: LevelDef = layRoad({
  id: 'ch3-prism-road',
  number: num('ch3-prism-road'),
  stage: 7,
  chapter: 3,
  name: 'The Prism Road',
  subtitle: 'Follow the light through the canyon',
  environment: 'crystalCanyons',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 108 },
  timeShift: true,
  intro: {
    title: 'Chapter 3 · Crystal Canyons',
    text: 'East of the ruins the rock turns violet and begins to hum. Crystals taller than towers lean over a road that hangs in the air in pieces. Thin lines of light still cross it, bright as the day they were lit. "Chronari lamps," says Kael. "They bent light the way we bend a road. Turn the prisms, and it will remember where to go."',
  },
  outro: 'The last lamp of the road shines into a doorway cut in the canyon wall. Cold air comes out of it. Nothing inside makes a sound — not even an echo.',
  objectives: [
    'Follow the light into the canyon',
    'Open the light door',
    'Cross the broken road',
    'Carry the light past the crystal wall',
    'Cross the hanging stones',
    'Reach the end of the Prism Road',
  ],
  blocks: [
    { x: 8.5, y: -2, w: 27, h: 4, style: 'ground' }, // -5 → 22
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    // --- broken road 22 → 32 (floating rock, see `movers`)
    { x: 46, y: -2, w: 28, h: 4, style: 'ground' }, // 32 → 60
    { id: 'crystal-wall', x: 46, y: 2.2, w: 1.4, h: 4.4, style: 'crystal', presence: 'present' },
    // --- hanging stones 60 → 70 (see `unstables`)
    { x: 89, y: -2, w: 38, h: 4, style: 'ground' }, // 70 → 108
    { id: 'rest-ledge', x: 96.5, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 103.5, y: 0.1, w: 4, h: 0.2, style: 'shrine' },
    { x: 108.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-prism', kind: 'hint', x: 6.5, y: 1, w: 1.6, h: 3,
      text: 'Press E to turn the prism. The beam leaves by its golden tip: light the dark ring by the door.',
      touchText: 'Tap the hand button to turn the prism. The beam leaves by its golden tip: light the dark ring.',
    },
    { id: 'cp-gap', kind: 'checkpoint', x: 20.4, y: 1, w: 1.2, h: 3, objective: 2 },
    { id: 'hint-rock', kind: 'hint', x: 21.2, y: 1, w: 0.8, h: 3, text: 'A piece of the road still drifts across the gap. Step on when it comes to rest beside you.' },
    { id: 'cp-wall', kind: 'checkpoint', x: 34.5, y: 1, w: 2, h: 3, objective: 3 },
    { id: 'hint-wall', kind: 'hint', era: 'present', x: 38, y: 1, w: 1.4, h: 3, text: 'Light cannot pass crystal, and this lamp only burns in the Present. Echo Sight (Q) shows its old path.' },
    { id: 'cp-stones', kind: 'checkpoint', x: 58.4, y: 1, w: 1.4, h: 3, objective: 4 },
    { id: 'hint-stones', kind: 'hint', era: 'present', x: 59.4, y: 1, w: 0.8, h: 3, text: 'These stones slip in and out of time. Once, they simply hung here — or let Kael hold them still.' },
    { id: 'cp-road', kind: 'checkpoint', x: 71.2, y: 1, w: 1.4, h: 3, objective: 5 },
    {
      id: 'secret-rest', kind: 'secret', x: 96.5, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Lamplighter\'s Rest', text: 'A ledge just wide enough for one person, a folded blanket and a view of the whole road. Someone has scratched a line into the rock for every evening the lamps were lit. There are thousands. The last one is only half drawn.' },
    },
    { id: 'goal', kind: 'goal', x: 103.5, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'crystals', x: -2.5, y: 0, z: -2.6, scale: 1.2 },
    { kind: 'floatingRock', x: 5, y: 6.5, z: -4 },
    { kind: 'crystals', x: 13, y: 0, z: -2.6 },
    { kind: 'floatingRock', x: 25, y: 4.6, z: -4, scale: 1.2 },
    { kind: 'floatingRock', x: 30, y: 6.4, z: -5 },
    { kind: 'brokenPillar', x: 35.5, y: 0, z: -2.6, presence: 'present' },
    { kind: 'pillar', x: 35.5, y: 0, z: -2.6, presence: 'past' },
    { kind: 'crystals', x: 44, y: 0, z: -2.6, presence: 'present', scale: 1.3 },
    { kind: 'crystals', x: 48.5, y: 0, z: -2.6, presence: 'present', scale: 1.1 },
    { kind: 'floatingRock', x: 65, y: 5.6, z: -4.5, scale: 1.3 },
    { kind: 'arch', x: 74, y: 0, z: -3 },
    { kind: 'crystals', x: 81, y: 0, z: -2.8 },
    { kind: 'statue', x: 90, y: 0, z: -2.8 },
    { kind: 'crystals', x: 100, y: 0, z: -2.4, scale: 1.2 },
  ],
  interactables: [
    { id: 'p-first', kind: 'prism', x: 9, y: 0, facings: ['up', 'right'] },
    {
      id: 'seed-road', kind: 'vineSeed', x: 21.3, y: 0,
      grows: [{ x: 27, y: -0.15, w: 10.4, h: 0.3 }],
      lore: { title: 'Root Bridge', text: 'Roots find holds in the bare crystal that no rope ever could.' },
    },
    { id: 'p-over', kind: 'prism', x: 40, y: 0, facings: ['right', 'up'] },
    { id: 'p-down', kind: 'prism', x: 52, y: 0, facings: ['up', 'left', 'right'] },
  ],
  mirrors: [
    { id: 'm-rise', x: 40, y: 5.6, dir: 'right' },
    { id: 'm-fall', x: 52, y: 5.6, dir: 'down' },
  ],
  beams: [
    { id: 'beam-first', x: 4, y: 1.5, dir: 'right', route: ['p-first'], receiver: { x: 16, y: 1.5 }, opens: 'light-door', objective: 1 },
    { id: 'beam-wall', x: 36.8, y: 1.5, dir: 'right', worksIn: 'present', route: ['p-over', 'm-rise', 'm-fall', 'p-down'], receiver: { x: 54.4, y: 1.5 }, opens: 'wall-door', objective: 4 },
  ],
  doors: [
    sealDoor('l7-open-road', 88.3, 0),
   
    { id: 'light-door', x: 18, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'wall-door', x: 56, y: 2.2, w: 1.2, h: 4.4 },
  ],
  movers: [
    { id: 'road-rock', x: 23.6, y: -0.125, w: 2.4, h: 0.25, dx: 6.8, dy: 0, period: 5.5 },
  ],
  unstables: [
    { id: 'hang-1', x: 61.4, y: -0.2, w: 2.4, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'hang-2', x: 64, y: 0.3, w: 2.4, h: 0.4, stableIn: 'past', offset: 0.8 },
    { id: 'hang-3', x: 66.6, y: 0.8, w: 2.4, h: 0.4, stableIn: 'past', offset: 1.6 },
    { id: 'hang-4', x: 69, y: 0.1, w: 1.9, h: 0.4, stableIn: 'past', offset: 0.4 },
  ],
  echoes: [
    { id: 'rest-step-1', kind: 'path', x: 90.5, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'rest-step-2', kind: 'path', x: 93, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-lamps', kind: 'memory', x: 14, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · Evening on the Road', text: 'A Chronari lamplighter walks from prism to prism with a long hooked pole, humming. Behind her the road lights up piece by piece, until the whole canyon glows like a harp.' },
    },
    {
      id: 'log-road', kind: 'log', x: 49.5, y: 1.1, presence: 'past',
      lore: { title: 'Data Log · Road Survey', text: '"New crystal on the Prism Road again. It was not there yesterday, and the dust on it is a hundred years old. The Director asks us to collect samples. Nobody asks why the crystals are growing towards the laboratory."' },
    },
    {
      id: 'shard-stones', kind: 'shard', x: 66.6, y: 2.4, presence: 'past',
      lore: { title: 'Time Shard', text: 'It hangs over the stones like a lamp nobody remembered to put out.' },
    },
    {
      id: 'memory-convoy', kind: 'memory', x: 89, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Convoy', text: 'Wagons roll east in the dark, their loads covered. The lamps go out one after another as they pass, and nobody lights them again.' },
    },
    {
      id: 'relic-hook', kind: 'relic', x: 97.4, y: 4.6,
      lore: { title: 'Chronari Relic · Lamplighter\'s Hook', text: 'A bronze hook worn smooth by one hand over many years. It still fits the ring of every prism on the road.' },
    },
  ],
}, ROADS.l7);
