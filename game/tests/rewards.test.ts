import { describe, expect, it } from 'vitest';
import { blankPlan, CATEGORIES, dailyGift, dueRewards, openPoints, rollDrop, TIMEFOLD_REWARDS, type RewardPlan } from '../src/progression/rewards';

/** A filled-in plan, with numbers that belong to this test only. */
const filled = (): RewardPlan => {
  const p = blankPlan('test');
  p.currencies[0] = { id: 'main', name: 'Coin', icon: 'coin.png', use: 'colours' };
  p.rewards.forEach((r, i) => { r.when.atLeast = i + 1; r.prize.amount = 10; });
  p.daily.forEach((d, i) => { d.amount = i + 1; });
  p.drops.forEach((d) => { d.chance = 0.25; d.sureAfter = 6; d.prizes[0].amount = 5; d.prizes[0].weight = 1; });
  return p;
};

describe('Reward plan', () => {
  it('a blank plan has every category, lists what is missing, and gives nothing', () => {
    const p = blankPlan('any game');
    expect(new Set([...p.rewards.map((r) => r.category), 'daily', 'drop'])).toEqual(new Set(Object.keys(CATEGORIES)));
    expect(openPoints(p).length).toBeGreaterThan(20);
    expect(dueRewards(p, { levelsCompleted: 99, stars: 99, daysAway: 99 }, [])).toEqual([]);
    expect(dailyGift(p, { taken: 0, last: null }, '2026-12-25')).toBeNull();
    expect(rollDrop(p, p.drops[0], 99, () => 0).prize).toBeNull();
    expect(openPoints(filled())).toEqual([]);
  });
  it('a reward without a named currency is not given', () => {
    const p = filled();
    p.currencies[0].name = null;
    expect(dueRewards(p, { levelsCompleted: 99 }, [])).toEqual([]);
  });
  it('milestones come when reached, once', () => {
    const p = filled();
    expect(dueRewards(p, { levelsCompleted: 1 }, []).map((r) => r.id)).toEqual(['levels-first']);
    expect(dueRewards(p, { levelsCompleted: 2 }, ['levels-first']).map((r) => r.id)).toEqual(['levels-many']);
  });
  it('one gift a day; missed days lose nothing; a clock turned back gives nothing', () => {
    const p = filled();
    const a = dailyGift(p, { taken: 0, last: null }, '2026-12-25')!;
    expect(a.prize.amount).toBe(1);
    expect(dailyGift(p, a.next, '2026-12-25')).toBeNull();
    expect(dailyGift(p, a.next, '2026-12-24')).toBeNull();
    expect(dailyGift(p, a.next, '2027-02-01')!.prize.amount).toBe(2);
    expect(dailyGift(p, { taken: 7, last: '2026-12-25' }, '2026-12-26')!.prize.amount).toBe(1);
  });
  it('drops keep to their chance, and are certain after the promised number of tries', () => {
    const p = filled(), d = p.drops[0];
    let m = 0;
    for (let i = 0; i < 6; i++) { const r = rollDrop(p, d, m, () => 0.99); expect(r.prize).toBeNull(); m = r.misses; }
    expect(rollDrop(p, d, m, () => 0.99)).toEqual({ prize: { currency: 'main', amount: 5 }, misses: 0 });
    expect(rollDrop(p, d, 0, () => 0.1).prize).not.toBeNull();
  });
  it('TIMEFOLD: nothing is live before its owner has filled in the blanks', () => {
    expect(openPoints(TIMEFOLD_REWARDS)).toContain('currency main: name');
  });
});
