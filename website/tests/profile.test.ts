import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BADGES as GAME_BADGES } from '../../game/src/progression/achievements';
import { BADGES } from '../src/data/badges';
import { LOBBY_TIPS } from '../src/data/tips';
import { NO_SAVE } from '../src/services/game/gameSave';
import { DEFAULT_PROFILE, NAME_MAX, cleanName, journey, parseProfile } from '../src/services/profile/profile';

describe('profile', () => {
  it('tidies names', () => {
    expect(cleanName('  Rin \n  Vale ')).toBe('Rin Vale');
    expect([...cleanName('x'.repeat(50))].length).toBe(NAME_MAX);
    expect([...cleanName('😀'.repeat(50))].length).toBe(NAME_MAX);
    expect(cleanName('\u200b  ')).toBe(DEFAULT_PROFILE.name);
    expect(cleanName(7)).toBe(DEFAULT_PROFILE.name);
  });
  it('survives a missing or broken saved profile', () => {
    for (const raw of [null, '', '{', 'null', '[]']) expect(parseProfile(raw)).toEqual(DEFAULT_PROFILE);
    expect(parseProfile('{"name":"Ada","avatar":"nyra"}')).toEqual({ name: 'Ada', avatar: 'nyra' });
  });
  it('counts the journey from the real save', () => {
    expect(journey(NO_SAVE)).toMatchObject({ level: 1, done: 0 });
    expect(journey({ ...NO_SAVE, exists: true, completedLevels: [1, 2] })).toMatchObject({ level: 3, done: 2 });
  });
});

describe('badges', () => {
  it('are the same as the game\'s', () => {
    expect(BADGES.map(({ id, name, text }) => ({ id, name, text }))).toEqual(GAME_BADGES.map(({ id, name, text }) => ({ id, name, text })));
  });
  it('each has its picture', () => {
    for (const b of BADGES) expect(existsSync(`public/ui/menu/badge-${b.id}.webp`), b.id).toBe(true);
  });
});

it('tips are short enough for one phone line or two', () => {
  for (const t of LOBBY_TIPS) expect(t.length).toBeLessThanOrEqual(110);
});
