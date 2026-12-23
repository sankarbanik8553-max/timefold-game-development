import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as game from '../../game/src/progression/missions';
import { clock, MISSIONS, rank, RANKS, starCount } from '../src/data/missions';
import { BUILT_GAME_LEVELS, sanitizeSettings, sanitizeView } from '../src/services/game/gameSave';

describe('missions', () => {
  it('are the same as the game\'s', () => {
    expect(MISSIONS).toEqual(game.MISSIONS);
    expect(RANKS).toEqual(game.RANKS);
    for (let n = 0; n <= 24; n++) expect(rank(n).name).toBe(game.rankFor(n));
  });
  it('every rank can be reached with the levels that exist', () => {
    expect(RANKS[RANKS.length - 1].stars).toBeLessThanOrEqual(BUILT_GAME_LEVELS.length * MISSIONS.length);
  });
  it('reads records from the save and drops anything malformed', () => {
    const v = sanitizeView({ version: 2, records: {
      'ch1-waking-grove': { best: 61.25, route: 2, stars: ['racer', 'explorer', 'explorer', 'gold'] },
      'proto-forest-gate': { best: -3, stars: 'all' }, 'ch1-thornwood': null, 'ch1-heartwood': { best: 40, stars: ['unbroken'] }, 'not-a-level': { best: 1, stars: ['racer'] },
    } });
    expect(v.records).toEqual({ 'ch1-waking-grove': { best: 61.25, stars: ['explorer', 'racer'] }, 'proto-forest-gate': { best: null, stars: [] },
      'ch1-heartwood': { best: null, stars: ['unbroken'] } });
    expect(starCount(v.records)).toBe(3);
    expect(sanitizeView({ version: 2 }).records).toEqual({});
  });
  it('keeps the Past Self setting', () => {
    expect(sanitizeSettings({ pastSelf: false }).pastSelf).toBe(false);
    expect(sanitizeSettings({}).pastSelf).toBe(true);
  });
  it('shows times like a stopwatch', () => {
    expect(clock(83.44)).toBe('1:23.4');
    expect(clock(59.99)).toBe('0:59.9');
    expect(clock(60)).toBe('1:00.0');
  });
  it('each has its picture', () => {
    for (const n of ['missions', 'star', 'rank', 'rank-top', ...MISSIONS.map((m) => `star-${m.id}`)]) expect(existsSync(`public/ui/menu/${n}.webp`), n).toBe(true);
  });
});
