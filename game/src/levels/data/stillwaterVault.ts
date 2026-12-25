import { ROADS } from './roads';
import { layRoad, sealDoor } from '../road';
import type { LevelDef } from '../LevelData';
import { num } from '../../config/levels';

/**
 * Chapter 2 · Level 6 — "The Stillwater Vault" (Milestone 5), the chapter finale.
 * Story: inside the drowned temple a stasis field has held one man outside time
 * since the Great Fracture. Aaron's Time Core frees him: Kael, the Time Walker,
 * joins (spec §7.3: recruited in Level 6, Sunken Ruins).
 *
 * Mandatory route — Aaron alone (spec §8 rule 8); companions add alternatives:
 *   1. Vault gate (x 21): an Echo Sight ghost shows a Chronari touching the
 *      Star, Sun and Moon stones in that order; repeat it and the gate sinks.
 *   2. Flooded hall (x 24–34): ride the drifting raft. Aerin: grow a lily bridge.
 *      Kael (once he joins): his field slows the raft.
 *   3. Kael's stasis field (x 41): talk to him → he joins (saved). Waystone x 45.
 *   4. The Rift (x 48–60): anomaly stones flicker over the water. Aaron: they
 *      are whole in the Past. Kael: his temporal field holds them in the Present.
 *   5. Tide seal (vault door x 78): Sun stone (x 63) → ride the lift to the
 *      Moon stone on the high ledge (x 69.2) → drop, Shift to the Past, Star
 *      stone (x 73, worn smooth in the Present). Echo Sight shows 1/2/3 marks.
 * Optional: Kael's old cell, a hidden alcove up Echo Sight steps past the vault
 * door (relic), a data log on the lift ledge, a Time Shard over the rift in the
 * Past, an Echo Sight memory of the Fracture.
 * Finale: the Stillwater Guardian keeps the Time Spear on the shrine (x 95, see
 * src/bosses/GuardianConfig.ts). It is a level guardian, not one of the four named
 * bosses: the first of those (the Warden) belongs to Chapter 4 (spec §12).
 * Ground top surface is y = 0.
 */
export const STILLWATER_VAULT: LevelDef = layRoad({
  id: 'ch2-stillwater-vault',
  number: num('ch2-stillwater-vault'),
  stage: 6,
  chapter: 2,
  name: 'The Stillwater Vault',
  subtitle: 'Free the man outside time',
  environment: 'sunkenRuins',
  spawn: { x: 0, y: 1 },
  bounds: { minX: -5, maxX: 100 },
  timeShift: true,
  intro: {
    title: 'The Stillwater Vault',
    text: 'The temple doors open onto a hall where the water does not move at all — not a ripple. Dust hangs in the air without falling. Deep inside, a sphere of light hums, and in it a man stands with one hand raised, as if he had been about to knock.',
  },
  outro: 'Three of you now. Kael keeps glancing at the Time Core as if it were an old friend he never expected to see again.',
  chapterEnding: {
    title: 'End of Chapter 2 · Sunken Ruins',
    text: 'Kael remembers the day the Chrono Engine broke the world: a light that tore every hour loose from the next, and a stasis field that saved him by stealing him from time. He knows the Core on Aaron\'s wrist — the Chronari built it to mend the Engine, not to rule it. "Whoever wants time to stand still," he says, "is still out there. And the canyons east of here still glow with their experiments." Next: Chapter 3 — Crystal Canyons.',
  },
  objectives: [
    'Enter the drowned temple',
    'Open the vault gate',
    'Cross the flooded hall',
    'Reach the light in the vault',
    'Cross the Rift',
    'Wake the tide seal',
    'Leave the vault',
    'Face the Stillwater Guardian',
    'Take the Time Spear',
  ],
  blocks: [
    // --- Antechamber (ground A: -5 → 24)
    { x: 9.5, y: -2, w: 29, h: 4, style: 'ground' },
    { x: -5.5, y: 3, w: 1, h: 10, style: 'stone' }, // left wall
    // --- Flooded hall 24 → 34 (the drifting raft, see `movers`)
    // --- Stasis hall (ground B: 34 → 48)
    { x: 41, y: -2, w: 14, h: 4, style: 'ground' },
    // --- The Rift 48 → 60 (anomaly stones, see `unstables`)
    // --- Seal court (ground C: 60 → 64.8, lift well 64.8 → 67.2, ground D 67.2 → 100)
    { x: 62.4, y: -2, w: 4.8, h: 4, style: 'ground' },
    { x: 66, y: -2.125, w: 2.4, h: 3.75, style: 'stone' }, // lift well floor, top -0.25
    { id: 'lift-ledge', x: 68.8, y: 6.0, w: 2.4, h: 0.4, style: 'ruinStone' },
    { x: 83.6, y: -2, w: 32.8, h: 4, style: 'ground' },
    // hidden alcove past the vault door (Echo Sight steps)
    { id: 'alcove', x: 87.5, y: 3.7, w: 3, h: 0.4, style: 'ruinStone' },
    { x: 95, y: 0.1, w: 5, h: 0.2, style: 'shrine' },
    { x: 100.5, y: 5, w: 1, h: 10, style: 'stone' }, // right wall
  ],
  triggers: [
    { id: 'cp-start', kind: 'checkpoint', x: 0, y: 1, w: 2, h: 3 },
    { id: 'hint-ghost', kind: 'hint', x: 3.5, y: 1, w: 1.4, h: 3, text: 'Three stones and a sealed gate. Someone opened it once — Echo Sight (Q) may still show them doing it.' },
    { id: 'cp-hall', kind: 'checkpoint', x: 22.6, y: 1, w: 1.2, h: 3, objective: 2 },
    { id: 'hint-raft', kind: 'hint', x: 23.2, y: 1, w: 0.8, h: 3, text: 'A raft of temple timbers drifts across the hall. Step on when it comes to rest beside you.' },
    { id: 'obj-light', kind: 'objective', x: 35.5, y: 1, w: 2, h: 3, objective: 3 },
    { id: 'cp-waystone', kind: 'checkpoint', x: 45, y: 1, w: 2, h: 3 },
    { id: 'hint-rift', kind: 'hint', era: 'present', x: 46.6, y: 1, w: 1.2, h: 3, text: 'The Rift: stones phase in and out of time. Kael can hold them still (switch at the waystone: C) — or cross where they were whole.' },
    { id: 'cp-seal', kind: 'checkpoint', x: 61, y: 1, w: 1.6, h: 3, objective: 5 },
    { id: 'hint-seal', kind: 'hint', x: 62.4, y: 1, w: 1, h: 3, text: 'The tide seal: Sun, Moon and Star. The Moon stone sits high on the ledge — the old lift still rises to it.' },
    {
      id: 'secret-cell', kind: 'secret', x: 87.5, y: 5, w: 3, h: 2.2,
      lore: { title: 'Hidden Room · Kael\'s Cell', text: 'A narrow room with a cot, a cup and a calendar whose pages all show the same day. A coat hangs on a hook — Kael\'s size, Kael\'s colour, centuries old and perfectly dry.' },
    },
    { id: 'cp-exit', kind: 'checkpoint', x: 82, y: 1, w: 2, h: 3, objective: 6 },
    { id: 'goal', kind: 'goal', x: 95, y: 1.4, w: 3, h: 3 },
  ],
  decor: [
    { kind: 'statue', x: 2.5, y: 0, z: -2.8 },
    { kind: 'pillar', x: 8.5, y: 0, z: -2.4 },
    { kind: 'pillar', x: 13.5, y: 0, z: -2.4 },
    { kind: 'arch', x: 21, y: 0, z: -2.6 },
    { kind: 'pillar', x: 36, y: 0, z: -2.2 },
    { kind: 'statue', x: 44, y: 0, z: -2.8 },
    { kind: 'arch', x: 54, y: 0, z: -3.4 },
    { kind: 'brokenPillar', x: 61.5, y: 0, z: -2.4 },
    { kind: 'pillar', x: 74.5, y: 0, z: -2.2, presence: 'past' },
    { kind: 'brokenPillar', x: 74.5, y: 0, z: -2.2, presence: 'present' },
    { kind: 'arch', x: 78, y: 0, z: -2.6 },
    { kind: 'rock', x: 91, y: 0, z: -1.6 },
    { kind: 'pillar', x: 98, y: 0, z: -2.2 },
  ],
  interactables: [
    { id: 'gate-star', kind: 'glyphStone', glyph: 'star', x: 6, y: 0, puzzle: 'vault-gate-seal' },
    { id: 'gate-sun', kind: 'glyphStone', glyph: 'sun', x: 11, y: 0, puzzle: 'vault-gate-seal' },
    { id: 'gate-moon', kind: 'glyphStone', glyph: 'moon', x: 16, y: 0, puzzle: 'vault-gate-seal' },
    {
      id: 'seed-hall', kind: 'vineSeed', x: 23, y: 0,
      grows: [{ x: 29, y: -0.15, w: 10.4, h: 0.3 }],
      lore: { title: 'Lily Bridge', text: 'Roots race across the still water — the only thing in the hall that moves at normal speed.' },
    },
    {
      id: 'recruit-kael', kind: 'recruit', character: 'kael', x: 41, y: 0, objective: 4,
      lore: {
        title: 'Kael · The Time Walker',
        text: 'The Core flares and the sphere of light splits like ice. The man inside stumbles out, gasping. "That light — a Time Core. Then the Chronari finished it." He looks at the still water, the dust, the drowned hall. "How long?" When you tell him, he is quiet for a while. "I was here the day the Engine broke. The field saved me — it took me out of time. Now let me pay that back." Kael joins: his temporal field slows moving platforms and holds unstable stones still.',
      },
    },
    { id: 'seal-sun', kind: 'glyphStone', glyph: 'sun', x: 63, y: 0, puzzle: 'tide-seal' },
    { id: 'seal-moon', kind: 'glyphStone', glyph: 'moon', x: 69.2, y: 6.2, puzzle: 'tide-seal' },
    {
      id: 'seal-star', kind: 'glyphStone', glyph: 'star', x: 73, y: 0, puzzle: 'tide-seal', worksIn: 'past',
      dormantText: 'Centuries of still water have worn the Star stone smooth. In the city\'s own time its glyph was sharp.',
    },
  ],
  puzzles: [
    { id: 'vault-gate-seal', order: ['gate-star', 'gate-sun', 'gate-moon'], opens: 'vault-gate', objective: 1 },
    { id: 'tide-seal', order: ['seal-sun', 'seal-moon', 'seal-star'], opens: 'vault-door', objective: 6 },
  ],
  doors: [
    sealDoor('l6-vault-exit', 92.1, 0),
   
    { id: 'vault-gate', x: 20, y: 2.2, w: 1.2, h: 4.4 },
    { id: 'vault-door', x: 78, y: 2.2, w: 1.2, h: 4.4 },
  ],
  movers: [
    // a raft of temple timbers; rests flush with the antechamber edge (24)
    { id: 'hall-raft', x: 25.6, y: -0.125, w: 2.4, h: 0.25, dx: 6.8, dy: 0, period: 5.5 },
    // the old lift: rests flush in its well (top 0), rises to top 6.0 beside the high ledge
    { id: 'seal-lift', x: 66, y: -0.125, w: 2.3, h: 0.25, dx: 0, dy: 6, period: 3.2 },
  ],
  unstables: [
    { id: 'rift-1', x: 49.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0 },
    { id: 'rift-2', x: 52.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 0.65 },
    { id: 'rift-3', x: 55.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.3 },
    { id: 'rift-4', x: 58.5, y: -0.2, w: 3.0, h: 0.4, stableIn: 'past', offset: 1.95 },
  ],
  echoes: [
    {
      id: 'ghost-keeper', kind: 'ghost', x: 3, y: 0,
      route: [{ x: 3 }, { x: 6, touch: 'gate-star' }, { x: 11, touch: 'gate-sun' }, { x: 16, touch: 'gate-moon' }, { x: 18 }],
    },
    { id: 'sym-sun', kind: 'symbol', glyph: 'sun', marks: 1, x: 63, y: 2.6 },
    { id: 'sym-moon', kind: 'symbol', glyph: 'moon', marks: 2, x: 69.2, y: 8.8 },
    { id: 'sym-star', kind: 'symbol', glyph: 'star', marks: 3, x: 73, y: 2.6 },
    // the way up to Kael's old cell
    { id: 'cell-step-1', kind: 'path', x: 81.5, y: 1.15, w: 2.0, h: 0.3 },
    { id: 'cell-step-2', kind: 'path', x: 84, y: 2.45, w: 2.0, h: 0.3 },
  ],
  collectibles: [
    {
      id: 'memory-fracture', kind: 'memory', x: 38.5, y: 1.6, echoOnly: true,
      lore: { title: 'Memory Fragment · The Fracture', text: 'Kael, younger, runs down this hall as the light behind him tears the air into shards. A Chronari engineer slams a lever and the stasis field blooms around him just as the wave arrives.' },
    },
    {
      id: 'shard-rift', kind: 'shard', x: 55.5, y: 1.4, presence: 'past',
      lore: { title: 'Time Shard', text: 'Hanging above the Rift where the floor was whole — a splinter of the hour the city sank.' },
    },
    {
      id: 'log-stasis', kind: 'log', x: 69.8, y: 7.1,
      lore: { title: 'Data Log · Stasis Protocol', text: '"Field integrity holds. Occupant: Kael, field engineer, second class. We have no way to release him without a Core. The Director says that is for the best. I left the lift running so someone, some day, can reach the seal."' },
    },
    {
      id: 'relic-hourglass', kind: 'relic', x: 88.4, y: 4.6,
      lore: { title: 'Chronari Relic · Still Hourglass', text: 'An hourglass whose sand hangs motionless halfway down. Kael smiles when he sees it: "Mine. I always meant to turn it over."' },
    },
  ],
}, ROADS.l6);
