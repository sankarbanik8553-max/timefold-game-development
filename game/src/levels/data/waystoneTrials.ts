import type { LevelDef } from '../LevelData';

/**
 * Milestone 3 preview level — "The Waystone Trials".
 *
 * NOT one of the 20 campaign levels (number 0, `preview: true`). In the story
 * Aerin joins in Level 3, Kael in Level 6 and Nyra in Level 10 (spec §7); those
 * levels do not exist yet. Here a Chronari waystone lets echoes of the three
 * companions travel with Aaron for one session so the character system can be
 * played and tested. Nothing in this level is saved and the companions are not
 * unlocked for the campaign.
 *
 * Every obstacle has an Aaron route (spec §8 rule 8) and a companion route:
 *   1. Overgrown gap (7 m): Aaron → Time Shift, the Past bridge.
 *                           Aerin → grow the vine bridge from the seed pod.
 *      Secret (Aerin only): a second seed grows vine steps to a canopy relic.
 *   2. Temporal rift: a causeway of four anomaly stones phasing in and out of
 *      the Present on staggered, visible cycles.
 *                           Aaron → Time Shift, in the Past they are whole
 *                                   (or time the visible cycle).
 *                           Kael  → his temporal field holds them solid.
 *      Secret (easiest with Kael): a fast Chronari lift to a high ledge; the
 *      field slows it to a quarter speed.
 *   3. Sealed workshop: a mechanical gate (4.4 m).
 *                           Aaron → Echo Sight reveals a hidden path over it.
 *                           Nyra  → repair the generator and the gate opens.
 * Switching: Aaron → Aerin → Kael → Nyra is exactly the 3 switches a level
 * allows; returning to Aaron at a waystone is always free (spec §8 rule 7).
 * Ground top surface is y = 0 unless noted.
 */
export const WAYSTONE_TRIALS: LevelDef = {
  id: 'preview-waystone-trials',
  number: 0,
  chapter: 0,
  preview: true,
  subtitle: 'Character preview · companions lent for this session',
  name: 'The Waystone Trials',
  environment: 'ancientForest',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 98 },
  timeShift: true,
  startAbilities: { echoSight: true },
  objectives: [
    'Talk to Aerin',
    'Cross the overgrown gap',
    'Talk to Kael',
    'Cross the temporal rift',
    'Talk to Nyra',
    'Get past the sealed workshop gate',
    'Reach the Time Shrine',
  ],
  blocks: [
    // --- Trailhead (ground A: -5 → 20)
    { x: 7.5, y: -2, w: 25, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    { x: 3.2, y: 0.12, w: 1.6, h: 0.24, style: 'ruinStone' }, // low enough to walk over (auto-step)
    // --- Overgrown gap 20 → 27: the bridge still stands in the Past
    { id: 'pastBridge', x: 23.5, y: -0.2, w: 7.6, h: 0.4, style: 'bridge', presence: 'past' },
    { x: 20.5, y: -0.2, w: 1.0, h: 0.4, style: 'bridge', presence: 'present' },
    { x: 26.5, y: -0.2, w: 1.0, h: 0.4, style: 'bridge', presence: 'present' },
    // --- Rift ledge (ground B: 27 → 40)
    { x: 33.5, y: -2, w: 13, h: 4, style: 'ground' },
    // --- Temporal rift 40 → 52 (anomaly stones, see `unstables`)
    // --- Lift yard (ground C: 52 → 55.8, lift well 55.8 → 58.2, then on)
    { x: 53.9, y: -2, w: 3.8, h: 4, style: 'ground' },
    { x: 57, y: -2.125, w: 2.4, h: 3.75, style: 'stone' }, // lift well floor, top -0.25
    { id: 'lift-ledge', x: 60.6, y: 6.0, w: 2.4, h: 0.4, style: 'ruinStone' },
    // --- Workshop (ground D: 58.2 → 98)
    { x: 78.1, y: -2, w: 39.8, h: 4, style: 'ground' },
    { x: 92, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 97.5, y: 5, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  unstables: [
    // a broken causeway: four anomaly stones edge to edge (40 → 52), each on its own cycle
    { id: 'rift-1', x: 41.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'rift-2', x: 44.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.65 },
    { id: 'rift-3', x: 47.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.3 },
    { id: 'rift-4', x: 50.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.95 },
  ],
  movers: [
    // rests flush in the lift well (top 0), rises to top 6.0 beside the high ledge
    { id: 'chrono-lift', x: 57, y: -0.125, w: 2.3, h: 0.25, dx: 0, dy: 6, period: 3.2 },
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    {
      id: 'hint-preview', kind: 'hint', x: 2.5, y: 1, w: 3, h: 3,
      text: 'The Waystone Trials — a preview. Echoes of Aerin, Kael and Nyra travel with you for this session only. In the story they join in Levels 3, 6 and 10.',
    },
    { id: 'cp-grove', kind: 'checkpoint', x: 11, y: 1, w: 2, h: 3 },
    { id: 'hint-switch', kind: 'hint', x: 12.5, y: 1, w: 2, h: 3, text: 'Waystones let you switch characters: press C (touch: the people button) here. Up to 3 switches per level — returning to Aaron is free.' },
    { id: 'hint-gap', kind: 'hint', x: 17.5, y: 1, w: 2, h: 3, text: 'The bridge is gone. Aaron can Time Shift (T) to the Past. Aerin can grow the vine seed (E or Q).' },
    { id: 'obj-rift-ledge', kind: 'objective', x: 28.5, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'cp-rift', kind: 'checkpoint', x: 35, y: 1, w: 2, h: 3, objective: 2 },
    { id: 'hint-rift', kind: 'hint', x: 37.5, y: 1, w: 2, h: 3, text: 'Anomaly stones flicker in and out of the Present. In the Past they were whole. Kael\'s temporal field (Q) holds them still.' },
    { id: 'obj-lift', kind: 'objective', x: 54, y: 1, w: 1.6, h: 3, objective: 4 },
    { id: 'hint-lift', kind: 'hint', x: 54.2, y: 1, w: 1.2, h: 3, text: 'A Chronari lift races up and down. Kael\'s field slows it to a crawl.' },
    { id: 'cp-works', kind: 'checkpoint', x: 66, y: 1, w: 2, h: 3 },
    { id: 'hint-gate', kind: 'hint', x: 70, y: 1, w: 2, h: 3, text: 'A sealed workshop gate. Nyra could repair its generator. Without her, Echo Sight (Q as Aaron) may reveal another way over.' },
    { id: 'cp-sanctum', kind: 'checkpoint', x: 84, y: 1, w: 2, h: 3, objective: 6 },
    { id: 'goal', kind: 'goal', x: 92, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'mushrooms', x: 5, y: 0, z: 1.4 },
    { kind: 'vines', x: 3.2, y: 0.24, z: 0.6 },
    { kind: 'rock', x: 9, y: 0, z: -1.8 },
    { kind: 'statue', x: 19, y: 0, z: -2.4, presence: 'past' },
    { kind: 'brokenPillar', x: 19, y: 0, z: -2.4, presence: 'present' },
    { kind: 'arch', x: 31.5, y: 0, z: -2.6, presence: 'past' },
    { kind: 'brokenPillar', x: 31.5, y: 0, z: -2.6, presence: 'present' },
    { kind: 'mushrooms', x: 38.5, y: 0, z: 1.3 },
    { kind: 'pillar', x: 62.5, y: 0, z: -2.4 },
    { kind: 'rock', x: 69, y: 0, z: -1.8 },
    { kind: 'brokenPillar', x: 86, y: 0, z: -2.4 },
    { kind: 'pillar', x: 89, y: 0, z: -2.2 },
    { kind: 'pillar', x: 95, y: 0, z: -2.2 },
  ],
  interactables: [
    {
      id: 'recruit-aerin', kind: 'recruit', character: 'aerin', x: 6.5, y: 0, objective: 1,
      lore: {
        title: 'Aerin · The Nature Keeper',
        text: '"The forest remembers the paths people forgot. Let me show you." (Preview: in the story Aerin joins in Level 3, the Ancient Forest.)',
      },
    },
    {
      id: 'seed-canopy', kind: 'vineSeed', x: 13.8, y: 0,
      grows: [
        { x: 16.2, y: 1.35, w: 1.4, h: 0.3 },
        { x: 18.4, y: 2.95, w: 1.6, h: 0.3 },
      ],
    },
    {
      id: 'seed-bridge', kind: 'vineSeed', x: 19.4, y: 0, objective: 1,
      grows: [{ x: 23.5, y: -0.15, w: 6.0, h: 0.3 }],
      lore: { title: 'Living Bridge', text: 'Roots braid across the gap, thick as a Chronari causeway.' },
    },
    {
      id: 'recruit-kael', kind: 'recruit', character: 'kael', x: 31, y: 0, objective: 3,
      lore: {
        title: 'Kael · The Time Walker',
        text: '"I lived through the Fracture inside a moment that would not end. That light on your wrist — I know it. The Time Core." (Preview: in the story Kael joins in Level 6, the Sunken Ruins.)',
      },
    },
    {
      id: 'recruit-nyra', kind: 'recruit', character: 'nyra', x: 63.5, y: 0, objective: 5,
      lore: {
        title: 'Nyra · The Engineer',
        text: '"Chronari machines aren\'t dead, just sulking. Give me a spanner and a minute." (Preview: in the story Nyra joins in Level 10, the Abandoned City.)',
      },
    },
    {
      id: 'gen-gate', kind: 'generator', x: 73.5, y: 0, opens: 'works-gate', objective: 6,
      lore: { title: 'Chronari Generator', text: 'Brass coils hum back to life. Somewhere behind the gate, gears that have not turned since the Fracture begin to move.' },
    },
  ],
  doors: [{ id: 'works-gate', x: 79, y: 2.2, w: 1.2, h: 4.4, style: 'mechanical' }],
  echoes: [
    // Aaron's route over the gate: three hidden steps, then the gate's top (4.4)
    { id: 'works-step-1', kind: 'path', x: 72, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'works-step-2', kind: 'path', x: 75, y: 2.45, w: 2.0, h: 0.3 },
    { id: 'works-step-3', kind: 'path', x: 77.3, y: 3.75, w: 1.8, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'relic-canopy', kind: 'relic', x: 18.4, y: 4.3,
      lore: { title: 'Chronari Relic · Seed Lantern', text: 'A bronze lantern grown through by a living root. Chronari gardeners hung them in the canopy to mark paths only the forest could open.' },
    },
    {
      id: 'relic-lift', kind: 'relic', x: 60.6, y: 7.0,
      lore: { title: 'Chronari Relic · Lift Key', text: 'A key shaped like an hourglass. Lift wardens slowed their machines with a twist — Kael does the same with a thought.' },
    },
    {
      id: 'memory-gate', kind: 'memory', x: 77.3, y: 4.9, echoOnly: true,
      lore: { title: 'Memory Fragment · The Workshop', text: 'Engineers in leather aprons argue over a humming generator. "Seal the gate," one says. "If the Engine fails, nothing here must wake by accident."' },
    },
  ],
};
