import type { CharacterRecord, Tier } from './CharacterData';
import { RUBY_INTRO_LEVEL } from './CharacterData';
import { characterById } from './CharacterRegistry';

/**
 * Recruitment rules (pure functions, unit-tested). Saving this state and the Ruby wallet UI arrive
 * in Milestone 6; until then the site shows a new player's state.
 */
export interface PlayerCharacterState {
  /** Highest level the player has completed (0 = none). */
  levelsCompleted: number;
  rubies: number;
  /** Characters recruited with Rubies (story characters are derived from levelsCompleted). */
  purchased: string[];
  /** Characters the game's save lists as recruited (recruits can join part-way through a level). */
  unlocked?: string[];
}

export const NEW_PLAYER: PlayerCharacterState = { levelsCompleted: 0, rubies: 0, purchased: [] };

/**
 * The Ruby wallet opens with the Ruby story event in Level 12 (Echo Caverns). Until the game reports
 * that event, completing Level 12 stands in for it.
 */
export const walletActive = (s: PlayerCharacterState) => s.levelsCompleted >= RUBY_INTRO_LEVEL;

export function isOwned(c: CharacterRecord, s: PlayerCharacterState): boolean {
  if (s.unlocked?.includes(c.id)) return true;
  switch (c.recruitment.kind) {
    case 'start': return true;
    case 'story': return s.levelsCompleted >= c.recruitment.level;
    case 'ruby': return s.purchased.includes(c.id);
  }
}

export type RecruitBlock = 'unknown' | 'owned' | 'notForSale' | 'walletInactive' | 'insufficient';

export function canRecruit(id: string, s: PlayerCharacterState): { ok: true; cost: number } | { ok: false; reason: RecruitBlock } {
  const c = characterById(id);
  if (!c) return { ok: false, reason: 'unknown' };
  if (isOwned(c, s)) return { ok: false, reason: 'owned' };
  if (c.recruitment.kind !== 'ruby') return { ok: false, reason: 'notForSale' };
  if (!walletActive(s)) return { ok: false, reason: 'walletInactive' };
  if (!Number.isInteger(s.rubies) || s.rubies < c.recruitment.cost) return { ok: false, reason: 'insufficient' };
  return { ok: true, cost: c.recruitment.cost };
}

/** Returns a new state; never mutates, never goes negative, never buys twice. */
export function recruitWithRubies(id: string, s: PlayerCharacterState): { ok: true; state: PlayerCharacterState } | { ok: false; reason: RecruitBlock } {
  const r = canRecruit(id, s);
  if (!r.ok) return r;
  return { ok: true, state: { ...s, rubies: s.rubies - r.cost, purchased: [...s.purchased, id] } };
}

export const BLOCK_TEXT: Record<RecruitBlock, string> = {
  unknown: 'This character is not in the roster.',
  owned: 'Already in your party.',
  notForSale: 'Joins through the story, not with Rubies.',
  walletInactive: `Rubies are found from Level ${RUBY_INTRO_LEVEL} (Echo Caverns). Recruitment opens there.`,
  insufficient: 'Not enough Rubies yet.',
};

export type RosterFilter = 'all' | 'owned' | 'locked' | Tier;

export function matchesFilter(c: CharacterRecord, f: RosterFilter, s: PlayerCharacterState): boolean {
  if (f === 'all') return true;
  if (f === 'owned') return isOwned(c, s);
  if (f === 'locked') return !isOwned(c, s);
  return c.tier === f;
}

/** Short status shown on a roster card. */
export function cardStatus(c: CharacterRecord, s: PlayerCharacterState): string {
  if (isOwned(c, s)) return 'Owned';
  const r = c.recruitment;
  if (r.kind === 'story') return c.tier === 'basic' ? `Free · Lv ${r.level}` : `Joins Lv ${r.level}`;
  if (r.kind === 'ruby') return `${r.cost}`;
  return '';
}

/**
 * The player's state as the game's save records it. The game has no Rubies yet (they arrive with
 * Level 12), so the wallet stays at 0 and nothing has been bought.
 */
export function stateFromSave(save: { completedLevels: readonly number[]; unlockedCharacters: readonly string[] }): PlayerCharacterState {
  return { levelsCompleted: Math.max(0, ...save.completedLevels), rubies: 0, purchased: [], unlocked: [...save.unlockedCharacters] };
}

