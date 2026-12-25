import type { Level, Point } from './types';
import { REGIONS, TOTAL_LEVELS } from './regions';

/**
 * Marker positions on the world-map art (1280 × 720), in level order, following the painted path.
 * Level n is MARKER_POSITIONS[n - 1].
 */
export const MARKER_POSITIONS: readonly Point[] = [
  // Ancient Forest 1–4
  { x: 215, y: 515 }, { x: 290, y: 505 }, { x: 370, y: 500 }, { x: 445, y: 512 },
  // Sunken Ruins 5–6
  { x: 620, y: 578 }, { x: 760, y: 582 },
  // Crystal Canyons 7–8
  { x: 1000, y: 535 }, { x: 1120, y: 470 },
  // Abandoned City 9–11
  { x: 1090, y: 385 }, { x: 990, y: 345 }, { x: 935, y: 275 },
  // Echo Caverns 12–19
  { x: 745, y: 320 }, { x: 690, y: 352 }, { x: 630, y: 360 }, { x: 570, y: 366 },
  { x: 515, y: 363 }, { x: 470, y: 345 }, { x: 445, y: 310 }, { x: 400, y: 318 },
  // Temporal Peaks 20–27
  { x: 345, y: 322 }, { x: 292, y: 306 }, { x: 262, y: 276 }, { x: 222, y: 252 },
  { x: 206, y: 218 }, { x: 240, y: 196 }, { x: 290, y: 170 }, { x: 258, y: 145 },
  // Time Lab 28–38
  { x: 830, y: 142 }, { x: 878, y: 147 }, { x: 926, y: 142 }, { x: 968, y: 125 }, { x: 1010, y: 108 },
  { x: 1055, y: 112 }, { x: 1100, y: 118 }, { x: 1142, y: 108 }, { x: 1120, y: 72 }, { x: 1060, y: 75 }, { x: 1000, y: 70 },
  // Final Timeline 39–50
  { x: 425, y: 95 }, { x: 385, y: 104 }, { x: 345, y: 110 }, { x: 305, y: 104 }, { x: 262, y: 100 }, { x: 222, y: 104 },
  { x: 188, y: 75 }, { x: 222, y: 50 }, { x: 262, y: 62 }, { x: 352, y: 70 }, { x: 392, y: 62 }, { x: 312, y: 46 },
];

type LevelDetails = Pick<Level, 'name' | 'description' | 'objective' | 'puzzleCategory' | 'abilities' | 'collectibles' | 'rewards'>;

/**
 * Details of the levels already built in the game (game/, src/levels/data/).
 * Descriptions never spell out puzzle solutions.
 */
const DEVELOPED: Record<number, LevelDetails> = {
  1: {
    name: 'The Waking Grove', objective: 'Find the light in the forest',
    description: 'Aaron wakes in an ancient grove and finds the Time Core that lets him step between the Present and the Past.',
    puzzleCategory: 'Time Shift introduction', abilities: ['Time Shift (Aaron)'],
    collectibles: ['1 Time Shard', '1 Memory Fragment', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The Time Core (Time Shift)'],
  },
  2: {
    name: 'The Forest Gate', objective: 'Open the old shrine door',
    description: 'A sealed Chronari shrine guards the way deeper into the forest. Its marks only show to those who look through time.',
    puzzleCategory: 'Echo Sight order puzzle', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Time Shard', '3 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: undefined,
  },
  3: {
    name: 'The Thornwood', objective: 'Find the voice in the thorns',
    description: 'A wood of living thorns where someone has been waiting a very long time.',
    puzzleCategory: 'Time Shift traversal', abilities: ['Time Shift (Aaron)', 'Nature Manipulation (Aerin, optional routes)'],
    collectibles: ['1 Time Shard', '1 Memory Fragment', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['Aerin joins the party'],
  },
  4: {
    name: 'The Heartwood', objective: 'Wake the roots of the forest',
    description: 'The heart of the forest, and the first sign of the Fracture. The chapter finale.',
    puzzleCategory: 'Three-root sequence and the Fracture Rift', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional routes)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['Chapter ending', 'Achievement: The Forest Remembers'],
  },
  5: {
    name: 'The Drowned Causeway', objective: 'Follow the causeway into the flood',
    description: 'A broken causeway into a drowned Chronari city, where the water rises in the Present and drains in the Past.',
    puzzleCategory: 'Tide seal and Time Shift traversal', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional routes)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: undefined,
  },
  6: {
    name: 'The Stillwater Vault', objective: 'Free the man outside time',
    description: 'A sealed vault beneath the still water holds someone who has been outside time since the Engine broke. The chapter finale.',
    puzzleCategory: 'Echo ghost order, lift and three-seal court', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Temporal Control (Kael, optional routes)'],
    collectibles: ['1 Time Shard', '1 Memory Fragment', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['Kael joins the party', 'Chapter ending'],
  },
  7: {
    name: 'The Prism Road', objective: 'Follow the light through the canyon',
    description: 'A road once lit by beams of light, now broken and overgrown with crystal. The old lamps still burn, if someone shows the light where to go.',
    puzzleCategory: 'Light beams and prisms', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional routes)', 'Temporal Control (Kael, optional routes)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: undefined,
  },
  8: {
    name: 'The Stillpoint', objective: 'Wake the laboratory between two ages',
    description: 'A Chronari laboratory where someone tried to make one moment last for ever. The chapter finale.',
    puzzleCategory: 'Light beams across two ages', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional routes)', 'Temporal Control (Kael, optional routes)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['Chapter ending'],
  },
  9: {
    name: 'The Street of Gears', objective: 'Wake the machines of the empty city',
    description: 'A city of machines where nobody has lived since the Fracture. And yet someone has swept the road.',
    puzzleCategory: 'Generators in two ages', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional route)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: undefined,
  },
  10: {
    name: 'The Engineer\'s Workshop', objective: 'Follow the sound of the hammer',
    description: 'Behind the silent foundry somebody is repairing machines that no one needs any more.',
    puzzleCategory: 'Order puzzle across two ages', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Mechanical Repair (Nyra)', 'Temporal Control (Kael, optional route)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['Nyra joins the party'],
  },
  11: {
    name: 'The Warden\'s Works', objective: 'Face the guard that was never told to stop',
    description: 'The hall where the Chrono Engine was built. Its guard has walked up and down in it ever since: the Warden, the first boss.',
    puzzleCategory: 'Light, generators and a boss', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Mechanical Repair (Nyra)', 'Nature Manipulation (Aerin, optional route)'],
    collectibles: ['1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The second Time Spear', 'The end of Chapter 4'],
  },
  12: {
    name: 'The Answering Dark', objective: 'Follow the Engine into the caves',
    description: 'Caverns where every sound comes back changed. Somewhere below, time itself has hardened into red stone.',
    puzzleCategory: 'Echo Sight and false walls', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional route)'],
    collectibles: ['3 Rubies', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The first Rubies'],
  },
  13: {
    name: 'The Memory Well', objective: 'Hear what the Engine heard',
    description: 'The bottom of the caverns, where every echo gathers. An echo of its Guardian still stands there.',
    puzzleCategory: 'Echo Sight, light and a boss', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)', 'Nature Manipulation (Aerin, optional route)'],
    collectibles: ['2 Rubies', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The memory of a spear', 'The Night of the Great Fracture'],
  },
  14: {
    name: 'The Crystal Cathedral', objective: 'Follow the song upward',
    description: 'A hall as tall as a mountain, all of crystal. Every crystal in it hums the same six notes, and not every floor in it is real.',
    puzzleCategory: 'Three paths, light and hidden clues', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The light of the great crystal'],
  },
  15: {
    name: 'The Lost Settlement', objective: 'Find who is giggling',
    description: 'An empty village, a thousand years old, and somebody in it is still playing hide and seek.',
    puzzleCategory: 'Hide and seek with Echo Sight', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The story of Mira, in five parts'],
  },
  16: {
    name: 'The Memory Labyrinth', objective: 'Leave the room',
    description: 'The same room, again and again. Three doorways, and something is always different.',
    puzzleCategory: 'Spot what is different', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The way out of a lie'],
  },
  17: {
    name: 'The Shattered Observatory', objective: 'Ride the sky machine',
    description: 'Great golden wheels turn in the dark. The Chronari used them to look at what comes next.',
    puzzleCategory: 'Riding the wheels and a star map', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['A look through the last lens'],
  },
  18: {
    name: 'The Heart of Echoes', objective: 'Listen to the beat of time',
    description: 'Here time turns by itself, on a beat. Aaron cannot command it. He can only listen.',
    puzzleCategory: 'Moving on the beat of time', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['A memory of the Great Fracture'],
  },
  19: {
    name: 'The Guardian of the Caverns', objective: 'Answer the Echo Guardian',
    description: 'The last climb. Everything the caverns taught comes back once, and at the top someone is humming.',
    puzzleCategory: 'Every trick of the caverns, and a boss', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The third Time Spear'],
  },
  20: {
    name: 'The Ascending Frontier', objective: 'Reach the first camp',
    description: 'Out of the dark at last, into an enormous sky. The snow here falls when you step on it, and then it mends.',
    puzzleCategory: 'Snow that breaks and mends', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The road to the peaks'],
  },
  21: {
    name: 'The Frozen Timeline', objective: 'Outrun a thousand years of snow',
    description: 'A whole avalanche hangs in the air and does not fall. Boulders move only while you stand on them. Do not wake the rest.',
    puzzleCategory: 'Boulders stuck in time, and a chase', abilities: ['Time Shift (Aaron)', 'Echo Sight (Aaron)'],
    collectibles: ['1 Ruby', '1 Time Shard', '2 Memory Fragments', '1 Relic', '1 Chronari Data Log', '1 hidden place'],
    rewards: ['The second that was let go'],
  },
};

function buildLevels(): Level[] {
  const levels: Level[] = [];
  for (const region of REGIONS) {
    for (let n = region.firstLevel; n <= region.lastLevel; n++) {
      const d = DEVELOPED[n];
      levels.push({
        number: n,
        regionId: region.id,
        developed: d !== undefined,
        name: d?.name, description: d?.description, objective: d?.objective, puzzleCategory: d?.puzzleCategory,
        abilities: d?.abilities, collectibles: d?.collectibles, rewards: d?.rewards,
        pos: MARKER_POSITIONS[n - 1],
      });
    }
  }
  return levels.sort((a, b) => a.number - b.number);
}

export const LEVELS: readonly Level[] = buildLevels();
if (LEVELS.length !== TOTAL_LEVELS) throw new Error(`Level data has ${LEVELS.length} levels, expected ${TOTAL_LEVELS}`);

export const levelByNumber = (n: number): Level | undefined => LEVELS.find((l) => l.number === n);
export const levelsOfRegion = (regionId: string): Level[] => LEVELS.filter((l) => l.regionId === regionId);
export const NOT_DESIGNED = 'Not designed yet';
