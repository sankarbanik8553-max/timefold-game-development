import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 2 · Level 5 — "The Drowned Causeway" (Milestone 5, Sunken Ruins).
 * Story: past the forest's edge the land drops into a flooded Chronari city.
 * Aaron and Aerin follow the old causeway toward a temple the Fracture drowned.
 *
 * Mandatory route — Aaron alone (spec §8 rule 8); Aerin adds alternatives:
 *   1. Broken causeway (x 20–28): only stubs stand in the Present → Shift to
 *      the Past, where the bridge is whole. Aerin: grow a lily-root bridge.
 *   2. Tide door (x 46): Echo Sight shows the order (Sun 1, Moon 2). The Moon
 *      stone is silted over in the Present → touch the Sun stone, Shift to the
 *      Past, touch the Moon stone; the door sinks.
 *   3. Temporal chamber (x 52–61): anomaly stones flicker over the flood in the
 *      Present; in the Past they are whole (Kael's field will hold them later).
 *   4. Fallen colonnade (x 86): a wall too high to jump. In the Present a
 *      toppled column is the step up; in the Past it still stands upright.
 *      Aerin: vine steps in either era.
 * Optional: hidden Tide Alcove above the chamber exit (Echo Sight steps),
 * relic, data log, Time Shard on the Past bridge, two Echo Sight memories.
 * Ground top surface is y = 0. Water fills the chasms in the Present.
 */
export const DROWNED_CAUSEWAY: LevelDef = layRoad({
  id: 'ch2-drowned-causeway',
  number: num('ch2-drowned-causeway'),
  stage: 5,
  chapter: 2,
  name: 'The Drowned Causeway',
  subtitle: 'Follow the causeway into the flood',
  environment: 'sunkenRuins',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 105 },
  timeShift: true,
  intro: {
    title: 'Chapter 2 · Sunken Ruins',
    text: 'Beyond the forest the ground falls away into water. Towers lean out of a still blue lake, and an old Chronari causeway runs into it like a road into a dream. The Time Core pulses faster here. "This was a city," Aerin whispers. "The water came after the Fracture."',
  },
  outro: 'The causeway ends at a temple door carved with a figure in a cage of light. Something inside is waiting — and it has been waiting a long time.',
  objectives: [
    'Follow the causeway into the ruins',
    'Cross the broken causeway',
    'Open the tide door',
    'Cross the temporal chamber',
    'Climb past the fallen colonnade',
    'Reach the temple steps',
  ],
  blocks: [
    // --- Temple steps (ground A: -5 → 20)
    { x: 7.5, y: -2, w: 25, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    { x: 9, y: 0.12, w: 1.6, h: 0.24, style: 'ruinStone' }, // low enough to walk over
    // --- Broken causeway 20 → 28: whole in the Past, stubs in the Present
    { id: 'pastCauseway', x: 24, y: -0.2, w: 8, h: 0.4, style: 'bridge', presence: 'past' },
    { x: 20.5, y: -0.2, w: 1.0, h: 0.4, style: 'bridge', presence: 'present' },
    { x: 27.5, y: -0.2, w: 1.0, h: 0.4, style: 'bridge', presence: 'present' },
    // --- Tide court (ground B: 28 → 52)
    { x: 40, y: -2, w: 24, h: 4, style: 'ground' },
    // --- Temporal chamber 52 → 61 (anomaly stones, see `unstables`)
    // --- Colonnade (ground C: 61 → 105)
    { x: 83, y: -2, w: 44, h: 4, style: 'ground' },
    // hidden Tide Alcove (reached by Echo Sight steps)
    { id: 'alcove', x: 72.5, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    // the fallen colonnade: a wall, and the column that toppled in front of it
    { id: 'colWall', x: 86, y: 1.4, w: 2, h: 2.8, style: 'ruinStone' },
    { id: 'toppled', x: 83.6, y: 0.7, w: 2.4, h: 1.4, style: 'ruinStone', presence: 'present' },
    { x: 100, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 105.5, y: 5, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-water', kind: 'hint', x: 6, y: 1, w: 2, h: 3, text: 'Aerin: "Mind the water. It is deeper than it looks — and colder than it should be."' },
    { id: 'cp-causeway', kind: 'checkpoint', x: 15, y: 1, w: 2, h: 3, objective: 1 },
    { id: 'hint-causeway', kind: 'hint', era: 'present', x: 18.3, y: 1, w: 1.4, h: 3, text: 'The causeway broke when the city sank. Before the Fracture it reached the far side (Time Shift: T). Aerin could also grow lily roots across (switch at a waystone: C).' },
    { id: 'cp-court', kind: 'checkpoint', x: 30, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'hint-tide', kind: 'hint', x: 35.5, y: 1, w: 1.4, h: 3, text: 'Two tide stones guard the door. Echo Sight (Q) shows which wakes first.' },
    { id: 'cp-chamber', kind: 'checkpoint', x: 49, y: 1, w: 2, h: 3, objective: 3 },
    { id: 'hint-chamber', kind: 'hint', era: 'present', x: 50.6, y: 1, w: 1.2, h: 3, text: 'A temporal chamber: the stones here flicker between eras. In their own time they were whole.' },
    { id: 'cp-colonnade', kind: 'checkpoint', x: 64, y: 1, w: 2, h: 3, objective: 4 },
    {
      id: 'secret-alcove', kind: 'secret', x: 72.5, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Room · The Tide Alcove', text: 'A dry niche above the flood line, its walls scratched with tally marks — hundreds of them, in a neat hand, all made on the same day.' },
    },
    { id: 'hint-wall', kind: 'hint', x: 80.6, y: 1, w: 1.2, h: 3, text: 'Too high to jump. In this era a column lies where it fell — in the city\'s golden age it still stood.' },
    { id: 'cp-steps', kind: 'checkpoint', x: 91, y: 1, w: 2, h: 3, objective: 5 },
    { id: 'goal', kind: 'goal', x: 100, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'pillar', x: 2, y: 0, z: -2.4 },
    { kind: 'statue', x: 12, y: 0, z: -2.8 },
    { kind: 'brokenPillar', x: 17, y: 0, z: -2.2, presence: 'present' },
    { kind: 'pillar', x: 17, y: 0, z: -2.2, presence: 'past' },
    { kind: 'arch', x: 30.5, y: 0, z: -2.6 },
    { kind: 'rock', x: 36, y: 0, z: -1.7 },
    { kind: 'pillar', x: 44.5, y: 0, z: -2.2 },
    { kind: 'pillar', x: 47.5, y: 0, z: -2.2 },
    { kind: 'arch', x: 56.5, y: 0, z: -3.4 },
    { kind: 'brokenPillar', x: 63, y: 0, z: -2.4 },
    { kind: 'statue', x: 77, y: 0, z: -2.8, presence: 'past' },
    { kind: 'brokenPillar', x: 77, y: 0, z: -2.8, presence: 'present' },
    { kind: 'pillar', x: 83.6, y: 0, z: -1.6, presence: 'past' },
    { kind: 'pillar', x: 95, y: 0, z: -2.2 },
    { kind: 'pillar', x: 103, y: 0, z: -2.2 },
  ],
  interactables: [
    { id: 'tide-sun', kind: 'glyphStone', glyph: 'sun', x: 33, y: 0, puzzle: 'tide-seal' },
    {
      id: 'tide-moon', kind: 'glyphStone', glyph: 'moon', x: 39, y: 0, puzzle: 'tide-seal', worksIn: 'past',
      dormantText: 'Silt and weed choke the Moon stone. Before the flood it was clean.',
    },
    {
      id: 'seed-lilies', kind: 'vineSeed', x: 18.6, y: 0,
      grows: [{ x: 24, y: -0.15, w: 6.2, h: 0.3 }],
      lore: { title: 'Lily Bridge', text: 'Water-lily roots knot themselves into a floating path. They hold in any era, because Aerin grew them now.' },
    },
    {
      id: 'seed-colonnade', kind: 'vineSeed', x: 80.2, y: 0,
      grows: [{ x: 83.4, y: 1.25, w: 1.6, h: 0.3 }],
    },
    {
      id: 'mural-cage', kind: 'mural', x: 97, y: 0,
      lore: {
        title: 'Temple Relief · The Caged Light',
        text: 'A Chronari carved here in the last days: a man held inside a sphere of stopped time, hands pressed to its wall. Beneath him, one word, scratched over and over — "Kael".',
      },
    },
  ],
  puzzles: [{ id: 'tide-seal', order: ['tide-sun', 'tide-moon'], opens: 'tide-door', objective: 3 }],
  doors: [
    sealDoor('l5-flooded-court', 79.75, 0),
   { id: 'tide-door', x: 46, y: 2.2, w: 1.2, h: 4.4 }],
  unstables: [
    // the temporal chamber floor: three anomaly stones over the flood (52 → 61)
    { id: 'chamber-1', x: 53.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'chamber-2', x: 56.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.85 },
    { id: 'chamber-3', x: 59.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.7 },
  ],
  echoes: [
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 1, x: 33, y: 2.6 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 2, x: 39, y: 2.6 },
    // the way up to the hidden Tide Alcove
    { id: 'alcove-step-1', kind: 'path', x: 66.5, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'alcove-step-2', kind: 'path', x: 69, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'shard-causeway', kind: 'shard', x: 24, y: 1.2, presence: 'past',
      lore: { title: 'Time Shard', text: 'Caught on the causeway rail the day the water rose. It only exists while the bridge does.' },
    },
    {
      id: 'memory-market', kind: 'memory', x: 41, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · Market Day', text: 'Boats knock together along the tide court. A trader sells clocks that run backwards "for luck". Everyone is laughing at a joke you cannot hear.' },
    },
    {
      id: 'memory-flood', kind: 'memory', x: 56.5, y: 1.8, echoOnly: true,
      lore: { title: 'Memory Fragment · The Rising', text: 'The chamber floor cracks with light. Water pours in from every side at once, but slowly, as if time itself is reluctant to let it in.' },
    },
    {
      id: 'relic-tidebell', kind: 'relic', x: 73.4, y: 4.6,
      lore: { title: 'Chronari Relic · Tide Bell', text: 'A small bronze bell that rings without being touched whenever the water level changes — in either era.' },
    },
    {
      id: 'log-flood', kind: 'log', x: 92.5, y: 0.9,
      lore: { title: 'Data Log · Containment Note', text: '"Subject K remains inside the stasis field after the cascade. He is alive. He is not aging. We cannot reach him and we cannot switch it off. The Director has ordered the temple sealed."' },
    },
  ],
}, ROADS.l5);
