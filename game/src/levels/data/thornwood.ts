import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 1 · Level 3 — "The Thornwood" (Milestone 4).
 * Story: thorns grown from the Fracture's wound choke the forest. Aerin, the
 * Nature Keeper, is keeping her grove alive alone. Aaron reaches her through
 * time and she joins (spec §7.2: recruited in Level 3, Ancient Forest).
 *
 * Mandatory route — every obstacle has an Aaron route (spec §8 rule 8):
 *   1. Grove gate (x 26): a Chronari door, thorns behind it in the Present. Its
 *      key-stone (x 20) is cracked in the Present → Shift to the Past, touch it,
 *      the door sinks; walk through in the Past (the thorns have not grown yet).
 *   2. Aerin's grove (x 37): talk to Aerin → she joins (saved). Waystone at x 41.
 *   3. Bramble gap (x 46–53): Aerin grows a root bridge from the seed pod.
 *      Aaron: Echo Sight reveals two hidden stepping stones.
 *   4. Root-bound door (x 62): Aerin's roots heave it open (plant mechanism).
 *      Aaron: in the Past, Chronari stairs climb over it.
 *   5. Sinkhole (x 80–86): the fallen log bridge exists only in the Present.
 * Optional: Aerin-only canopy vines up to a hidden treetop nest (relic + data
 * log), a Time Shard on the Past stairs, an Echo Sight memory in the grove.
 * Ground top surface is y = 0.
 */
export const THORNWOOD: LevelDef = layRoad({
  id: 'ch1-thornwood',
  number: num('ch1-thornwood'),
  stage: 3,
  chapter: 1,
  name: 'The Thornwood',
  subtitle: 'Find the voice in the thorns',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 101 },
  timeShift: true,
  intro: {
    title: 'The Thornwood',
    text: 'Past the Forest Gate the trees grow close and grey, strangled by brambles that glitter like cracked glass. Somewhere inside them, someone is singing to the forest.',
  },
  outro: 'Aerin walks beside you now. Ahead, the forest\'s heart is still beating — faintly.',
  objectives: [
    'Follow the voice in the thorns',
    'Open the old grove gate',
    'Find whoever is singing',
    'Cross the bramble gap',
    'Get past the root-bound door',
    'Leave the Thornwood',
  ],
  blocks: [
    // --- Thorn path & Aerin's grove (ground A: -5 → 46)
    { x: 20.5, y: -2, w: 51, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    { x: 7.5, y: 0.35, w: 2.0, h: 0.7, style: 'ruinStone' },
    // Fracture thorns: a wall in the Present (they grew after the Fracture)
    { id: 'thornWall', x: 27.6, y: 2.5, w: 1.6, h: 5, style: 'thorns', presence: 'present' },
    // --- Bramble gap 46 → 53 (falls to the kill plane)
    // --- Root yard (ground B: 53 → 80)
    { x: 66.5, y: -2, w: 27, h: 4, style: 'ground' },
    { id: 'stair1', x: 56.6, y: 0.7, w: 1.6, h: 1.4, style: 'stairs', presence: 'past' },
    { id: 'stair2', x: 58.4, y: 1.4, w: 1.6, h: 2.8, style: 'stairs', presence: 'past' },
    { id: 'stair3', x: 60.4, y: 2.1, w: 1.6, h: 4.2, style: 'stairs', presence: 'past' },
    // Aerin's old nest high in the canopy (reachable only by her vines)
    { id: 'nest', x: 76.5, y: 6.4, w: 4, h: 0.4, style: 'log' },
    // --- Sinkhole 80 → 86: the fallen log exists only in the Present
    { id: 'sinkLog', x: 83, y: -0.35, w: 7.4, h: 0.7, style: 'log', presence: 'present' },
    { x: 83, y: 3, w: 1.2, h: 6, style: 'trunk', presence: 'past', solid: false }, // the tree before it fell
    // --- Thornwood's edge (ground C: 86 → 101)
    { x: 93.5, y: -2, w: 15, h: 4, style: 'ground' },
    { x: 96, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 101.5, y: 5, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-voice', kind: 'hint', x: 5, y: 1, w: 2, h: 3, text: 'A voice drifts out of the thorns: "Is someone there? Don\'t touch the brambles — the Fracture twisted them."' },
    { id: 'cp-gate', kind: 'checkpoint', x: 16, y: 1, w: 2, h: 3, objective: 1 },
    { id: 'hint-keystone', kind: 'hint', era: 'present', x: 18.3, y: 1, w: 1.4, h: 3, text: 'A Chronari key-stone beside the grove gate, cracked by time. In its own era it might still answer.' },
    { id: 'hint-thorns', kind: 'hint', era: 'present', x: 24, y: 1, w: 1.4, h: 3, text: 'Behind the gate, thorns. They grew after the Fracture — before it, there were none.' },
    { id: 'cp-grove', kind: 'checkpoint', x: 41, y: 1, w: 2, h: 3 },
    { id: 'hint-gap', kind: 'hint', x: 43.3, y: 1, w: 1.4, h: 3, text: 'A bramble gap. Aerin could grow the seed pod (switch to her at the waystone: C). Aaron\'s Echo Sight (Q) may show another way.' },
    { id: 'cp-door', kind: 'checkpoint', x: 54.4, y: 1, w: 1.6, h: 3, objective: 4 },
    { id: 'hint-door', kind: 'hint', x: 55.4, y: 1, w: 0.8, h: 3, text: 'Roots bind this Chronari door shut. Aerin\'s roots could heave it open — or did the Chronari build a way over it?' },
    { id: 'obj-leave', kind: 'objective', x: 65, y: 1, w: 2, h: 3, objective: 5 },
    { id: 'hint-sink', kind: 'hint', era: 'past', x: 78.5, y: 1, w: 1.6, h: 3, text: 'A sinkhole. The tree beside it is still standing — for now.' },
    {
      id: 'secret-nest', kind: 'secret', x: 76.5, y: 7.6, w: 4, h: 2.2,
      lore: { title: 'Hidden Room · Aerin\'s Old Nest', text: 'A platform woven between branches, roofed with living leaves. Carved into the bark: a child\'s drawings of the forest, and a tall figure with a glowing wrist.' },
    },
    { id: 'cp-edge', kind: 'checkpoint', x: 89, y: 1, w: 2, h: 3 },
    { id: 'goal', kind: 'goal', x: 96, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'mushrooms', x: 3, y: 0, z: 1.3 },
    { kind: 'rock', x: 11, y: 0, z: -1.7 },
    { kind: 'vines', x: 7.5, y: 0.7, z: 0.6, presence: 'present' },
    { kind: 'arch', x: 26, y: 0, z: -2.4, presence: 'past' },
    { kind: 'brokenPillar', x: 25, y: 0, z: -2.4, presence: 'present' },
    { kind: 'statue', x: 33, y: 0, z: -2.6 },
    { kind: 'mushrooms', x: 36, y: 0, z: 1.2 },
    { kind: 'mushrooms', x: 39.5, y: 0, z: -1.4 },
    { kind: 'vines', x: 44.5, y: 0, z: -1.2 },
    { kind: 'pillar', x: 57, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 57, y: 0, z: -2.6, presence: 'present' },
    { kind: 'rock', x: 70, y: 0, z: -1.6 },
    { kind: 'vines', x: 76.5, y: 6.6, z: 0.4 },
    { kind: 'pillar', x: 93, y: 0, z: -2.2 },
    { kind: 'pillar', x: 99, y: 0, z: -2.2 },
  ],
  interactables: [
    {
      id: 'keystone', kind: 'glyphStone', glyph: 'moon', x: 20, y: 0, puzzle: 'grove-gate', worksIn: 'past',
      dormantText: 'The key-stone is cracked and silent. In its own time it might still answer.',
    },
    {
      id: 'recruit-aerin', kind: 'recruit', character: 'aerin', x: 37, y: 0, objective: 3,
      lore: {
        title: 'Aerin · The Nature Keeper',
        text: '"You came through the thorns — through time? Then that light on your wrist is a Time Core." She brushes moss from her sleeve. "These brambles grew from the Fracture\'s wound and they are choking the Heartwood. Alone I can only keep this grove alive. Together we might save the forest." Aerin joins: she grows vines, restores paths and wakes plant mechanisms.',
      },
    },
    {
      id: 'seed-bridge', kind: 'vineSeed', x: 44.6, y: 0,
      grows: [{ x: 49.5, y: -0.15, w: 6.4, h: 0.3 }],
      lore: { title: 'Living Bridge', text: 'Roots braid across the gap, thick as a Chronari causeway.' },
    },
    {
      id: 'seed-roots', kind: 'vineSeed', x: 54.9, y: 0, opens: 'root-door',
      grows: [{ x: 63.4, y: 0.1, w: 1.4, h: 0.2 }],
      lore: { title: 'Plant Mechanism', text: 'Old roots answer Aerin and heave the Chronari door aside, the way they once grew around it.' },
    },
    {
      id: 'seed-canopy', kind: 'vineSeed', x: 66.2, y: 0,
      grows: [
        { x: 68, y: 1.55, w: 1.6, h: 0.3 },
        { x: 70.4, y: 3.25, w: 1.6, h: 0.3 },
        { x: 72.8, y: 4.95, w: 1.6, h: 0.3 },
      ],
    },
  ],
  puzzles: [{ id: 'grove-gate', order: ['keystone'], opens: 'grove-gate', objective: 2 }],
  doors: [
    sealDoor('l3-root-yard', 79.7, 0),
   
    { id: 'grove-gate', x: 26, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'root-door', x: 62, y: 2.2, w: 1.2, h: 4.4 },
  ],
  echoes: [
    // Aaron's way over the bramble gap
    { id: 'gap-step-1', kind: 'path', x: 47.8, y: -0.15, w: 3.2, h: 0.3 },
    { id: 'gap-step-2', kind: 'path', x: 51.4, y: -0.15, w: 3.0, h: 0.3 },
    { id: 'sym-keystone', kind: 'symbol', glyph: 'moon', marks: 1, x: 20, y: 2.6 },
  ],
  collectibles: [
    {
      id: 'memory-grove', kind: 'memory', x: 33.5, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Gardeners', text: 'Chronari gardeners kneel among saplings, pressing seeds into the soil with gold-ringed fingers. A little girl with leaves in her hair watches from the roots and copies every move.' },
    },
    {
      id: 'shard-stairs', kind: 'shard', x: 60.4, y: 5.3, presence: 'past',
      lore: { title: 'Time Shard', text: 'A splinter of frozen time caught on the old stairs — it only exists before the Fracture scattered the rest.' },
    },
    {
      id: 'relic-lantern', kind: 'relic', x: 75.4, y: 7.5,
      lore: { title: 'Chronari Relic · Seed Lantern', text: 'A bronze lantern grown through by a living root. Chronari gardeners hung them in the canopy to mark paths only the forest could open.' },
    },
    {
      id: 'log-thorns', kind: 'log', x: 77.8, y: 7.5,
      lore: { title: 'Data Log · Field Survey 12', text: '"Bramble growth near the Heartwood is accelerating. Samples are stuck between seasons — budding and rotting at once. Engine resonance confirmed. Recommend shutting down the next test." Someone has crossed out "recommend" and written "demand".' },
    },
  ],
}, ROADS.l3);
