/**
 * Reward plan: the categories, their rules and their blanks. Pure data and maths, no screen yet.
 * Everything a game must decide for itself (currency, unlock condition, value) is TO_SET. A reward
 * with a blank in it is never given and never shown, so nothing on screen can be a promise only.
 *
 * Rules every category keeps (docs/REWARDS.md): earned by playing, never bought; the odds of a drop
 * can be read; a missed day takes nothing away; no level needs a reward to be finished.
 */
export const TO_SET = null;
export type Blank<T> = T | typeof TO_SET;

export type CategoryId = 'milestone' | 'daily' | 'drop' | 'mastery' | 'discovery' | 'collection' | 'welcomeBack';
/** What can be counted. All of it is already in the save, except days of play. */
export type Fact = 'levelsCompleted' | 'chaptersCompleted' | 'stars' | 'hiddenPlaces' | 'collectibles' | 'encountersCleared' | 'daysPlayed' | 'daysAway';

export interface Currency { id: string; name: Blank<string>; icon: Blank<string>; /** What it can be spent on. */ use: Blank<string> }
export interface Prize { currency: string; amount: Blank<number> }
export interface Reward {
  id: string;
  category: Exclude<CategoryId, 'drop'>;
  /** Unlock condition: this fact has reached this number. */
  when: { fact: Fact; atLeast: Blank<number> };
  prize: Prize;
}
export interface DropTable {
  id: string;
  /** Where it can happen. */
  from: 'encounterCleared' | 'levelCompleted' | 'hiddenPlace';
  /** 0 to 1, shown to the player as it is. */
  chance: Blank<number>;
  /** After this many tries without one, the next is certain. */
  sureAfter: Blank<number>;
  prizes: (Prize & { weight: Blank<number> })[];
}
export interface RewardPlan {
  game: string;
  currencies: Currency[];
  rewards: Reward[];
  /** Gifts for the 1st, 2nd, 3rd… day of play. They wait: a missed day only means the next gift comes later. */
  daily: Prize[];
  drops: DropTable[];
}

export const CATEGORIES: Record<CategoryId, { name: string; feeling: string }> = {
  milestone: { name: 'Milestone rewards', feeling: 'I am getting somewhere' },
  daily: { name: 'Daily gift', feeling: 'Nice to be back' },
  drop: { name: 'Random drops', feeling: 'What a surprise' },
  mastery: { name: 'Mastery rewards', feeling: 'I got better at this' },
  discovery: { name: 'Discovery rewards', feeling: 'I found it myself' },
  collection: { name: 'Collection rewards', feeling: 'The set is complete' },
  welcomeBack: { name: 'Welcome-back gift', feeling: 'They kept my place' },
};

const prize = (): Prize => ({ currency: 'main', amount: TO_SET });
const reward = (id: string, category: Reward['category'], fact: Fact): Reward => ({ id, category, when: { fact, atLeast: TO_SET }, prize: prize() });

/** A fresh plan for a game: every category there, every value blank. */
export function blankPlan(game: string): RewardPlan {
  return {
    game,
    currencies: [{ id: 'main', name: TO_SET, icon: TO_SET, use: TO_SET }],
    rewards: [
      reward('levels-first', 'milestone', 'levelsCompleted'), reward('levels-many', 'milestone', 'levelsCompleted'), reward('chapter', 'milestone', 'chaptersCompleted'),
      reward('stars', 'mastery', 'stars'), reward('fights', 'mastery', 'encountersCleared'),
      reward('hidden-places', 'discovery', 'hiddenPlaces'), reward('collectibles', 'collection', 'collectibles'),
      reward('welcome-back', 'welcomeBack', 'daysAway'),
    ],
    daily: Array.from({ length: 7 }, prize),
    drops: [
      { id: 'after-a-fight', from: 'encounterCleared', chance: TO_SET, sureAfter: TO_SET, prizes: [{ ...prize(), weight: TO_SET }] },
      { id: 'hidden-place', from: 'hiddenPlace', chance: TO_SET, sureAfter: TO_SET, prizes: [{ ...prize(), weight: TO_SET }] },
    ],
  };
}

/** TIMEFOLD's own plan. Its owner fills in the blanks; until then nothing here is live. */
export const TIMEFOLD_REWARDS: RewardPlan = blankPlan('TIMEFOLD');

const payable = (plan: RewardPlan, p: Prize): p is Prize & { amount: number } => {
  const c = plan.currencies.find((k) => k.id === p.currency);
  return p.amount !== TO_SET && p.amount > 0 && Boolean(c && c.name !== TO_SET && c.icon !== TO_SET && c.use !== TO_SET);
};

/** Every blank and every mistake, in plain words: the list of what is still to be decided. */
export function openPoints(plan: RewardPlan): string[] {
  const out: string[] = [];
  const need = (v: unknown, what: string) => { if (v === TO_SET) out.push(what); };
  for (const c of plan.currencies) { need(c.name, `currency ${c.id}: name`); need(c.icon, `currency ${c.id}: icon`); need(c.use, `currency ${c.id}: use`); }
  const pay = (p: Prize, where: string) => {
    need(p.amount, `${where}: value`);
    if (!plan.currencies.some((c) => c.id === p.currency)) out.push(`${where}: unknown currency ${p.currency}`);
  };
  for (const r of plan.rewards) { need(r.when.atLeast, `${r.id}: unlock condition (${r.when.fact})`); pay(r.prize, r.id); }
  plan.daily.forEach((p, i) => pay(p, `daily gift ${i + 1}`));
  for (const d of plan.drops) {
    need(d.chance, `drop ${d.id}: chance`);
    if (d.chance !== TO_SET && !(d.chance > 0 && d.chance <= 1)) out.push(`drop ${d.id}: the chance must be above 0 and at most 1`);
    need(d.sureAfter, `drop ${d.id}: certain after`);
    d.prizes.forEach((p, i) => { pay(p, `drop ${d.id} prize ${i + 1}`); need(p.weight, `drop ${d.id} prize ${i + 1}: weight`); });
  }
  return out;
}

/** Rewards that are complete, reached, and not yet taken. */
export function dueRewards(plan: RewardPlan, facts: Partial<Record<Fact, number>>, claimed: readonly string[]): Reward[] {
  return plan.rewards.filter((r) => !claimed.includes(r.id) && payable(plan, r.prize) && r.when.atLeast !== TO_SET && (facts[r.when.fact] ?? 0) >= r.when.atLeast);
}

export interface DailyState { /** Gifts taken so far. */ taken: number; /** Local day of the last one, YYYY-MM-DD. */ last: string | null }
/** Today's gift, or null. One a day, in order, round and round; a clock turned back gives nothing twice. */
export function dailyGift(plan: RewardPlan, s: DailyState, today: string): { prize: Prize; next: DailyState } | null {
  if (!plan.daily.length || (s.last !== null && today <= s.last)) return null;
  const p = plan.daily[s.taken % plan.daily.length];
  return payable(plan, p) ? { prize: p, next: { taken: s.taken + 1, last: today } } : null;
}

/** One try at a drop. `misses`: tries since the last one. `random`: 0 to 1. */
export function rollDrop(plan: RewardPlan, t: DropTable, misses: number, random: () => number): { prize: Prize | null; misses: number } {
  const live = t.prizes.filter((p) => payable(plan, p) && p.weight !== TO_SET && p.weight > 0);
  if (t.chance === TO_SET || t.sureAfter === TO_SET || !live.length) return { prize: null, misses };
  if (misses < t.sureAfter && random() >= t.chance) return { prize: null, misses: misses + 1 };
  let k = random() * live.reduce((n, p) => n + p.weight!, 0);
  const won = live.find((p) => (k -= p.weight!) < 0) ?? live[live.length - 1];
  return { prize: { currency: won.currency, amount: won.amount }, misses: 0 };
}
