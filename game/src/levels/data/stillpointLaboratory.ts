import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 3 · Level 8 — "The Stillpoint", the chapter finale.
 * Story: a Chronari laboratory where someone tried to make one moment last for ever.
 * It answers what the canyon's experiments were for, without naming who ordered them.
 *
 * Builds on Level 7's light beams. Mandatory route — Aaron alone (spec §8 rule 8):
 *   1. Light bridge (x 14–24): send the beam up over the boulder and along the high
 *      mirrors. In the Present a crystal hangs in its way; in the Past it does not.
 *      The receiver switches on a bridge of hard light. Aerin: grow a root bridge.
 *   2. The gallery (x 31.8–46): ride the lift to the ledge, turn the high prism down
 *      and the low prism right → gallery door (x 46). Kael: his field slows the lift.
 *   3. Broken span (x 50–66): three flickering stones (whole in the Past, or held by
 *      Kael), then a drifting rock. Aerin: a root bridge.
 *   4. The Stillpoint chamber (x 66–90): two lamps, one that burns only in the Past and one
 *      only in the Present. Each needs its own receiver; the last door (x 90) needs both.
 * Optional: Echo Sight steps to the Sealed Office (secret, relic), a Time Shard above the
 * span in the Past, two memories, a data log on the gallery ledge.
 *
   5. The loading hall (x 106–141): open floor. Two fights that seal the way introduce the
 *      advanced enemies one at a time: a Crystal Stalker, then a Chronari Drone (encounters.ts).
 *
 * No boss: the first named one, the Warden, is Chapter 4.
 * Ground top surface is y = 0.
 */
export const STILLPOINT: LevelDef = layRoad({
  id: 'ch3-stillpoint',
  number: num('ch3-stillpoint'),
  stage: 8,
  chapter: 3,
  name: 'The Stillpoint',
  subtitle: 'Wake the laboratory between two ages',
  environment: 'crystalCanyons',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 146 },
  timeShift: true,
  intro: {
    title: 'The Stillpoint',
    text: 'The laboratory is open to the sky. Tools lie where they were dropped, and some of them have not reached the floor yet. Kael walks around a falling cup and does not touch it. "They did it," he says quietly. "Someone here made a moment stand still. Only one, only for a breath. Imagine wanting that for the whole world."',
  },
  outro: 'Behind you the falling cup finally lands. It is a small sound, and the best one you have heard all day.',
  chapterEnding: {
    title: 'End of Chapter 3 · Crystal Canyons',
    text: 'Both lamps burn, one in each age, and for the first time since the Fracture the laboratory breathes. Its last record is a map: every road, every lamp and every wagon of crystal led to one place, a city of machines in the east where the parts of the Chrono Engine were made. "There will be guards," says Kael. "Machines do not stop because their makers have." Far away, something heavy takes one step, and then another. Next: Chapter 4 — Abandoned City.',
  },
  objectives: [
    'Enter the laboratory',
    'Light the bridge',
    'Bring the light down from the gallery',
    'Cross the broken span',
    'Light the lamp of each age',
    'Leave the Stillpoint',
  ],
  blocks: [
    { x: 4.5, y: -2, w: 19, h: 4, style: 'ground' }, // -5 → 14
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' },
    { id: 'boulder', x: 9, y: 0.85, w: 1.2, h: 1.7, style: 'rubble' }, // stops light at prism height; jump over it
    { id: 'high-crystal', x: 9, y: 5.2, w: 1.2, h: 1.8, style: 'crystal', presence: 'present' },
    // --- light bridge 14 → 24 (see `beams`)
    { x: 27.9, y: -2, w: 7.8, h: 4, style: 'ground' }, // 24 → 31.8
    { x: 33, y: -2.125, w: 2.4, h: 3.75, style: 'stone' }, // lift well, top -0.25
    { id: 'gallery-ledge', x: 35.6, y: 6.0, w: 2.4, h: 0.4, style: 'ruinStone' },
    { x: 42.1, y: -2, w: 15.8, h: 4, style: 'ground' }, // 34.2 → 50
    // --- broken span 50 → 66
    { x: 106, y: -2, w: 80, h: 4, style: 'ground' }, // 66 → 146
    { id: 'office', x: 101.5, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 142, y: 0.1, w: 4, h: 0.2, style: 'shrine' },
    { x: 146.5, y: 5, w: 1, h: 10, style: 'stone' },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-high', kind: 'hint', era: 'present', x: 4.6, y: 1, w: 1.4, h: 3, text: 'A boulder stops the light below, and crystal above. But the crystal was not always here.' },
    { id: 'cp-gallery', kind: 'checkpoint', x: 26, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'hint-gallery', kind: 'hint', x: 30, y: 1, w: 1.4, h: 3, text: 'This lamp shines high up. The lift still climbs to the ledge where its light can be turned.' },
    { id: 'cp-span', kind: 'checkpoint', x: 48.2, y: 1, w: 1.4, h: 3, objective: 3 },
    { id: 'cp-chamber', kind: 'checkpoint', x: 67.2, y: 1, w: 1.4, h: 3, objective: 4 },
    { id: 'hint-chamber', kind: 'hint', x: 69.6, y: 1, w: 1.4, h: 3, text: 'One lamp burns only in the Past, one only in the Present. The door needs both rings lit.' },
    { id: 'cp-exit', kind: 'checkpoint', x: 92.5, y: 1, w: 1.6, h: 3, objective: 5 },
    {
      id: 'secret-office', kind: 'secret', x: 101.5, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Place · The Sealed Office', text: 'One chair, one desk, one window that shows the same sunset it has shown for centuries. Someone sat here and watched it, again and again. The nameplate on the desk has been scratched out with great care.' },
    },
    { id: 'cp-hall', kind: 'checkpoint', x: 107.2, y: 1, w: 1.4, h: 3 },
    { id: 'cp-dock', kind: 'checkpoint', x: 123.2, y: 1, w: 1.4, h: 3 },
    { id: 'goal', kind: 'goal', x: 142, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'pillar', x: -2, y: 0, z: -2.8 },
    { kind: 'floatingRock', x: 4, y: 7.4, z: -4.5 },
    { kind: 'floatingRock', x: 19, y: 4.8, z: -4.5, scale: 1.2 },
    { kind: 'statue', x: 28, y: 0, z: -2.8 },
    { kind: 'crystals', x: 40.5, y: 0, z: -2.6, scale: 1.2 },
    { kind: 'floatingRock', x: 55, y: 5, z: -4.5 },
    { kind: 'floatingRock', x: 63, y: 6.2, z: -5, scale: 1.3 },
    { kind: 'pillar', x: 70, y: 0, z: -3, presence: 'past' },
    { kind: 'brokenPillar', x: 70, y: 0, z: -3, presence: 'present' },
    { kind: 'arch', x: 80, y: 0, z: -3.4 },
    { kind: 'crystals', x: 85, y: 0, z: -2.8, presence: 'present', scale: 1.3 },
    { kind: 'statue', x: 94.5, y: 0, z: -2.8 },
    { kind: 'crystals', x: 104.6, y: 0, z: -2.4 },
    { kind: 'arch', x: 108.4, y: 0, z: -3.2 },
    { kind: 'crystals', x: 113.5, y: 0, z: -2.8, presence: 'present', scale: 1.4 },
    { kind: 'floatingRock', x: 116, y: 6.4, z: -5 },
    { kind: 'crystals', x: 119.5, y: 0, z: -3, presence: 'present', scale: 1.2 },
    { kind: 'pillar', x: 124.6, y: 0, z: -3 },
    { kind: 'floatingRock', x: 129, y: 7, z: -5, scale: 1.2 },
    { kind: 'statue', x: 134, y: 0, z: -3.2 },
    { kind: 'pillar', x: 138.6, y: 0, z: -3 },
  ],
  interactables: [
    { id: 'p-boulder', kind: 'prism', x: 6, y: 0, facings: ['right', 'up'] },
    { id: 'p-bridge', kind: 'prism', x: 11.2, y: 0, facings: ['left', 'right'] },
    {
      id: 'seed-lab', kind: 'vineSeed', x: 13.4, y: 0,
      grows: [{ x: 19, y: -0.15, w: 10.4, h: 0.3 }],
      lore: { title: 'Root Bridge', text: 'The roots go around the falling tools without disturbing one of them.' },
    },
    // stands on the ledge; its crystal hangs out over the edge so the light can fall past
    { id: 'p-high', kind: 'prism', x: 36.4, y: 6.2, head: { x: 37.6, y: 7.7 }, facings: ['left', 'down'] },
    { id: 'p-low', kind: 'prism', x: 37.6, y: 0, facings: ['left', 'right'] },
    {
      id: 'seed-span', kind: 'vineSeed', x: 49.3, y: 0,
      grows: [{ x: 54, y: -0.15, w: 8.4, h: 0.3 }, { x: 62.1, y: -0.15, w: 8.2, h: 0.3 }],
      lore: { title: 'The Long Root', text: 'It takes a while for the far end to catch. When it does, the whole canyon creaks, and then holds.' },
    },
    { id: 'p-past', kind: 'prism', x: 72, y: 0, facings: ['right', 'up'] },
    { id: 'p-present', kind: 'prism', x: 78, y: 0, facings: ['up', 'right', 'left'] },
    { id: 'p-last', kind: 'prism', x: 83, y: 0, facings: ['left', 'up', 'right'] },
  ],
  mirrors: [
    { id: 'm-b1', x: 6, y: 5.2, dir: 'right' },
    { id: 'm-b2', x: 11.2, y: 5.2, dir: 'down' },
    { id: 'm-c1', x: 72, y: 6, dir: 'right' },
    { id: 'm-c2', x: 83, y: 6, dir: 'down' },
  ],
  beams: [
    {
      id: 'beam-bridge', x: 2.4, y: 1.5, dir: 'right', route: ['p-boulder', 'm-b1', 'm-b2', 'p-bridge'],
      receiver: { x: 13.6, y: 1.5 }, bridge: { x: 19, y: -0.15, w: 10, h: 0.3 }, objective: 1,
    },
    { id: 'beam-gallery', x: 44.6, y: 7.7, dir: 'left', route: ['p-high', 'p-low'], receiver: { x: 44, y: 1.5 }, opens: 'gallery-door', objective: 3 },
    { id: 'beam-past', x: 68.6, y: 1.5, dir: 'right', worksIn: 'past', route: ['p-past', 'm-c1', 'm-c2', 'p-last'], receiver: { x: 87.4, y: 1.5 }, opens: 'last-door' },
    { id: 'beam-present', x: 78, y: 8.4, dir: 'down', worksIn: 'present', route: ['p-present'], receiver: { x: 74.8, y: 1.5 }, opens: 'last-door' },
  ],
  doors: [
    sealDoor('l8-loading-hall', 121.9, 0),
    sealDoor('l8-loading-dock', 138.95, 0),
   
    { id: 'gallery-door', x: 46, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'last-door', x: 90, y: 2.2, w: 1.2, h: 4.4 },
  ],
  movers: [
    { id: 'gallery-lift', x: 33, y: -0.125, w: 2.3, h: 0.25, dx: 0, dy: 6, period: 3.2 },
    { id: 'span-rock', x: 60.2, y: -0.125, w: 2.4, h: 0.25, dx: 4.6, dy: 0, period: 4.4 },
  ],
  unstables: [
    { id: 'span-1', x: 51.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'span-2', x: 54.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.8 },
    { id: 'span-3', x: 57.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.6 },
  ],
  echoes: [
    { id: 'office-step-1', kind: 'path', x: 95.5, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'office-step-2', kind: 'path', x: 98, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-breath', kind: 'memory', x: 28.5, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · One Breath', text: 'Engineers stand around a cup in the air and count. "One. Two. Three." On four it falls, and everyone cheers. One figure at the back does not cheer. "Again," the figure says. "Longer."' },
    },
    {
      id: 'log-gallery', kind: 'log', x: 35, y: 7.1,
      lore: { title: 'Data Log · Stillpoint Trial 9', text: '"Held for eleven seconds. Two of us forgot what we had been doing before it. I asked for the trials to stop. I was told that forgetting is a small price for never losing anything."' },
    },
    {
      id: 'shard-span', kind: 'shard', x: 54.5, y: 1.4, presence: 'past',
      lore: { title: 'Time Shard', text: 'Eleven seconds, folded small enough to hold.' },
    },
    {
      id: 'memory-orders', kind: 'memory', x: 80.5, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Order', text: 'Crates of crystal are nailed shut and marked with a gear and a tower. "The city has the machines," someone reads aloud. "Send everything. Leave the lamps burning, so it looks as if we are still here."' },
    },
    {
      id: 'relic-cup', kind: 'relic', x: 102.4, y: 4.6,
      lore: { title: 'Chronari Relic · The Patient Cup', text: 'A plain clay cup. Turn it over and the last drop of tea takes a full minute to fall.' },
    },
  ],
}, ROADS.l8);
