/**
 * The order of the levels, the same list as in the game (game/src/config/levels.ts; a test compares the two).
 * A level's number is its place here. Plan and numbers: game/docs/MORE_LEVELS.md.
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

/** Where chapter `n` begins and ends. */
export const rangeOf = (chapter: number) => ({ firstLevel: firstOf(chapter), lastLevel: firstOf(chapter + 1) - 1 });
export const TOTAL_LEVELS = firstOf(LEVEL_ORDER.length + 1) - 1;
/** The number on screen of a level as it was first numbered (the game's `stageNumber`). */
export const stageNumber = (stage: number): number => num(FIRST_ORDER[stage - 1]);
