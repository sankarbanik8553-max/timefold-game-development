import { ROADS } from './roads';
import { layRoad } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 1, Level 2 — "The Forest Gate". Began as the Milestone 1 test
 * level; Milestone 4 made it Level 2 of the Ancient Forest (the id stays
 * 'proto-forest-gate' so existing saves keep their checkpoint and pickups).
 * Aaron already carries the Time Core from Level 1; here he learns Echo Sight.
 *
 * Puzzle chain (Aaron alone can solve it — spec §8 rule 8):
 *   1. Chasm: Present bridge has collapsed → Shift to the Past, where it stands.
 *   2. Chronari gate: sealed in the Past → Shift back to the Present, where it has crumbled.
 *   3. Shrine ledge (3.6 m, too high to jump): ancient stairs exist only in the Past.
 *   4. Milestone 2 — the Echo Gate (first complete puzzle, spec §23):
 *      a. Touch the Chronari mural → the Time Core awakens Echo Sight.
 *      b. Three glyph stones guard the shrine door. Echo Sight replays a Chronari
 *         priestess touching them (star → sun → moon) and shows 1/2/3 marks above them.
 *      c. In the Past a giant tree bars the way to the stones (it has fallen in
 *         the Present), but the moon stone is cracked in the Present and only
 *         answers in the Past — so the order spans both eras. Lit stones stay
 *         lit across shifts.
 *      d. Solving the order sinks the shrine door.
 *   Optional: a hidden Echo path to a ledge (a secret, with a Time Shard on the
 *   way), three Memory Fragments (Echo Sight only), one Chronari Relic (Past
 *   only) and one Data Log in the clearing.
 * Ground top surface is y = 0 unless noted; the cliff top is y = 3.6.
 */
export const FOREST_GATE: LevelDef = layRoad({
  id: 'proto-forest-gate',
  number: num('proto-forest-gate'),
  stage: 2,
  chapter: 1,
  name: 'The Forest Gate',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 106 },
  timeShift: true,
  objectives: [
    'Explore the ancient forest',
    'Cross the collapsed bridge',
    'Pass the Chronari gate',
    'Find a way up the cliff',
    'Touch the Chronari mural',
    'Open the shrine door',
    'Reach the Time Shrine',
  ],
  blocks: [
    // --- Opening meadow
    { x: 8, y: -2, w: 28, h: 4, style: 'ground' },
    { x: 9, y: 0.4, w: 2.4, h: 0.8, style: 'ruinStone' },
    { x: 11.3, y: 0.75, w: 2.2, h: 1.5, style: 'ruinStone' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    // --- Chasm 22 → 30. Broken stubs in the Present, intact bridge in the Past
    { x: 22.5, y: -0.2, w: 1.2, h: 0.4, style: 'bridge', presence: 'present' },
    { x: 29.5, y: -0.2, w: 1.2, h: 0.4, style: 'bridge', presence: 'present' }, // gap 23.1→28.9 (5.8 m) > max jump (~4.2 m)
    { id: 'pastBridge', x: 26, y: -0.2, w: 8.4, h: 0.4, style: 'bridge', presence: 'past' },
    // --- Middle clearing
    { x: 42, y: -2, w: 24, h: 4, style: 'ground' },
    // Chronari gate: sealed in Past, rubble in Present
    { id: 'gate', x: 42, y: 2.75, w: 1.2, h: 5.5, style: 'gate', presence: 'past' },
    { x: 42, y: 0.25, w: 1.0, h: 0.5, style: 'rubble', presence: 'present' }, // narrower than the gate so standing against the gate never blocks the shift back
    { x: 40.6, y: 0.15, w: 0.7, h: 0.3, style: 'rubble', presence: 'present', solid: false },
    // --- Shrine cliff: top at y = 3.6, from x = 54 to 106
    { x: 80, y: -0.2, w: 52, h: 7.6, style: 'stone' },
    // fallen column base: the visible first step of the hidden Echo path
    { x: 58.4, y: 4.1, w: 2.0, h: 1.0, style: 'ruinStone' },
    // Echo Gate: in the Past a giant ancient tree still bars the way to the glyph
    // stones (too tall to jump, even from the Echo ledge); in the Present it has fallen.
    { id: 'ancientTree', x: 71.4, y: 7.6, w: 1.6, h: 8, style: 'trunk', presence: 'past' },
    { x: 73.2, y: 3.95, w: 4.4, h: 0.7, style: 'log', presence: 'present', solid: false },
    // Ancient stairs (Past only)
    { id: 'stair1', x: 49.2, y: 0.6, w: 1.8, h: 1.2, style: 'stairs', presence: 'past' },
    { id: 'stair2', x: 51.2, y: 1.2, w: 1.8, h: 2.4, style: 'stairs', presence: 'past' },
    { id: 'stair3', x: 53.0, y: 1.8, w: 1.8, h: 3.6, style: 'stairs', presence: 'past' },
    // Present: a fallen log lies where the stairs were (decorative, no collider)
    { x: 50.5, y: 0.35, w: 4.2, h: 0.7, style: 'log', presence: 'present', solid: false },
    // Shrine dais
    { x: 100, y: 3.7, w: 5, h: 0.2, style: 'shrine' }, // low enough to walk onto (auto-step)
    { x: 105.5, y: 8, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-move', kind: 'hint', x: 4, y: 1, w: 6, h: 3, text: 'Move with ←/→ or A/D · Jump with Space', touchText: 'Slide your left thumb to move · Tap the big button to jump' },
    { id: 'cp-chasm', kind: 'checkpoint', x: 18, y: 1, w: 2, h: 3, objective: 1 },
    { id: 'hint-chasm', kind: 'hint', era: 'present', x: 19.5, y: 1, w: 3, h: 3, text: 'The bridge has collapsed… The faint outline shows how it once stood. Press T (touch: the glowing cyan Time button) to Time Shift.' },
    { id: 'cp-clearing', kind: 'checkpoint', x: 33, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'hint-gate', kind: 'hint', era: 'past', x: 38.2, y: 1, w: 2.6, h: 3, text: 'In the Past the Chronari gate is sealed. What has time done to it?' },
    { id: 'hint-ledge', kind: 'hint', era: 'present', x: 46, y: 1, w: 4, h: 3, text: 'Too high to climb. Did something stand here long ago?' },
    { id: 'obj-cliff', kind: 'objective', x: 46, y: 2, w: 2, h: 6, objective: 3 },
    { id: 'cp-shrine', kind: 'checkpoint', x: 60, y: 4.6, w: 2, h: 3, objective: 4 },
    { id: 'hint-mural', kind: 'hint', x: 62, y: 4.6, w: 2.4, h: 3, text: 'A Chronari mural. Its carving shows the Time Core. Press E (touch: the hand button) to touch it.' },
    { id: 'hint-tree', kind: 'hint', era: 'past', x: 69.2, y: 4.6, w: 2, h: 3, text: 'In the Past, a giant tree still bars the way. Centuries later it will fall…' },
    { id: 'hint-stones', kind: 'hint', era: 'present', x: 73.8, y: 4.6, w: 2, h: 3, text: 'Three glyph stones guard the shrine door. Echo Sight (Q) may show how the Chronari opened it.' },
    { id: 'cp-door', kind: 'checkpoint', x: 93.5, y: 4.6, w: 2, h: 3, objective: 6 },
    {
      id: 'secret-ledge', kind: 'secret', x: 69.2, y: 9.4, w: 3, h: 2,
      lore: { title: 'Hidden Place · The Watcher\'s Ledge', text: 'A ledge no one has stood on for a thousand years. The moss here is pressed flat in the shape of someone who sat and watched — and kept watching long after they should have left.' },
    },
    { id: 'goal', kind: 'goal', x: 100, y: 5, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'brokenPillar', x: 3, y: 0, z: -2.4, presence: 'present' },
    { kind: 'pillar', x: 3, y: 0, z: -2.4, presence: 'past' },
    { kind: 'mushrooms', x: 6, y: 0, z: 1.4 },
    { kind: 'rock', x: 15, y: 0, z: -1.6 },
    { kind: 'vines', x: 11.3, y: 1.5, z: 0.6, presence: 'present' },
    { kind: 'statue', x: 20.5, y: 0, z: -2.2, presence: 'past' },
    { kind: 'brokenPillar', x: 20.5, y: 0, z: -2.2, scale: 0.8, presence: 'present' },
    { kind: 'arch', x: 36, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 35, y: 0, z: -2.6, presence: 'present' },
    { kind: 'brokenPillar', x: 37.2, y: 0, z: -2.6, scale: 0.6, presence: 'present' },
    { kind: 'mushrooms', x: 45, y: 0, z: 1.3 },
    { kind: 'vines', x: 54.5, y: 2, z: 1.9, presence: 'present' },
    { kind: 'rock', x: 94, y: 3.6, z: -1.6 },
    { kind: 'pillar', x: 97, y: 3.6, z: -2.2 },
    { kind: 'pillar', x: 103, y: 3.6, z: -2.2 },
    { kind: 'statue', x: 64.6, y: 3.6, z: -2.8, presence: 'past' },
    { kind: 'brokenPillar', x: 64.6, y: 3.6, z: -2.8, presence: 'present' },
    { kind: 'mushrooms', x: 77.5, y: 3.6, z: 1.3, presence: 'present' },
    { kind: 'mushrooms', x: 71.8, y: 3.6, z: 1.2, presence: 'present' },
  ],

  // ---------------------------------------------------------------- Milestone 2
  interactables: [
    {
      id: 'mural', kind: 'mural', x: 63, y: 3.6, unlocks: 'echoSight', objective: 5,
      lore: {
        title: 'The Chronari Mural',
        text: 'Your hand meets the carved Time Core and the one on your wrist answers. A second light opens inside it — '
          + 'not a door between eras, but a window. Echo Sight: the power to see what time has hidden.',
      },
    },
    { id: 'stone-sun', kind: 'glyphStone', glyph: 'sun', x: 75, y: 3.6, puzzle: 'shrine-seal' },
    {
      id: 'stone-moon', kind: 'glyphStone', glyph: 'moon', x: 80, y: 3.6, puzzle: 'shrine-seal', worksIn: 'past',
      dormantText: 'The moon stone is cracked and lifeless. In its own time it might still answer.',
    },
    { id: 'stone-star', kind: 'glyphStone', glyph: 'star', x: 85, y: 3.6, puzzle: 'shrine-seal' },
  ],
  puzzles: [{ id: 'shrine-seal', order: ['stone-star', 'stone-sun', 'stone-moon'], opens: 'shrine-door', objective: 6 }],
  doors: [{ id: 'shrine-door', x: 90, y: 5.8, w: 1.2, h: 4.4 }],
  echoes: [
    // previous event: a Chronari priestess opening the shrine (the order clue)
    { id: 'priestess-echo', kind: 'ghost', x: 88, y: 3.6, route: [{ x: 88 }, { x: 85, touch: 'stone-star' }, { x: 75, touch: 'stone-sun' }, { x: 80, touch: 'stone-moon' }, { x: 82 }] },
    // ancient symbols: glyph + order marks above each stone (the same clue, readable at a glance)
    { id: 'sym-star', kind: 'symbol', glyph: 'star', marks: 1, x: 85, y: 6.0 },
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 2, x: 75, y: 6.0 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 3, x: 80, y: 6.0 },
    // invisible pathway (optional secret route) from the column base up to a high ledge
    { id: 'echo-step-1', kind: 'path', x: 61.6, y: 5.85, w: 2.4, h: 0.3 },
    { id: 'echo-step-2', kind: 'path', x: 65.4, y: 7.15, w: 2.4, h: 0.3 },
    { id: 'echo-ledge', kind: 'path', x: 68.9, y: 8.35, w: 3.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'relic-sun-disc', kind: 'relic', x: 34.6, y: 0.75, presence: 'past',
      lore: { title: 'Chronari Relic · Sun Disc', text: 'A gold disc stamped with the sun glyph. Chronari travellers carried these to open waystones. In the Present it would have crumbled to dust long ago.' },
    },
    {
      id: 'log-clearing', kind: 'log', x: 36.4, y: 0.9,
      lore: { title: 'Data Log · Gate Keeper', text: '"Visitors to the shrine must pass the gate by daylight. Lanterns stay outside. The mural is not to be touched by anyone without a Core." Below, scratched later and in a shaking hand: "Let them touch it. Let anyone touch it. Someone has to remember."' },
    },
    {
      id: 'shard-echo', kind: 'shard', x: 65.4, y: 8.2,
      lore: { title: 'Time Shard', text: 'A sliver of frozen time resting on a step that only Echo Sight can show. It hums the same note as the Core.' },
    },
    {
      id: 'memory-awakening', kind: 'memory', x: 65, y: 4.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Last Pilgrims', text: 'Robed figures kneel at the mural, touching their wrists to the stone. "Look, and remember," one whispers. "The Core shows what was, so that we never repeat it."' },
    },
    {
      id: 'memory-ledge', kind: 'memory', x: 69.2, y: 9.25, echoOnly: true,
      lore: { title: 'Memory Fragment · The Watcher', text: 'From this ledge a Chronari priestess watched the forest grow around the shrine. Far away, a column of light rises from a city of towers — the Chrono Engine, humming.' },
    },
    {
      id: 'memory-fracture', kind: 'memory', x: 96, y: 5.5, echoOnly: true,
      lore: { title: 'Memory Fragment · The Fracture', text: 'The sky splits like glass. Bridges fall, stones age a thousand years in a heartbeat, and the priestess seals the shrine door behind her: "Whoever comes next must learn to see."' },
    },
  ],
}, ROADS.l2);
