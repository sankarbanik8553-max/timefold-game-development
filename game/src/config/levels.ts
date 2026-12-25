/**
 * The order of the levels, chapter by chapter, and how many each chapter will have (docs/MORE_LEVELS.md).
 * A level's number is its place here, so a level can be added without touching any other. The website
 * keeps the same list (website/src/data/levelOrder.ts); a test compares the two.
 */
export const LEVEL_ORDER: readonly { size: number; built: readonly string[] }[] = [
  { size: 5, built: ['ch1-waking-grove', 'proto-forest-gate', 'ch1-thornwood', 'ch1-heartwood', 'ch1-rootway'] },
  { size: 3, built: ['ch2-drowned-causeway', 'ch2-stillwater-vault', 'ch2-sunken-library'] },
  { size: 2, built: ['ch3-prism-road', 'ch3-stillpoint'] },
  { size: 3, built: ['ch4-gear-street', 'ch4-workshop', 'ch4-wardens-works'] },
  { size: 8, built: ['ch5-answering-dark', 'ch5-memory-well', 'ch5-crystal-cathedral', 'ch5-lost-settlement', 'ch5-memory-labyrinth', 'ch5-shattered-observatory', 'ch5-heart-of-echoes', 'ch5-guardian-of-the-caverns'] },
  { size: 8, built: ['ch6-ascending-frontier', 'ch6-frozen-timeline'] },
  { size: 11, built: [] },
  { size: 12, built: [] },
];

/** The levels as they were numbered up to save version 2. Never change: old saves are read with it. */
export const FIRST_ORDER: readonly string[] = ['ch1-waking-grove', 'proto-forest-gate', 'ch1-thornwood', 'ch1-heartwood', 'ch2-drowned-causeway', 'ch2-stillwater-vault', 'ch3-prism-road', 'ch3-stillpoint', 'ch4-gear-street', 'ch4-workshop', 'ch4-wardens-works', 'ch5-answering-dark', 'ch5-memory-well', 'ch5-crystal-cathedral', 'ch5-lost-settlement', 'ch5-memory-labyrinth', 'ch5-shattered-observatory', 'ch5-heart-of-echoes', 'ch5-guardian-of-the-caverns', 'ch6-ascending-frontier', 'ch6-frozen-timeline'];

const firstOf = (chapter: number) => 1 + LEVEL_ORDER.slice(0, chapter - 1).reduce((n, c) => n + c.size, 0);
const numbers = new Map(LEVEL_ORDER.flatMap((c, i) => c.built.map((id, k) => [id, firstOf(i + 1) + k] as const)));
const ids = new Map([...numbers].map(([id, n]) => [n, id]));

/** The number the player sees. */
export function num(id: string): number {
  const n = numbers.get(id);
  if (n === undefined) throw new Error(`level ${id} is not in LEVEL_ORDER`);
  return n;
}
export const idOfLevel = (n: number): string | undefined => ids.get(n);
export const isBuiltId = (id: string): boolean => numbers.has(id);

/**
 * Stage: how far the story's dangers and skills have come. Fixed for ever, while numbers move when levels
 * are added: a first level keeps its old number as its stage, a later one takes that of the level before it.
 * Enemies, fights, skills and companions go by stage; `stageNumber` says which level that is on screen.
 */
export const stageNumber = (stage: number): number => (stage >= 1 && stage <= FIRST_ORDER.length ? num(FIRST_ORDER[stage - 1]) : stage);

/** World progression: 8 chapters on the world map. */
export interface ChapterDef {
  id: number;
  name: string;
  levels: number[];
  palette: { sky: number; fog: number; key: number; accent: number };
  goals: string[];
}

const levelsOf = (chapter: number): number[] => Array.from({ length: LEVEL_ORDER[chapter - 1].size }, (_, i) => firstOf(chapter) + i);

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1, name: 'Ancient Forest', levels: levelsOf(1),
    palette: { sky: 0x9fd4c8, fog: 0x7fb39a, key: 0xffe2a8, accent: 0x3fa34d },
    goals: ['Discover the Time Core', 'Learn Time Shift', 'Learn Echo Sight', 'Recruit Aerin'],
  },
  {
    id: 2, name: 'Sunken Ruins', levels: levelsOf(2),
    palette: { sky: 0x2a5d8a, fog: 0x1d4466, key: 0x9fd0ff, accent: 0x38c6e8 },
    goals: ['Explore submerged ruins', 'Temporal chambers', 'Recruit Kael'],
  },
  {
    id: 3, name: 'Crystal Canyons', levels: levelsOf(3),
    palette: { sky: 0x3a1f5c, fog: 0x2b1747, key: 0xd9b8ff, accent: 0xb04fe8 },
    goals: ['Energy-based puzzles', 'Chronari experiments', 'Hidden routes & secrets'],
  },
  {
    id: 4, name: 'Abandoned City', levels: levelsOf(4),
    palette: { sky: 0x8a8070, fog: 0x6b6255, key: 0xffd59a, accent: 0xe08a1e },
    goals: ['Ancient machinery', 'Activate generators', 'Recruit Nyra'],
  },
  {
    id: 5, name: 'Echo Caverns', levels: levelsOf(5),
    palette: { sky: 0x101a3a, fog: 0x0c1430, key: 0x7fb0ff, accent: 0x4f7fff },
    goals: ['Echo Sight challenges', 'Memory fragments', 'More about the Fracture'],
  },
  {
    id: 6, name: 'Temporal Peaks', levels: levelsOf(6),
    palette: { sky: 0x7fa8d8, fog: 0x9cb8dc, key: 0xffffff, accent: 0x9fe8ff },
    goals: ['Unstable time zones', 'Complex platforming', 'Combined abilities'],
  },
  {
    id: 7, name: 'Time Lab', levels: levelsOf(7),
    palette: { sky: 0x0b2236, fog: 0x0a1a2a, key: 0x8fe8ff, accent: 0x22d3ee },
    goals: ['Chronari research', 'The true history', 'The Keeper revealed'],
  },
  {
    id: 8, name: 'Final Timeline', levels: levelsOf(8),
    palette: { sky: 0x3a0f2a, fog: 0x2a0a20, key: 0xff9fb8, accent: 0xff3f6f },
    goals: ['Confront the Keeper', 'Restore the flow of time', 'Sequel mystery'],
  },
];

export const TOTAL_LEVELS = LEVEL_ORDER.reduce((n, c) => n + c.size, 0);

export function chapterForLevel(level: number): ChapterDef | undefined {
  return CHAPTERS.find((c) => c.levels.includes(level));
}
