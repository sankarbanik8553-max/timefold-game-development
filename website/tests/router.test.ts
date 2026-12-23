import { describe, expect, it } from 'vitest';
import { parseHash, toHash, NAV_PAGES } from '../src/utils/router';

describe('router', () => {
  it('parses map routes', () => {
    expect(parseHash('')).toEqual({ page: 'lobby' });
    expect(toHash({ page: 'lobby' })).toBe('#/');
    expect(parseHash('#/map')).toEqual({ page: 'map' });
    expect(parseHash('#/map/region/time-lab')).toEqual({ page: 'map', region: 'time-lab' });
    expect(parseHash('#/map/level/12')).toEqual({ page: 'map', level: 12 });
    expect(parseHash('#/map/level/abc')).toEqual({ page: 'map' });
  });
  it('parses every nav page and falls back to the lobby on unknown pages', () => {
    for (const p of NAV_PAGES) expect(parseHash(`#/${p}`).page).toBe(p);
    expect(parseHash('#/nope')).toEqual({ page: 'lobby' });
  });
  it('round-trips', () => {
    for (const h of ['#/map', '#/map/region/echo-caverns', '#/map/level/7', '#/settings', '#/chapters', '#/profile']) expect(toHash(parseHash(h))).toBe(h);
  });
});
