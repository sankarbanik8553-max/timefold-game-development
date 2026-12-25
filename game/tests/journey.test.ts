import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { ISLANDS, LEVEL_SPOTS, MAP, frameMap, legPath, phaseAt, planJourney, travelled } from '../src/progression/journey';

describe('The journey after a level', () => {
  it('every built level has its place on the map', () => {
    expect(LEVEL_SPOTS).toHaveLength(CAMPAIGN_LEVELS.length);
    for (const s of LEVEL_SPOTS) {
      expect(s.x > 0 && s.x < MAP.w && s.y > 0 && s.y < MAP.h).toBe(true);
    }
  });
  it('a level stands on the island of its chapter', () => {
    for (const l of CAMPAIGN_LEVELS) {
      const i = ISLANDS[l.chapter];
      if (!i) continue; // Chapter 1 is never in mist
      const s = LEVEL_SPOTS[l.number - 1];
      expect(Math.abs(s.x - i.x), l.name).toBeLessThanOrEqual(i.rx);
      expect(Math.abs(s.y - i.y), l.name).toBeLessThanOrEqual(i.ry);
    }
  });
  it('inside a chapter it is short; a new chapter unfolds', () => {
    const short = planJourney(1, 2), long = planJourney(5, 6);
    expect(short.opens).toBeNull();
    expect(long.opens).toBe(2);
    expect(planJourney(13, 14).opens).toBe(5);
    expect(short.at.done).toBeLessThan(5);
    expect(long.at.done).toBeLessThan(8);
    const phases = (p: typeof short) => [...new Set(Array.from({ length: 100 }, (_, i) => phaseAt(p, i / 10)))];
    expect(phases(short)).toEqual(['stamp', 'travel', 'arrive', 'done']);
    expect(phases(long)).toEqual(['stamp', 'travel', 'unfold', 'arrive', 'done']);
  });
  it('after the last built level nobody walks: the road is still being built', () => {
    const p = planJourney(13, null);
    expect(p.opens).toBeNull();
    for (let t = 0; t < 5; t += 0.1) { expect(travelled(p, t)).toBe(0); expect(phaseAt(p, t)).not.toBe('travel'); }
  });
  it('the walk starts at one level, ends at the next and never goes back', () => {
    for (let to = 2; to <= LEVEL_SPOTS.length; to++) {
      const p = planJourney(to - 1, to);
      let last = 0;
      for (let t = 0; t < p.at.done; t += 0.05) { const k = travelled(p, t); expect(k).toBeGreaterThanOrEqual(last); last = k; }
      expect(last).toBe(1);
      const a = LEVEL_SPOTS[to - 2], b = LEVEL_SPOTS[to - 1];
      expect(legPath(to).startsWith(`M ${a.x} ${a.y} `)).toBe(true);
      expect(legPath(to).endsWith(` ${b.x} ${b.y}`)).toBe(true);
    }
  });
  it('the map always fills the screen, on a phone and on a desktop', () => {
    for (const view of [{ w: 800, h: 360 }, { w: 1440, h: 900 }, { w: 390, h: 844 }]) {
      for (const s of LEVEL_SPOTS) for (const zoom of [1.4, 2.2]) {
        const f = frameMap(s, zoom, view);
        expect(f.x).toBeLessThanOrEqual(0);
        expect(f.y).toBeLessThanOrEqual(0);
        expect(f.x + MAP.w * f.s).toBeGreaterThanOrEqual(view.w - 0.01);
        expect(f.y + MAP.h * f.s).toBeGreaterThanOrEqual(view.h - 0.01);
      }
    }
  });
});
