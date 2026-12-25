import { describe, expect, it } from 'vitest';
import { counts, foundBefore, recordCheckpoint, recordFind, recordFinish, recordGoal } from '../src/open/campaign';
import { WAKING_GROVE_STORY } from '../src/open/levels/wakingGrove';
import { FOREST_GATE_STORY } from '../src/open/levels/forestGate';
import { THORNWOOD_STORY } from '../src/open/levels/thornwood';
import { HEARTWOOD_STORY } from '../src/open/levels/heartwood';
import { CAMPAIGN_LEVELS, campaignLevel } from '../src/levels/campaign';
import { continueTarget, hasEchoSight, isLevelUnlocked } from '../src/progression/Progression';
import { defaultSave, routeOf, sanitizeSave } from '../src/save/SaveData';

const STORIES = [WAKING_GROVE_STORY, FOREST_GATE_STORY, THORNWOOD_STORY, HEARTWOOD_STORY];

describe('open levels in the campaign', () => {
  it.each(STORIES.map((s) => [s.level.name, s] as const))('%s: everything the level lists can be found, hidden places too', (_, story) => {
    const def = campaignLevel(story.level.number)!, save = defaultSave();
    expect(story.plan.finds.map((f) => f.id).sort()).toEqual((def.collectibles ?? []).map((c) => c.id).sort());
    for (const f of story.plan.finds) recordFind(def, story, save, f.id);
    for (const [have, all] of Object.values(counts(def, save))) expect(have).toBe(all);
    expect(save.timeShards).toBe(1);
    recordFind(def, story, save, story.plan.finds[0].id); for (const f of story.plan.finds) recordFind(def, story, save, f.id);
    expect(save.timeShards, 'found twice, counted once').toBe(1);
    expect(foundBefore(def, save)).toHaveLength(story.plan.finds.length);
    expect(recordFinish(def, save, { time: 200, falls: 0, whole: true }).stars).toEqual(['explorer', 'unbroken']);
  });

  it('finishing a level opens the next one and clears the stone he rested at', () => {
    const save = defaultSave(), def = campaignLevel(1)!;
    recordCheckpoint(def, save, 'cp-oak');
    expect(continueTarget(CAMPAIGN_LEVELS, save)).toEqual({ level: 1, resume: true });
    recordGoal(save, 'core');
    recordFinish(def, save, { time: 100, falls: 2, whole: true });
    expect(isLevelUnlocked(2, save.completedLevels)).toBe(true);
    expect(continueTarget(CAMPAIGN_LEVELS, save)).toEqual({ level: 2, resume: false });
    recordGoal(save, 'mural'); expect(hasEchoSight(campaignLevel(5)!, save)).toBe(true);
    recordGoal(save, 'aerin'); recordGoal(save, 'aerin'); expect(save.unlockedCharacters).toEqual(['aaron', 'aerin']);
  });

  it('a save from the side-view levels keeps everything but the old best time', () => {
    const old = sanitizeSave({ version: 2, completedLevels: [1, 2, 3, 4, 5], unlockedCharacters: ['aaron', 'aerin'], timeShards: 4, collectibles: { 'ch1-waking-grove:shard-roots': true }, records: { 'ch1-waking-grove': { best: 41, stars: ['explorer', 'racer'], route: 2 }, 'ch2-any': { best: 50, stars: [], route: 2 } } });
    expect(old.completedLevels).toEqual([1, 2, 3, 4, 5]);
    expect(old.timeShards).toBe(4);
    expect(old.records['ch1-waking-grove']).toEqual({ best: null, stars: ['explorer', 'racer'], route: routeOf('ch1-waking-grove') });
    expect(old.records['ch2-any'].best).toBe(50);
    expect(foundBefore(campaignLevel(1)!, old)).toEqual(['shard-roots']);
  });
});
