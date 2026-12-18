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
    overview: 'A young explorer who follows a light into the Ancient Forest and finds a Chronari Time Core on a forgotten altar. With it he can step between the broken Present and the golden Past.',
    biography: [
      'Aaron grew up among the floating ruins of Aetheria, long after the Great Fracture shattered the flow of time. Curious and stubborn, he wanders where others will not.',
      'The Time Core on his wrist was built "to step between what was and what is". Later it wakes a second gift: Echo Sight, the power to see what happened in a place long ago.',
    ],
    recruitmentStory: 'The starting character. Aaron finds the Time Core in Level 1, The Waking Grove, and awakens Echo Sight at the Forest Gate (Level 2).',
    abilities: [
      { id: 'time-shift', name: 'Time Shift', description: 'Switch between the Present and the Past. Bridges that collapsed stand again, sealed doors open, and some objects exist in only one era.', icon: icon('time-shift') },
      { id: 'echo-sight', name: 'Echo Sight', description: 'For a few seconds, see echoes of the past: hidden paths, symbols and the memories of people who were here.', icon: icon('echo-sight') },
    ],
    portrait: portrait('aaron'),
    model: { path: 'models/characters/aaron.glb', status: 'available', note: 'Rigged sculpted model from the game build (idle, walk, run, jump).' },
    voice: { direction: 'Young, curious, determined explorer.', status: 'notWritten' },
    devStatus: 'inGame',
  },
  {
    id: 'aerin', name: 'Aerin', title: 'The Nature Keeper', tier: 'story', recruitment: { kind: 'story', level: 3 }, accent: '#7dff8a',
    element: 'Nature', role: 'Support — living bridges and paths',
    overview: 'Guardian of a grove that refused to die. Aerin speaks to roots and seeds, and can make the forest grow a path where there was none.',
    biography: [
      'When the Fracture tore through the Ancient Forest, thorns grew from the wound. Aerin kept her grove alive alone, season after season, waiting for someone who could help.',
      'Warm and patient, she remembers the forest as it was — and she is the first to suspect that someone wanted time to stand still.',
    ],
    recruitmentStory: 'Joins Aaron in Level 3, The Thornwood (Ancient Forest).',
    abilities: [
      { id: 'nature-manipulation', name: 'Nature Manipulation', description: 'Wake dormant vine seeds so they grow into bridges or steps, open overgrown paths and restore living things.', icon: icon('nature') },
    ],
    portrait: portrait('aerin'),
    model: { path: 'models/characters/aerin.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Calm, warm, connected to nature.', status: 'notWritten' },
    devStatus: 'inGame',
  },
  {
    id: 'kael', name: 'Kael', title: 'The Time Walker', tier: 'story', recruitment: { kind: 'story', level: 6 }, accent: '#b07bff',
    element: 'Time', role: 'Time specialist — slowing and stabilising',
    overview: 'A man who has stood outside time since the Chrono Engine broke. Reserved and hard to read, Kael can hold a moment still long enough to cross it.',
    biography: [
      'Kael was sealed in the Stillwater Vault beneath the Sunken Ruins when the Engine failed. For him, the Fracture happened a moment ago.',
      'He knows more about the Chronari than he says. Freed by Aaron, he walks with the party — and keeps watching the horizon.',
    ],
    recruitmentStory: 'Freed and recruited in Level 6, The Stillwater Vault (Sunken Ruins).',
    abilities: [
      { id: 'temporal-control', name: 'Temporal Control', description: 'Hold a field of slowed time: unstable stones stay solid and moving lifts crawl, so the party can cross.', icon: icon('temporal-control') },
    ],
    portrait: portrait('kael'),
    model: { path: 'models/characters/kael.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Reserved, mysterious and experienced.', status: 'notWritten' },
    devStatus: 'inGame',
  },
  {
    id: 'nyra', name: 'Nyra', title: 'The Engineer', tier: 'story', recruitment: { kind: 'story', level: 10 }, accent: '#ffa53a',
    element: 'Technology and Energy', role: 'Tech specialist — machines and power',
    overview: 'A brilliant engineer who has spent years taking Chronari machines apart to learn how they think. Give her a broken generator and a minute.',
    biography: [
      'Nyra lives among the towers of the Abandoned City, where Chronari workshops still hum with half-dead power.',
      'Confident and quick, she believes every machine can be understood — even the Chrono Engine.',
    ],
    recruitmentStory: 'Joins in Level 10 (Abandoned City). That level is planned, not built yet.',
    abilities: [
      { id: 'tech-energy', name: 'Technology and Energy Manipulation', description: 'Repair and power Chronari machines: spark a dead generator so its gate opens, or redirect energy.', icon: icon('tech-energy') },
    ],
    portrait: portrait('nyra'),
    model: { path: 'models/characters/nyra.glb', status: 'available', note: 'Rigged sculpted model from the game build.' },
    voice: { direction: 'Intelligent, confident and technical.', status: 'notWritten' },
    devStatus: 'inGame',
  },
  {
    id: 'solaris', name: 'Solaris', title: 'The Light Shaper', tier: 'ultra', recruitment: { kind: 'ruby', cost: 5 }, accent: '#ffd15c',
    element: 'Light and Energy', role: 'Light manipulation and advanced environmental puzzles',
    overview: 'A master of pure light. Solaris shapes radiant constructs, clears temporal distortions and lights hidden paths across Aetheria.',
    biography: [
      'Solaris once tended the great lenses that carried sunlight through the Chronari cities. When the Fracture came, the light he guarded split into a thousand broken beams — and he has been gathering them ever since.',
      'Composed and quietly certain, he believes nothing that is truly lit can stay lost.',
    ],
    recruitmentStory: 'Recruited with 5 Rubies, once the Ruby wallet opens at Level 12 (Echo Caverns).',
    abilities: [
      { id: 'radiant-burst', name: 'Radiant Burst', description: 'Unleashes a wave of pure light that damages designated environmental anomalies and clears certain temporal obstacles.', icon: icon('radiant-burst') },
      { id: 'light-dominion', name: 'Light Dominion', description: 'Creates temporary light platforms and barriers, and controls designated light-energy mechanisms.', icon: icon('light-dominion') },
    ],
    portrait: portrait('solaris'),
    model: { path: 'models/characters/solaris.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Composed, authoritative and radiant.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'vexa', name: 'Vexa', title: 'The Shadow Weaver', tier: 'powerful', recruitment: { kind: 'ruby', cost: 3 }, accent: '#c56bff',
    element: 'Shadow', role: 'Stealth, movement and environmental puzzles',
    overview: 'Vexa moves through the spaces light forgets. She steps between shadows and binds what moves too fast to catch.',
    biography: [
      'In the Fracture, some shadows came loose from the things that cast them. Vexa learned to walk through them — and to weave them back together.',
      'Quiet and controlled, she trusts few people, but she never leaves one behind.',
    ],
    recruitmentStory: 'Recruited with 3 Rubies, once the Ruby wallet opens at Level 12.',
    abilities: [
      { id: 'shadow-step', name: 'Shadow Step', description: 'Allows short-range movement between designated shadow points.', icon: icon('shadow-step') },
      { id: 'umbral-bind', name: 'Umbral Bind', description: 'Creates a temporary shadow field that slows selected enemies or moving mechanisms.', icon: icon('umbral-bind') },
    ],
    portrait: portrait('vexa'),
    model: { path: 'models/characters/vexa.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Quiet, mysterious and controlled.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'orion', name: 'Orion', title: 'The Storm Caller', tier: 'powerful', recruitment: { kind: 'ruby', cost: 3 }, accent: '#4fa8ff',
    element: 'Storm', role: 'Energy manipulation and mobility',
    overview: 'Orion rides the storms that still circle the Temporal Peaks, and calls lightning down exactly where it is needed.',
    biography: [
      'The Chronari used storm towers to power their machines. Orion grew up climbing the ruined ones, learning to listen for the moment before the strike.',
      'Bold and energetic, he is always first to jump — and usually lands.',
    ],
    recruitmentStory: 'Recruited with 3 Rubies, once the Ruby wallet opens at Level 12.',
    abilities: [
      { id: 'tempest-strike', name: 'Tempest Strike', description: 'Channels a focused lightning strike to activate designated energy mechanisms.', icon: icon('tempest-strike') },
      { id: 'stormstride', name: 'Stormstride', description: 'Improves movement speed and jumping ability, and allows limited short-range gliding.', icon: icon('stormstride') },
    ],
    portrait: portrait('orion'),
    model: { path: 'models/characters/orion.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Confident, energetic and adventurous.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'lyra', name: 'Lyra', title: 'The Echo Seer', tier: 'moderate', recruitment: { kind: 'ruby', cost: 1 }, accent: '#6fe7ff',
    element: 'Memory', role: 'Memory discovery and investigation',
    overview: 'Lyra reads the past the way others read books. Where Aaron catches glimpses, she sees whole echoes — and can make an object remember.',
    biography: [
      'A scholar of the Chronari archives, Lyra was studying echo-glass when the Fracture struck. Ever since, the past has whispered to her a little louder than to anyone else.',
      'Thoughtful and observant, she notices the detail everyone else walked past.',
    ],
    recruitmentStory: 'Recruited with 1 Ruby, once the Ruby wallet opens at Level 12.',
    abilities: [
      { id: 'echo-vision-plus', name: 'Echo Vision+', description: 'Reveals hidden paths, clues and past events across a wider area.', icon: icon('echo-vision') },
      { id: 'memory-link', name: 'Memory Link', description: "Briefly replays an object's previous state to help solve selected puzzles.", icon: icon('memory-link') },
    ],
    portrait: portrait('lyra'),
    model: { path: 'models/characters/lyra.glb', status: 'available', note: 'Meshy sculpted model, rigged, with idle and talk animations.' },
    voice: { direction: 'Thoughtful, observant and gentle.', status: 'generated' },
    devStatus: 'designed',
  },
  {
    id: 'darius', name: 'Darius', title: 'The Pathfinder', tier: 'basic', recruitment: { kind: 'story', level: 15, provisional: true }, accent: '#5fe39a',
    element: 'Terrain', role: 'Exploration, navigation and traversal',
    overview: 'A practical explorer who has mapped more of the broken world than anyone alive. If there is a way across, Darius has already found it.',
    biography: [
      'Darius makes his living guiding travellers between the floating islands, with a rope, a pair of goggles and a very good memory for ledges.',
      'Friendly and resourceful, he would rather build a bridge than argue about how to cross.',
    ],
    recruitmentStory: 'Joins for free through the story. Proposed: Level 15 (Echo Caverns) — still to be confirmed in the story design.',
    abilities: [
      { id: 'terrain-scan', name: 'Terrain Scan', description: 'Highlights climbable surfaces, interactive objects and secret routes.', icon: icon('terrain-scan') },
      { id: 'field-support', name: 'Field Support', description: 'Creates temporary traversal aids, such as ropes or small bridges, at designated locations.', icon: icon('field-support') },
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
