import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 1 · Level 4 — "The Heartwood" (Milestone 4), the chapter finale.
 *
 * No boss: the first boss (the Warden) belongs to Chapter 4 (spec §12). The
 * chapter's major encounter is environmental — the Fracture Rift, a set piece
 * that combines every Chapter 1 skill under pressure, with no combat.
 *
 * Mandatory route (Aaron alone; Aerin offers alternatives, spec §8 rule 8):
 *   1. Sun root (x 25) on a raised rock (top 4.0). Aaron: Chronari stairs in the
 *      Past. Aerin: grow vine steps in the Present.
 *   2. Moon root (x 44) across a pit (x 32–40). The fallen log bridges it in
 *      the Present (Aerin can also grow a root bridge); the moon stone is cracked
 *      in the Present → Shift to the Past to wake it.
 *   3. Star root (x 56) behind a root-bound door (x 50). Aaron: Echo Sight path
 *      over it. Aerin: roots heave it open.
 *      Echo Sight shows 1/2/3 marks over the roots; waking all three in order
 *      opens the Heartwood door (x 60).
 *   4. The heart (x 66): a vision of the Chrono Engine and a Chronari who wants
 *      time to stand still (first hint of the Keeper, spec §6.5).
 *   5. The Fracture Rift (x 74–95):
 *        anomaly stones flicker in the Present, whole in the Past →
 *        a Chronari ward (Past only) bars the far side → Shift to the Present →
 *        ride the drifting platform → a wall of Fracture crystal (Present only)
 *        → Shift to the Past → the forest's edge.
 * Optional: hidden Sunroot Hollow inside the rock (Past entrance) with a relic,
 * a data log in the heart chamber, a Time Shard at the rift's far edge,
 * two Echo Sight memories.
 * Ground top surface is y = 0.
 */
export const HEARTWOOD: LevelDef = layRoad({
  id: 'ch1-heartwood',
  number: num('ch1-heartwood'),
  stage: 4,
  chapter: 1,
  name: 'The Heartwood',
  subtitle: 'Wake the roots of the forest',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 126 },
  timeShift: true,
  intro: {
    title: 'The Heartwood',
    text: 'Aerin leads you to the oldest tree in Aetheria. Its three great roots have gone dark. "Wake the roots," she says, "and the Heartwood will remember how to breathe."',
  },
  chapterEnding: {
    title: 'Chapter 1 · The Ancient Forest',
    text: 'Light runs back through the Heartwood\'s roots like water. Behind you the thorns crumble to dust; ahead, the forest opens onto a valley where drowned towers rise from a silver lake — the Sunken Ruins. Aerin looks back once. "The figure in the vision," she says. "Whoever wanted time to stand still… they are still out there." The Time Core pulses, as if it agrees.',
  },
  objectives: [
    'Follow Aerin into the Heartwood',
    'Wake the Sun root',
    'Wake the Moon root',
    'Wake the Star root',
    'Enter the heart of the forest',
    'Touch the Heartwood',
    'Cross the Fracture Rift',
    'Reach the forest\'s edge',
  ],
  blocks: [
    // --- Sun root yard (ground A: -5 → 32)
    { x: 13.5, y: -2, w: 37, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    { id: 'sunStair1', x: 17, y: 0.7, w: 1.8, h: 1.4, style: 'stairs', presence: 'past' },
    { id: 'sunStair2', x: 18.8, y: 1.4, w: 1.8, h: 2.8, style: 'stairs', presence: 'past' },
    // the raised rock (top 4.0) with the Sunroot Hollow inside it
    { x: 25, y: 3.2, w: 6, h: 1.6, style: 'stone' },
    { x: 27.8, y: 1.2, w: 0.4, h: 2.4, style: 'ruinStone' },
    { id: 'hollowRockfall', x: 22.4, y: 1.2, w: 0.8, h: 2.4, style: 'rubble', presence: 'present' },
    // --- Moon pit 32 → 40: a fallen log in the Present
    { id: 'moonLog', x: 36, y: -0.35, w: 9, h: 0.7, style: 'log', presence: 'present' },
    // --- Root yard and heart chamber (ground B: 40 → 74)
    { x: 57, y: -2, w: 34, h: 4, style: 'ground' },
    // --- The Fracture Rift 74 → 95
    { id: 'anchorB', x: 82, y: -1, w: 4, h: 2, style: 'ruinStone' },
    { id: 'ward', x: 83.6, y: 3, w: 0.8, h: 6, style: 'gate', presence: 'past' },
    { id: 'anchorC', x: 93.5, y: -1, w: 3.4, h: 2, style: 'ruinStone' },
    { id: 'fractureWall', x: 94.8, y: 3, w: 0.8, h: 6, style: 'crystal', presence: 'present' },
    // --- The forest's edge (ground C: 95.2 → 126)
    { x: 110.6, y: -2, w: 30.8, h: 4, style: 'ground' },
    { x: 118, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 126.5, y: 5, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  unstables: [
    { id: 'rift-1', x: 75.5, y: -0.2, w: 3, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'rift-2', x: 78.5, y: -0.2, w: 3, h: 0.4, stableIn: 'past', offset: 1.1 },
  ],
  movers: [
    // drifts across the rift; rests flush beside the ward's anchor
    { id: 'rift-drift', x: 85.3, y: -0.125, w: 2.4, h: 0.25, dx: 5.2, dy: 0, period: 5 },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-roots', kind: 'hint', x: 4, y: 1, w: 2, h: 3, text: 'Aerin: "Three roots — Sun, Moon and Star. Echo Sight (Q) will show you their order. And I can grow what the forest has forgotten: switch to me at a waystone (C)."' },
    { id: 'cp-sun', kind: 'checkpoint', x: 11, y: 1, w: 2, h: 3, objective: 1 },
    { id: 'hint-sun', kind: 'hint', x: 13, y: 1, w: 1.6, h: 3, text: 'The Sun root rests high on the rock. Chronari stairs stood here once — or Aerin could grow a way up.' },
    {
      id: 'secret-hollow', kind: 'secret', x: 25, y: 1.2, w: 4.6, h: 2.4,
      lore: { title: 'Hidden Room · The Sunroot Hollow', text: 'Inside the rock, the Sun root has split the stone like a hand opening. Pilgrims left offerings here: gold rings, dried flowers, a bowl of seeds that sprouted centuries ago and grew into the walls.' },
    },
    { id: 'obj-moon', kind: 'objective', x: 30.5, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'cp-moon', kind: 'checkpoint', x: 41.5, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'hint-moon', kind: 'hint', era: 'present', x: 43, y: 1, w: 0.8, h: 3, text: 'The Moon root-stone is cracked. In its own time it might still answer.' },
    { id: 'hint-star', kind: 'hint', x: 46.6, y: 1, w: 1.4, h: 3, text: 'Roots bind the next door shut. Aerin could heave it open; Echo Sight may show Aaron a way over.' },
    { id: 'obj-star', kind: 'objective', x: 52, y: 1, w: 2, h: 3, objective: 3 },
    { id: 'cp-heart', kind: 'checkpoint', x: 62.5, y: 1, w: 2, h: 3, objective: 5 },
    {
      id: 'hint-rift', kind: 'hint', x: 71.5, y: 1, w: 1.6, h: 3, shake: true,
      text: 'The Fracture tears open ahead! Anomaly stones flicker in the Present — in the Past they are whole.',
    },
    { id: 'cp-ward', kind: 'checkpoint', x: 81.6, y: 1, w: 1.6, h: 3 },
    { id: 'hint-ward', kind: 'hint', era: 'past', x: 82.6, y: 1, w: 0.8, h: 3, text: 'A Chronari ward bars the way. Centuries later it is gone — but so is the ground. Watch the drifting stone.' },
    { id: 'hint-crystal', kind: 'hint', era: 'present', x: 93.2, y: 1, w: 1, h: 3, text: 'Fracture crystal — frozen time that grew after the disaster. Before it, the way was clear.' },
    { id: 'cp-edge', kind: 'checkpoint', x: 99, y: 1, w: 2, h: 3, objective: 7 },
    { id: 'goal', kind: 'goal', x: 118, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'mushrooms', x: 4, y: 0, z: 1.3 },
    { kind: 'rock', x: 8, y: 0, z: -1.8 },
    { kind: 'pillar', x: 15, y: 0, z: -2.5, presence: 'past' },
    { kind: 'brokenPillar', x: 15, y: 0, z: -2.5, presence: 'present' },
    { kind: 'vines', x: 25, y: 4.0, z: 0.5 },
    { kind: 'mushrooms', x: 30, y: 0, z: 1.2 },
    { kind: 'statue', x: 45.5, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 45.5, y: 0, z: -2.6, presence: 'present' },
    { kind: 'vines', x: 57.5, y: 0, z: -1.2 },
    { kind: 'arch', x: 60, y: 0, z: -2.4 },
    { kind: 'pillar', x: 61.5, y: 0, z: -2.2 },
    { kind: 'pillar', x: 70.5, y: 0, z: -2.2 },
    { kind: 'mushrooms', x: 68, y: 0, z: 1.2 },
    { kind: 'rock', x: 98, y: 0, z: -1.6 },
    { kind: 'statue', x: 108, y: 0, z: -2.8 },
    { kind: 'pillar', x: 115, y: 0, z: -2.2 },
    { kind: 'pillar', x: 121, y: 0, z: -2.2 },
  ],
  interactables: [
    { id: 'root-sun', kind: 'glyphStone', glyph: 'sun', x: 25, y: 4.0, puzzle: 'heart-seal' },
    {
      id: 'root-moon', kind: 'glyphStone', glyph: 'moon', x: 44, y: 0, puzzle: 'heart-seal', worksIn: 'past',
      dormantText: 'The Moon root-stone is cracked and cold. In its own time it might still answer.',
    },
    { id: 'root-star', kind: 'glyphStone', glyph: 'star', x: 56, y: 0, puzzle: 'heart-seal' },
    {
      id: 'seed-sun', kind: 'vineSeed', x: 14.4, y: 0,
      grows: [
        { x: 17, y: 1.25, w: 1.6, h: 0.3 },
        { x: 18.8, y: 2.65, w: 1.6, h: 0.3 },
      ],
    },
    {
      id: 'seed-moon', kind: 'vineSeed', x: 30.6, y: 0,
      grows: [{ x: 36, y: -0.15, w: 7.6, h: 0.3 }],
      lore: { title: 'Living Bridge', text: 'Roots braid over the pit — they hold in any era, because Aerin grew them now.' },
    },
    {
      id: 'seed-star', kind: 'vineSeed', x: 41.2, y: 0, opens: 'star-door',
      grows: [{ x: 51.6, y: 0.1, w: 1.2, h: 0.2 }],
      lore: { title: 'Plant Mechanism', text: 'The roots that bound the door now pull it aside.' },
    },
    {
      id: 'heart-mural', kind: 'mural', x: 66, y: 0, objective: 6,
      lore: {
        title: 'The Heart of the Forest',
        text: 'Your hand meets the bark and the Core flares. A vision: a city of towers, a column of light — the Chrono Engine — and before it a Chronari in a dark robe. "If time cannot be trusted to flow," the figure says, "then it must be made to stand still." The vision shatters, and the forest shakes.',
      },
    },
  ],
  puzzles: [{ id: 'heart-seal', order: ['root-sun', 'root-moon', 'root-star'], opens: 'heart-door', objective: 4 }],
  doors: [
    sealDoor('l4-forest-edge', 115.1, 0),
   
    { id: 'star-door', x: 50, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'heart-door', x: 60, y: 2.2, w: 1.2, h: 4.4 },
  ],
  echoes: [
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 1, x: 25, y: 6.4 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 2, x: 44, y: 2.6 },
    { id: 'sym-star', kind: 'symbol', glyph: 'star', marks: 3, x: 56, y: 2.6 },
    // Aaron's way over the root-bound door (the door top is 4.4)
    { id: 'star-step-1', kind: 'path', x: 43, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'star-step-2', kind: 'path', x: 46, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'star-step-3', kind: 'path', x: 48.3, y: 3.75, w: 1.8, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'relic-ring', kind: 'relic', x: 26.4, y: 0.9,
      lore: { title: 'Chronari Relic · Pilgrim\'s Ring', text: 'A gold ring engraved with all three root-glyphs. Pilgrims wore them to the Heartwood once in their lives, and left them here when they were old.' },
    },
    {
      id: 'memory-pilgrims', kind: 'memory', x: 38, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Crossing', text: 'A line of pilgrims crosses a living bridge, singing. A boy drops his ring into the pit and laughs when the roots catch it and hand it back.' },
    },
    {
      id: 'log-engine', kind: 'log', x: 69, y: 0.9,
      lore: { title: 'Data Log · Resonance Test 41', text: '"The Engine reached the Heartwood today — forty leagues away. Every leaf in the forest stopped moving for nine seconds. The Director called it a success. I have asked to be moved to the gardens."' },
    },
    {
      id: 'memory-heart', kind: 'memory', x: 64, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Last Song', text: 'Aerin, much younger, sits at the heart of the tree with her eyes closed, humming. The bark under her hands is warm. Then the light goes out of it, all at once.' },
    },
    {
      id: 'shard-rift', kind: 'shard', x: 92.6, y: 2.5,
      lore: { title: 'Time Shard', text: 'Torn loose by the Fracture and caught at the rift\'s edge, humming in two eras at once.' },
    },
  ],
}, ROADS.l4);
