import { describe, expect, it } from 'vitest';
import { BLADE_LIGHTS, PAY, lightFor, nextLight, payLevel } from '../src/progression/levelRewards';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { CHAPTERS, TOTAL_LEVELS } from '../src/config/levels';
import { defaultSave, sanitizeSave } from '../src/save/SaveData';

const finish = (s: ReturnType<typeof defaultSave>, n: number, stars = 0) => {
  const first = !s.completedLevels.includes(n);
  if (first) s.completedLevels.push(n);
  return payLevel(s, n, first, stars);
};

describe('What a finished level gives', () => {
  it('the first time, each new star, and a little for playing again', () => {
    const s = defaultSave();
    expect(finish(s, 1, 2)).toMatchObject({ total: PAY.first + 2 * PAY.star, before: 0, after: 11, won: null });
    expect(finish(s, 1)).toMatchObject({ total: PAY.again, after: 12 });
    expect(s.timeShards).toBe(12);
  });
  it('a finished chapter pays once, also after a reload', () => {
    let s = defaultSave();
    const totals = CHAPTERS[0].levels.map((n) => finish(s, n).total);
    expect(totals).toEqual([5, 5, 5, 5, PAY.first + PAY.chapter]);
    s = sanitizeSave(JSON.parse(JSON.stringify(s)));
    s.completedLevels = s.completedLevels.filter((n) => n !== 5); // as if a level had been added later
    expect(finish(s, 5).total).toBe(PAY.first);
  });
  it('the lines always add up to the sum', () => {
    const s = defaultSave();
    for (const l of CAMPAIGN_LEVELS) {
      const r = finish(s, l.number, l.number % 4);
      expect(r.lines.reduce((n, x) => n + x.shards, 0)).toBe(r.total);
      expect(r.after).toBe(s.timeShards);
    }
  });
});

describe('Weapon lights', () => {
  it('come in rising steps, each told once when it is won', () => {
    expect(BLADE_LIGHTS.map((l) => l.shards)).toEqual([...BLADE_LIGHTS.map((l) => l.shards)].sort((a, b) => a - b));
    const s = defaultSave();
    const won = CAMPAIGN_LEVELS.map((l) => finish(s, l.number, 2).won?.name).filter(Boolean);
    expect(won).toEqual(BLADE_LIGHTS.map((l) => l.name)); // all within reach of the levels built today
    expect(nextLight(s.timeShards)).toBeNull();
    expect(lightFor(0)).toBeNull();
    expect(lightFor(15)).toBe(BLADE_LIGHTS[0]);
  });
  it('the first one is near: two levels are enough', () => {
    const s = defaultSave();
    finish(s, 1, 1);
    expect(finish(s, 2, 1).won).toBe(BLADE_LIGHTS[0]);
    expect(TOTAL_LEVELS).toBeGreaterThan(2);
  });
});
