import { stageNumber } from '../data/levelOrder';
import type { CharacterRecord } from './CharacterData';

const icon = (n: string) => `ui/skills/${n}.png`;
const portrait = (id: string) => `ui/portraits/${id}.jpg`;

/**
 * The roster. Add a character by adding a record here — the Characters screen, filters and
 * tests pick it up automatically. Order = roster order.
 *
 * The four original companions follow the game's Character Bible. The five new characters follow the
 * approved character sheet (names, titles, tiers, costs, skills); their biographies are original
 * introductions written for this site and can be edited.
 */
export const CHARACTERS: readonly CharacterRecord[] = [
  {
    id: 'aaron', name: 'Aaron', title: 'The Time Explorer', tier: 'story', recruitment: { kind: 'start' }, accent: '#46e3ff',
    element: 'Time', role: 'Explorer — era shifting and echoes',
    overview: 'He followed a light to a Chronari Time Core. Now he walks between Present and Past.',
    biography: [
      'Aaron grew up among the floating ruins of Aetheria, long after the Great Fracture shattered the flow of time. Curious and stubborn, he wanders where others will not.',
      'The Time Core on his wrist was built "to step between what was and what is". Later it wakes a second gift: Echo Sight, the power to see what happened in a place long ago.',
    ],
    recruitmentStory: `The starting character. Aaron finds the Time Core in Level ${stageNumber(1)}, The Waking Grove, and awakens Echo Sight at the Forest Gate (Level ${stageNumber(2)}).`,
    abilities: [
      { id: 'time-shift', name: 'Time Shift', description: 'Step between Present and Past to cross what is broken.', icon: icon('time-shift') },
      { id: 'echo-sight', name: 'Echo Sight', description: 'For a few seconds, see the past: hidden paths, symbols, memories.', icon: icon('echo-sight') },
    ],
    portrait: portrait('aaron'),
    model: { path: 'models/characters/aaron.glb', status: 'available', note: 'Rigged sculpted model from the game build (idle, walk, run, jump).' },
    voice: { direction: 'Young, curious, determined explorer.', status: 'generated' },
    devStatus: 'inGame',
  },
  {
    id: 'aerin', name: 'Aerin', title: 'The Nature Keeper', tier: 'story', recruitment: { kind: 'story', level: stageNumber(3) }, accent: '#7dff8a',
    element: 'Nature', role: 'Support — living bridges and paths',
    overview: 'Guardian of a grove that refused to die. Aerin speaks to roots and seeds, and can make the forest grow a path where there was none.',
    biography: [
      'When the Fracture tore through the Ancient Forest, thorns grew from the wound. Aerin kept her grove alive alone, season after season, waiting for someone who could help.',
      'Warm and patient, she remembers the forest as it was — and she is the first to suspect that someone wanted time to stand still.',
    ],
    recruitmentStory: `Joins Aaron in Level ${stageNumber(3)}, The Thornwood (Ancient Forest).`,
    abilities: [
      { id: 'nature-manipulation', name: 'Nature Manipulation', description: 'Wake sleeping seeds to grow bridges and steps, and open overgrown paths.', icon: icon('nature') },
    ],
    portrait: portrait('aerin'),
    model: { path: 'models/characters/aerin.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Calm, warm, connected to nature.', status: 'generated' },
    devStatus: 'inGame',
  },
  {
    id: 'kael', name: 'Kael', title: 'The Time Walker', tier: 'story', recruitment: { kind: 'story', level: stageNumber(6) }, accent: '#b07bff',
    element: 'Time', role: 'Time specialist — slowing and stabilising',
    overview: 'A man who has stood outside time since the Chrono Engine broke. Reserved and hard to read, Kael can hold a moment still long enough to cross it.',
    biography: [
      'Kael was sealed in the Stillwater Vault beneath the Sunken Ruins when the Engine failed. For him, the Fracture happened a moment ago.',
      'He knows more about the Chronari than he says. Freed by Aaron, he walks with the party — and keeps watching the horizon.',
    ],
    recruitmentStory: `Freed and recruited in Level ${stageNumber(6)}, The Stillwater Vault (Sunken Ruins).`,
    abilities: [
      { id: 'temporal-control', name: 'Temporal Control', description: 'Slow time in a field: unstable stones hold and moving lifts crawl.', icon: icon('temporal-control') },
    ],
    portrait: portrait('kael'),
    model: { path: 'models/characters/kael.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Reserved, mysterious and experienced.', status: 'generated' },
    devStatus: 'inGame',
  },
  {
    id: 'nyra', name: 'Nyra', title: 'The Engineer', tier: 'story', recruitment: { kind: 'story', level: stageNumber(10) }, accent: '#ffa53a',
    element: 'Technology and Energy', role: 'Tech specialist — machines and power',
    overview: 'A brilliant engineer who has spent years taking Chronari machines apart to learn how they think. Give her a broken generator and a minute.',
    biography: [
      'Nyra lives among the towers of the Abandoned City, where Chronari workshops still hum with half-dead power.',
      'Confident and quick, she believes every machine can be understood — even the Chrono Engine.',
    ],
    recruitmentStory: `Joins in Level ${stageNumber(10)} (Abandoned City), where she has been repairing machines that no one needs any more.`,
    abilities: [
      { id: 'tech-energy', name: 'Technology and Energy Manipulation', description: 'Spark dead Chronari generators so their gates open, or redirect energy.', icon: icon('tech-energy') },
    ],
    portrait: portrait('nyra'),
    model: { path: 'models/characters/nyra.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Intelligent, confident and technical.', status: 'generated' },
    devStatus: 'inGame',
  },
  {
    id: 'solaris', name: 'Solaris', title: 'The Light Shaper', tier: 'ultra', recruitment: { kind: 'ruby', cost: 5 }, accent: '#ffd15c',
    element: 'Light and Energy', role: 'Light manipulation and advanced environmental puzzles',
    overview: 'Keeper of the great lenses. He gathers the light that the Fracture broke apart.',
    biography: [
      'Solaris once tended the great lenses that carried sunlight through the Chronari cities. When the Fracture came, the light he guarded split into a thousand broken beams — and he has been gathering them ever since.',
      'Composed and quietly certain, he believes nothing that is truly lit can stay lost.',
    ],
    recruitmentStory: `Recruited with 5 Rubies, once the Ruby wallet opens at Level ${stageNumber(12)} (Echo Caverns).`,
    abilities: [
      { id: 'radiant-burst', name: 'Radiant Burst', description: 'A wave of light that breaks anomalies and obstacles.', icon: icon('radiant-burst') },
      { id: 'light-dominion', name: 'Light Dominion', description: 'Makes platforms and barriers of light, and controls light machines.', icon: icon('light-dominion') },
    ],
    portrait: portrait('solaris'),
    model: { path: 'models/characters/solaris.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Composed, authoritative and radiant.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'vexa', name: 'Vexa', title: 'The Shadow Weaver', tier: 'powerful', recruitment: { kind: 'ruby', cost: 3 }, accent: '#c56bff',
    element: 'Shadow', role: 'Stealth, movement and environmental puzzles',
    overview: 'She walks through shadows the Fracture tore loose, and weaves them back together.',
    biography: [
      'In the Fracture, some shadows came loose from the things that cast them. Vexa learned to walk through them — and to weave them back together.',
      'Quiet and controlled, she trusts few people, but she never leaves one behind.',
    ],
    recruitmentStory: `Recruited with 3 Rubies, once the Ruby wallet opens at Level ${stageNumber(12)}.`,
    abilities: [
      { id: 'shadow-step', name: 'Shadow Step', description: 'Move a short way from one shadow point to another.', icon: icon('shadow-step') },
      { id: 'umbral-bind', name: 'Umbral Bind', description: 'A field of shadow that slows enemies or moving machines.', icon: icon('umbral-bind') },
    ],
    portrait: portrait('vexa'),
    model: { path: 'models/characters/vexa.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Quiet, mysterious and controlled.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'orion', name: 'Orion', title: 'The Storm Caller', tier: 'powerful', recruitment: { kind: 'ruby', cost: 3 }, accent: '#4fa8ff',
    element: 'Storm', role: 'Energy manipulation and mobility',
    overview: 'He grew up on ruined storm towers, and calls lightning exactly where it is needed.',
    biography: [
      'The Chronari used storm towers to power their machines. Orion grew up climbing the ruined ones, learning to listen for the moment before the strike.',
      'Bold and energetic, he is always first to jump — and usually lands.',
    ],
    recruitmentStory: `Recruited with 3 Rubies, once the Ruby wallet opens at Level ${stageNumber(12)}.`,
    abilities: [
      { id: 'tempest-strike', name: 'Tempest Strike', description: 'A focused lightning strike that wakes energy machines.', icon: icon('tempest-strike') },
      { id: 'stormstride', name: 'Stormstride', description: 'Run faster, jump higher and glide a short way.', icon: icon('stormstride') },
    ],
    portrait: portrait('orion'),
    model: { path: 'models/characters/orion.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Confident, energetic and adventurous.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'lyra', name: 'Lyra', title: 'The Echo Seer', tier: 'moderate', recruitment: { kind: 'ruby', cost: 1 }, accent: '#6fe7ff',
    element: 'Memory', role: 'Memory discovery and investigation',
    overview: 'A scholar the past whispers to. Where others see ruins, she sees whole echoes.',
    biography: [
      'A scholar of the Chronari archives, Lyra was studying echo-glass when the Fracture struck. Ever since, the past has whispered to her a little louder than to anyone else.',
      'Thoughtful and observant, she notices the detail everyone else walked past.',
    ],
    recruitmentStory: `Recruited with 1 Ruby, once the Ruby wallet opens at Level ${stageNumber(12)}.`,
    abilities: [
      { id: 'echo-vision-plus', name: 'Echo Vision+', description: 'Reveals hidden paths, clues and past events over a wider area.', icon: icon('echo-vision') },
      { id: 'memory-link', name: 'Memory Link', description: 'Briefly replays what an object used to be, to help solve puzzles.', icon: icon('memory-link') },
    ],
    portrait: portrait('lyra'),
    model: { path: 'models/characters/lyra.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Thoughtful, observant and gentle.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'darius', name: 'Darius', title: 'The Pathfinder', tier: 'basic', recruitment: { kind: 'story', level: stageNumber(15), provisional: true }, accent: '#5fe39a',
    element: 'Terrain', role: 'Exploration, navigation and traversal',
    overview: 'He has mapped more of the broken world than anyone. If there is a way, he knows it.',
    biography: [
      'Darius makes his living guiding travellers between the floating islands, with a rope, a pair of goggles and a very good memory for ledges.',
      'Friendly and resourceful, he would rather build a bridge than argue about how to cross.',
    ],
    recruitmentStory: `Joins for free through the story. Proposed: Level ${stageNumber(15)} (Echo Caverns) — still to be confirmed in the story design.`,
    abilities: [
      { id: 'terrain-scan', name: 'Terrain Scan', description: 'Highlights climbable walls, useful objects and secret routes.', icon: icon('terrain-scan') },
      { id: 'field-support', name: 'Field Support', description: 'Sets up ropes or small bridges at marked places.', icon: icon('field-support') },
    ],
    portrait: portrait('darius'),
    model: { path: 'models/characters/darius.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Friendly, practical and resourceful.', status: 'generated' },
    devStatus: 'designed',
  },
];

export const characterById = (id: string): CharacterRecord | undefined => CHARACTERS.find((c) => c.id === id);

/** Neighbour in roster order (wraps), for previous / next. */
export function neighbour(id: string, step: 1 | -1): CharacterRecord {
  const i = Math.max(0, CHARACTERS.findIndex((c) => c.id === id));
  return CHARACTERS[(i + step + CHARACTERS.length) % CHARACTERS.length];
}
