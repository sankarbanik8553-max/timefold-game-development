import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { collectibleKey, secretKey } from '../src/progression/Progression';
import { finishRun, rankFor, starCount } from '../src/progression/missions';
import { ROUTE, defaultSave, sanitizeSave } from '../src/save/SaveData';
import { MemoryStorage, SaveSystem } from '../src/save/SaveSystem';
import { MAX_SAMPLES, PastSelf, RunRecorder, sanitizeRun, type RunSample } from '../src/time/PastSelf';

const at = (x: number, more: Partial<RunSample> = {}): RunSample => ({ x, y: 1, facing: 1, era: 'present', character: 'aaron', grounded: true, ...more });
/** A steady run to the right at `speed` m/s. */
function record(speed: number, seconds: number, more?: (t: number) => Partial<RunSample>) {
  const r = new RunRecorder();
  for (let t = 0; t <= seconds; t += 1 / 60) r.update(t, at(speed * t, more?.(t)));
  return r.finish(seconds)!;
}

describe('Past Self', () => {
  it('replays the recorded run, smoothly between samples', () => {
    const ps = new PastSelf(record(4, 10));
    for (const t of [0, 1, 3.33, 7.05]) expect(ps.pose(t)!.x).toBeCloseTo(4 * t, 0);
    expect(ps.pose(5)!.speed).toBeCloseTo(4, 0);
    expect(ps.pose(10)).toBeNull();
  });
  it('remembers facing, era, character and jumps', () => {
    const ps = new PastSelf(record(2, 4, (t) => (t > 2 ? { facing: -1, era: 'past', character: 'nyra', grounded: false } : {})));
    expect(ps.pose(1)).toMatchObject({ facing: 1, era: 'present', character: 'aaron', grounded: true });
    expect(ps.pose(3)).toMatchObject({ facing: -1, era: 'past', character: 'nyra', grounded: false });
  });
  it('appears at the waystone after a fall instead of sliding across the level', () => {
    const r = new RunRecorder();
    r.update(0, at(0)); r.update(0.1, at(30)); r.update(0.2, at(5));
    const p = new PastSelf(r.finish(0.4)!).pose(0.15)!;
    expect(p.x).toBeCloseTo(30);
    expect(p.speed).toBe(0);
  });
  it('knows who is ahead', () => {
    const ps = new PastSelf(record(4, 10));
    expect(ps.lead(4, 20)).toBeCloseTo(1, 0); // the past self needed 5 s to reach x = 20
    expect(ps.lead(6, 20)).toBeCloseTo(-1, 0);
    expect(ps.lead(9, 999)).toBeCloseTo(1, 5); // beyond everything it reached: judged by its finish
  });
  it('does not remember endless runs', () => {
    const r = new RunRecorder();
    r.update(MAX_SAMPLES / 10 + 1, at(1));
    expect(r.finish(MAX_SAMPLES / 10 + 1)).toBeNull();
    expect(new RunRecorder().finish(3)).toBeNull();
  });
  it('rejects damaged recordings', () => {
    const good = record(2, 3);
    expect(sanitizeRun(structuredClone(good))).toEqual(good);
    for (const bad of [null, 5, {}, { ...good, v: 2 }, { ...good, time: 0 }, { ...good, data: [1, 2, 3, 4] }, { ...good, data: ['a', 1, 2, 3, 4, 5] }, { ...good, data: [] }]) {
      expect(sanitizeRun(bad)).toBeNull();
    }
  });
  it('is stored beside the save, and New Game forgets it', async () => {
    const mem = new MemoryStorage();
    const s = new SaveSystem(mem);
    const run = record(2, 3);
    s.data.records['ch1-waking-grove'] = { best: 3, stars: [] };
    await s.storeRun('ch1-waking-grove', run);
    expect(await s.loadRun('ch1-waking-grove')).toEqual(run);
    expect(await s.loadRun('ch1-thornwood')).toBeNull();
    s.data.settings.pastSelf = false;
    await s.resetProgress();
    expect(await s.loadRun('ch1-waking-grove')).toBeNull();
    expect(s.data.records).toEqual({});
    expect(s.data.settings.pastSelf).toBe(false);
  });
});

describe('stars', () => {
  const def = CAMPAIGN_LEVELS[0];
  it('the first whole run sets a time but cannot outrun anyone', () => {
    const save = defaultSave();
    expect(finishRun(def, save, { time: 90, falls: 1, whole: true })).toMatchObject({ stars: [], best: 90, previousBest: null, newBest: true });
  });
  it('a faster run without falls earns two stars, and they stay', () => {
    const save = defaultSave();
    finishRun(def, save, { time: 90, falls: 1, whole: true });
    expect(finishRun(def, save, { time: 80, falls: 0, whole: true })).toMatchObject({ fresh: ['unbroken', 'racer'], best: 80, previousBest: 90, newBest: true });
    expect(finishRun(def, save, { time: 200, falls: 4, whole: true })).toMatchObject({ stars: ['unbroken', 'racer'], fresh: [], best: 80, newBest: false });
  });
  it('a resumed run earns no time and no run stars', () => {
    const save = defaultSave();
    expect(finishRun(def, save, { time: 5, falls: 0, whole: false })).toMatchObject({ stars: [], best: null, newBest: false });
  });
  it('Explorer needs everything in the level, in every campaign level', () => {
    for (const d of CAMPAIGN_LEVELS) {
      const save = defaultSave();
      const keys = [...(d.collectibles ?? []).map((c) => collectibleKey(d.id, c.id)), ...d.triggers.filter((t) => t.kind === 'secret').map((t) => secretKey(d.id, t.id))];
      expect(keys.length, d.id).toBeGreaterThan(0);
      for (const k of keys.slice(1)) save.collectibles[k] = true;
      expect(finishRun(d, save, { time: 9, falls: 1, whole: true }).stars, d.id).toEqual([]);
      save.collectibles[keys[0]] = true;
      expect(finishRun(d, save, { time: 9, falls: 1, whole: true }).stars, d.id).toEqual(['explorer']);
    }
  });
  it('old saves load, and damaged records are dropped', () => {
    expect(sanitizeSave({ version: 2, completedLevels: [1] })).toMatchObject({ completedLevels: [1], records: {}, settings: { pastSelf: true } });
    const s = sanitizeSave({ version: 2, records: { a: { best: 'x', stars: ['racer', 'nope'] }, b: 4, c: null } });
    expect(s.records).toEqual({ a: { best: null, stars: ['racer'], route: ROUTE } });
    expect(starCount(s.records)).toBe(1);
  });
  it('best times from before the roads grew are forgotten; stars stay', () => {
    const s = sanitizeSave({ version: 2, records: { old: { best: 41, stars: ['unbroken'] }, now: { best: 90, stars: [], route: ROUTE } } });
    expect(s.records.old).toEqual({ best: null, stars: ['unbroken'], route: ROUTE });
    expect(s.records.now.best).toBe(90);
  });
  it('ranks rise with stars', () => {
    expect([0, 3, 4, 10, 16, 22, 24].map(rankFor)).toEqual(['Wanderer', 'Wanderer', 'Trailfinder', 'Timekeeper', 'Echo Knight', 'Chronarch', 'Chronarch']);
  });
});
