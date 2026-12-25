import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import {
  BUILT_GAME_LEVELS, FIRST_RUBY, NO_SAVE, canPlayLevel, continueTarget, isLevelUnlocked, playTarget, sanitizeView, type GameSaveView,
} from '../src/services/game/gameSave';
import { characterById } from '../src/characters/CharacterRegistry';
import { isOwned, stateFromSave, walletActive } from '../src/characters/CharacterUnlockSystem';
import { LEVELS, MARKER_POSITIONS } from '../src/data/levels';

const LAST = BUILT_GAME_LEVELS.length;
const view = (p: Partial<GameSaveView>): GameSaveView => ({ ...NO_SAVE, exists: true, ...p });

describe('sanitizeView', () => {
  it('returns the empty view for missing or junk data', () => {
    expect(sanitizeView(undefined).exists).toBe(false);
    expect(sanitizeView('x').exists).toBe(false);
  });
  it('cleans levels, characters and checkpoint', () => {
    const v = sanitizeView({
      version: 2, completedLevels: [3, 1, 1, 99, 0, 2.5, 'x', 2], unlockedCharacters: ['nyra', 'ghost', 'kael'],
      checkpoint: { level: 'ch1-thornwood', id: 'cp2' }, settings: { musicVolume: 9, characterStyle: 'classic' },
    });
    expect(v.completedLevels).toEqual([1, 2, 3]);
    expect(v.unlockedCharacters).toEqual(['aaron', 'nyra', 'kael']);
    expect(v.checkpoint).toEqual({ level: 'ch1-thornwood', id: 'cp2' });
    expect(v.settings.musicVolume).toBe(1);
    expect(v.settings.characterStyle).toBe('classic');
  });
  it('reads shards, discoveries and badges for the profile, ignoring junk', () => {
    const v = sanitizeView({ version: 2, timeShards: 7, collectibles: { a: true, b: false, c: true, d: 'yes' }, achievements: ['aerin', 'aerin', 4] });
    expect([v.timeShards, v.discoveries, v.achievements]).toEqual([7, 2, ['aerin']]);
    const junk = sanitizeView({ version: 2, timeShards: -3, collectibles: 'x', achievements: {} });
    expect([junk.timeShards, junk.discoveries, junk.achievements]).toEqual([0, 0, []]);
  });
  it('migrates a version 1 save to the sculpted style, as the game does', () => {
    expect(sanitizeView({ version: 1, settings: { characterStyle: 'classic' } }).settings.characterStyle).toBe('sculpted');
  });
  it('reads finished levels by id, and the numbers of an old save as the levels they were', () => {
    expect(sanitizeView({ version: 3, completed: ['ch2-drowned-causeway', 'later'], completedLevels: [1] }).completedLevels).toEqual([6]);
    expect(sanitizeView({ version: 2, completedLevels: [4, 5, 12] }).completedLevels).toEqual([4, 6, 14]);
  });
  it('drops a malformed checkpoint', () => {
    expect(sanitizeView({ version: 2, checkpoint: { level: 4 } }).checkpoint).toBeNull();
  });
});

describe('Play Game target', () => {
  it('starts Level 1 for a new player', () => {
    expect(playTarget(NO_SAVE)).toEqual({ level: 1, mode: 'play', kind: 'start' });
  });
  it('resumes the saved checkpoint', () => {
    expect(playTarget(view({ completedLevels: [1, 2], checkpoint: { level: 'ch1-thornwood', id: 'a' } })))
      .toEqual({ level: 3, mode: 'resume', kind: 'continue' });
  });
  it('ignores a checkpoint in a level the game does not know', () => {
    expect(continueTarget(view({ checkpoint: { level: 'unknown', id: 'a' } }))).toBeNull();
  });
  it('goes to the next unlocked, unfinished level without a checkpoint', () => {
    expect(playTarget(view({ completedLevels: [1, 2, 3] }))).toEqual({ level: 4, mode: 'play', kind: 'continue' });
  });
  it('never targets an unbuilt level: all built levels done replays the last one', () => {
    const t = playTarget(view({ completedLevels: BUILT_GAME_LEVELS.map((l) => l.number) }));
    expect(t).toEqual({ level: LAST, mode: 'play', kind: 'replay' });
  });
});

describe('canPlayLevel', () => {
  it('needs the previous level finished', () => {
    expect(isLevelUnlocked(1, [])).toBe(true);
    expect(canPlayLevel(1, NO_SAVE)).toBe(true);
    expect(canPlayLevel(2, NO_SAVE)).toBe(false);
    expect(canPlayLevel(2, view({ completedLevels: [1] }))).toBe(true);
  });
  it('refuses levels that are not built', () => {
    expect(canPlayLevel(LAST + 1, view({ completedLevels: BUILT_GAME_LEVELS.map((l) => l.number) }))).toBe(false);
  });
});

describe('built levels', () => {
  it('match the levels the website lists as developed', () => {
    expect(BUILT_GAME_LEVELS.map((l) => l.number)).toEqual(LEVELS.filter((l) => l.developed).map((l) => l.number));
  });
  const gameData = '../game/src/levels/data';
  it.skipIf(!existsSync(gameData))('use the same ids as the game project', () => {
    const ids = readdirSync(gameData).filter((n) => n.endsWith('.ts')).map((f) => /^\s*id:\s*'([^']+)'/m.exec(readFileSync(`${gameData}/${f}`, 'utf8'))?.[1]);
    for (const l of BUILT_GAME_LEVELS) expect(ids, `level ${l.number}`).toContain(l.id);
    // the same order and sizes, and the same first order for old saves
    const list = (f: string, name: string) => new RegExp(`${name}[^=]*= (\\[[\\s\\S]*?\\n?\\]);`).exec(readFileSync(f, 'utf8'))![1].replace(/\s+/g, ' ');
    for (const name of ['LEVEL_ORDER', 'FIRST_ORDER']) expect(list('src/data/levelOrder.ts', name)).toBe(list('../game/src/config/levels.ts', name));
  });
});

describe('party from the save', () => {
  it('owns the characters the game unlocked', () => {
    const s = stateFromSave(view({ completedLevels: [1, 2, 3, 4, 5, 6], unlockedCharacters: ['aaron', 'kael'] }));
    expect(s.levelsCompleted).toBe(6);
    expect(s.rubies).toBe(0);
    expect(s.unlocked).toEqual(['aaron', 'kael']);
  });
});

describe('the Ruby wallet in the save', () => {
  const raw = { version: 2, completedLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rubies: 4, recruited: ['lyra', 'lyra', 'darius', 7], collectibles: { [FIRST_RUBY]: true } };
  it('opens when the first Ruby is found, before its level is finished', () => {
    const s = stateFromSave(sanitizeView(raw));
    expect(walletActive(s)).toBe(true);
    expect(s.rubies).toBe(4);
    expect(walletActive(stateFromSave(sanitizeView({ ...raw, collectibles: {} })))).toBe(false);
  });
  it('never gives away characters that are not for sale', () => {
    const s = stateFromSave(sanitizeView(raw));
    expect(s.purchased).toEqual(['lyra']);
    expect(isOwned(characterById('darius')!, s)).toBe(false);
  });
  it('rubbish never becomes Rubies', () => {
    for (const rubies of [-2, 1.5, 'x', null, Infinity]) expect(sanitizeView({ ...raw, rubies }).rubies).toBe(0);
  });
  it('the first Ruby is the one on the road in the game', () => {
    const f = '../game/src/levels/data/answeringDark.ts';
    if (existsSync(f)) expect(readFileSync(f, 'utf8')).toContain(`id: '${FIRST_RUBY.split(':')[1]}', kind: 'ruby'`);
  });
});

describe('the journey map in the game', () => {
  it('stands on the same spots as the map here', () => {
    const f = '../game/src/progression/journeyView.ts'; // made by scripts/map/travel.mjs: run it again when this fails
    if (!existsSync(f)) return;
    const list = /MAP_SPOTS[^=]*= \[([\s\S]*?)\];/.exec(readFileSync(f, 'utf8'))![1];
    const spots = [...list.matchAll(/x: (\d+), y: (\d+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
    expect(spots).toEqual(MARKER_POSITIONS);
  });
});
