import { describe, expect, it } from 'vitest';
import { defaultSave, sanitizeSave } from '../src/save/SaveData';
import {
  STORY_FLAGS, campaignProgress, collectibleKey, continueTarget, hasEchoSight, hasTimeCore,
  isLevelUnlocked, levelProgress, nextBuiltLevel, secretKey, endingFor } from '../src/progression/Progression';
import { BADGES, newlyEarned } from '../src/progression/achievements';
import { CAMPAIGN_LEVELS, campaignLevel } from '../src/levels/campaign';
import { WAKING_GROVE } from '../src/levels/data/wakingGrove';
import { FOREST_GATE } from '../src/levels/data/forestGatePrototype';
import { THORNWOOD } from '../src/levels/data/thornwood';
import { HEARTWOOD } from '../src/levels/data/heartwood';
import { DROWNED_CAUSEWAY } from '../src/levels/data/drownedCauseway';
import { STILLWATER_VAULT } from '../src/levels/data/stillwaterVault';
import { STILLPOINT } from '../src/levels/data/stillpointLaboratory';
import { WARDENS_WORKS } from '../src/levels/data/wardensWorks';
import { MEMORY_WELL } from '../src/levels/data/memoryWell';
import { WAYSTONE_TRIALS } from '../src/levels/data/waystoneTrials';
import { CHAPTERS, FIRST_ORDER, LEVEL_ORDER, TOTAL_LEVELS, stageNumber } from '../src/config/levels';

const BUILT = LEVEL_ORDER.reduce((n, c) => n + c.built.length, 0);

describe('Campaign registry', () => {
  it('holds the levels of LEVEL_ORDER, in that order, each in its chapter', () => {
    expect(CAMPAIGN_LEVELS.map((d) => d.number)).toEqual(Array.from({ length: BUILT }, (_, i) => i + 1));
    expect(CAMPAIGN_LEVELS.map((d) => d.id)).toEqual(LEVEL_ORDER.flatMap((c) => c.built));
    for (const d of CAMPAIGN_LEVELS) {
      expect(d.preview).toBeFalsy();
      expect(CHAPTERS.find((c) => c.id === d.chapter)!.levels).toContain(d.number);
    }
    expect(new Set(CAMPAIGN_LEVELS.map((d) => d.id)).size).toBe(CAMPAIGN_LEVELS.length);
    expect(campaignLevel(3)).toBe(THORNWOOD);
    expect(campaignLevel(7)).toBe(STILLWATER_VAULT);
    expect(campaignLevel(10)).toBe(STILLPOINT);
    expect(campaignLevel(13)).toBe(WARDENS_WORKS);
    expect(campaignLevel(15)).toBe(MEMORY_WELL);
    expect(campaignLevel(CAMPAIGN_LEVELS.length + 1)).toBeUndefined();
  });

  it('each chapter has its own environment', () => {
    const env = { 1: 'ancientForest', 2: 'sunkenRuins', 3: 'crystalCanyons', 4: 'abandonedCity', 5: 'echoCaverns', 6: 'temporalPeaks' } as Record<number, string>;
    for (const d of CAMPAIGN_LEVELS) expect(d.environment).toBe(env[d.chapter]);
  });

  it('does not change the chapter structure (8 chapters, their levels in one unbroken row)', () => {
    expect(CHAPTERS.length).toBe(8);
    expect(CHAPTERS.flatMap((c) => c.levels)).toEqual(Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1));
    expect(CHAPTERS[0].levels).toEqual([1, 2, 3, 4, 5]);
  });

  it('an old level keeps its old number as its stage; a new one takes that of the level before it', () => {
    CAMPAIGN_LEVELS.forEach((d, i) => {
      const old = FIRST_ORDER.indexOf(d.id) + 1;
      expect(d.stage, d.id).toBe(old || CAMPAIGN_LEVELS[i - 1].stage);
    });
    expect([12, 21].map(stageNumber)).toEqual([14, 23]);
  });

  it('the closing words of a chapter come after its last level, and only there', () => {
    const at = (n: number) => endingFor(campaignLevel(n)!, CAMPAIGN_LEVELS);
    expect(at(4)).toBeUndefined();
    expect(at(5)).toBe(HEARTWOOD.chapterEnding);
    expect(at(7)).toBeUndefined();
    expect(at(8)).toBe(STILLWATER_VAULT.chapterEnding);
    expect(at(10)).toBe(STILLPOINT.chapterEnding);
    expect(at(15)).toBe(MEMORY_WELL.chapterEnding);
    expect(at(21)).toBe(campaignLevel(21)!.chapterEnding);
  });

  it('only Level 1 has the Time Core altar; six levels tell the end of a story', () => {
    const altars = CAMPAIGN_LEVELS.filter((d) => (d.interactables ?? []).some((i) => i.kind === 'timeCore'));
    expect(altars).toEqual([WAKING_GROVE]);
    expect(CAMPAIGN_LEVELS.filter((d) => d.chapterEnding)).toEqual([HEARTWOOD, STILLWATER_VAULT, STILLPOINT, WARDENS_WORKS, MEMORY_WELL, campaignLevel(21)]);
  });

  it('every campaign level has hidden content of each kind somewhere in the chapter', () => {
    const kinds = new Set(CAMPAIGN_LEVELS.flatMap((d) => (d.collectibles ?? []).map((c) => c.kind)));
    expect([...kinds].sort()).toEqual(['log', 'memory', 'relic', 'ruby', 'shard']);
    for (const d of CAMPAIGN_LEVELS) expect(d.triggers.some((t) => t.kind === 'secret')).toBe(true);
  });
});

describe('Progression rules', () => {
  it('Level 1 is always unlocked; Level n needs Level n-1', () => {
    expect(isLevelUnlocked(1, [])).toBe(true);
    expect(isLevelUnlocked(2, [])).toBe(false);
    expect(isLevelUnlocked(2, [1])).toBe(true);
    expect(isLevelUnlocked(4, [1, 2])).toBe(false);
    expect(isLevelUnlocked(4, [1, 2, 3])).toBe(true);
    expect(isLevelUnlocked(6, [1, 2, 3, 4, 6])).toBe(true); // finished before Level 5 was added
  });

  it('keys collectibles and hidden rooms per level', () => {
    expect(collectibleKey('ch1-thornwood', 'log-thorns')).toBe('ch1-thornwood:log-thorns');
    expect(secretKey('ch1-thornwood', 'secret-nest')).toBe('ch1-thornwood:secret:secret-nest');
  });

  it('counts finds per kind and hidden rooms from the save only', () => {
    const s = defaultSave();
    s.collectibles[collectibleKey(THORNWOOD.id, 'log-thorns')] = true;
    s.collectibles[secretKey(THORNWOOD.id, 'secret-nest')] = true;
    s.collectibles[collectibleKey(HEARTWOOD.id, 'log-thorns')] = true; // another level's key is ignored
    const p = levelProgress(THORNWOOD, s);
    expect(p.found.log).toEqual([1, 1]);
    expect(p.found.relic[0]).toBe(0);
    expect(p.secrets).toEqual([1, 1]);
    expect(p.unlocked).toBe(false);
  });

  it('lists all levels; unbuilt ones are marked, never playable', () => {
    const ch = campaignProgress(CAMPAIGN_LEVELS, defaultSave());
    expect(ch.length).toBe(8);
    expect(ch[0].built && ch[1].built && ch[2].built && ch[3].built).toBe(true);
    expect(ch[4].levels.filter((l) => l.built).map((l) => l.number)).toEqual([14, 15, 16, 17, 18, 19, 20, 21]);
    expect(ch[5].levels.filter((l) => l.built).map((l) => l.number)).toEqual([22, 23]);
    expect(ch.slice(6).every((c) => !c.built && c.levels.every((l) => !l.built))).toBe(true);
    expect(ch.flatMap((c) => c.levels).length).toBe(TOTAL_LEVELS);
  });

  it('Continue resumes a checkpoint, else the next unlocked level, else nothing', () => {
    const s = defaultSave();
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toBeNull();
    s.checkpoint = { level: THORNWOOD.id, id: 'cp-grove' };
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toEqual({ level: 3, resume: true });
    s.checkpoint = null;
    s.completedLevels = [1, 2];
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toEqual({ level: 3, resume: false });
    s.completedLevels = [1, 2, 3, 4];
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toEqual({ level: 5, resume: false });
    s.completedLevels = [1, 2, 3, 4, 6, 7]; // finished before Level 5 was added: that one is offered first
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toEqual({ level: 5, resume: false });
    s.completedLevels = CAMPAIGN_LEVELS.map((l) => l.number);
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toBeNull();
    // a checkpoint in a level that no longer exists is ignored
    s.checkpoint = { level: 'gone', id: 'x' };
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toBeNull();
  });

  it('Next Level stops at the end of what is built', () => {
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, 1)).toBe(FOREST_GATE);
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, 5)).toBe(DROWNED_CAUSEWAY);
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, 6)?.number).toBe(7);
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, 8)?.number).toBe(9);
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, 11)?.number).toBe(12);
    expect(nextBuiltLevel(CAMPAIGN_LEVELS, CAMPAIGN_LEVELS.length)).toBeUndefined();
  });

  it('the Time Core must be taken in Level 1; every other level has it', () => {
    const s = defaultSave();
    expect(hasTimeCore(WAKING_GROVE, s, false)).toBe(false);
    expect(hasTimeCore(WAKING_GROVE, s, true)).toBe(true);
    s.storyFlags[STORY_FLAGS.timeCore] = true;
    expect(hasTimeCore(WAKING_GROVE, s, false)).toBe(true);
    expect(hasTimeCore(FOREST_GATE, defaultSave(), false)).toBe(true);
  });

  it('Echo Sight is learned in Level 2 and carried into Levels 3–4', () => {
    const s = defaultSave();
    expect(hasEchoSight(WAKING_GROVE, s)).toBe(false);
    expect(hasEchoSight(FOREST_GATE, s)).toBe(false);
    expect(hasEchoSight(THORNWOOD, s)).toBe(true);
    expect(hasEchoSight(HEARTWOOD, s)).toBe(true);
    expect(hasEchoSight(WAYSTONE_TRIALS, s)).toBe(Boolean(WAYSTONE_TRIALS.startAbilities?.echoSight));
    s.storyFlags[STORY_FLAGS.echoSight] = true;
    expect(hasEchoSight(FOREST_GATE, s)).toBe(true);
  });

  it('a corrupted save still yields valid progression', () => {
    const s = sanitizeSave({ completedLevels: [1, 'x', 99, 2, 2], collectibles: null, storyFlags: 7 });
    expect(s.completedLevels).toEqual([1, 2]);
    expect(continueTarget(CAMPAIGN_LEVELS, s)).toEqual({ level: 3, resume: false });
  });
});

describe('Achievements (spec §13.6)', () => {
  it('each badge has a unique id', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });

  it('are earned from the save only, and only once', () => {
    const s = defaultSave();
    expect(newlyEarned(s, CAMPAIGN_LEVELS)).toEqual([]);
    s.storyFlags[STORY_FLAGS.timeCore] = true;
    expect(newlyEarned(s, CAMPAIGN_LEVELS).map((b) => b.id)).toEqual(['time-core']);
    s.achievements.push('time-core');
    expect(newlyEarned(s, CAMPAIGN_LEVELS)).toEqual([]);
    s.unlockedCharacters.push('aerin');
    s.completedLevels = [1, 2, 3, 4, 5];
    expect(newlyEarned(s, CAMPAIGN_LEVELS).map((b) => b.id).sort()).toEqual(['aerin', 'chapter-1']);
  });

  it('Pathfinder and Archivist need every hidden room / find in Chapter 1', () => {
    const s = defaultSave();
    for (const d of CAMPAIGN_LEVELS) {
      for (const t of d.triggers.filter((t) => t.kind === 'secret')) s.collectibles[secretKey(d.id, t.id)] = true;
    }
    expect(newlyEarned(s, CAMPAIGN_LEVELS).map((b) => b.id)).toEqual(['ch1-secrets']);
    for (const d of CAMPAIGN_LEVELS) for (const c of d.collectibles ?? []) s.collectibles[collectibleKey(d.id, c.id)] = true;
    expect(newlyEarned(s, CAMPAIGN_LEVELS).map((b) => b.id)).toContain('ch1-collector');
    // with a level missing (e.g. a partial build) the chapter badges cannot be earned
    expect(newlyEarned(s, CAMPAIGN_LEVELS.slice(0, 3)).map((b) => b.id)).not.toContain('ch1-collector');
  });
});
