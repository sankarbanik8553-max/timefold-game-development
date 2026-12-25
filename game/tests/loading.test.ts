import { stageNumber } from '../src/config/levels';
import { describe, expect, it } from 'vitest';
import { LoadProgress } from '../src/core/LoadProgress';
import { clearPreloaded, fetchWithProgress, preload, takePreloaded } from '../src/core/preload';
import { bootAssets } from '../src/core/bootAssets';
import { CAMPAIGN_LEVELS, campaignLevel } from '../src/levels/campaign';
import { LOADING_TIPS } from '../src/ui/loadingTips';
import { SFX_NAMES } from '../src/audio/AudioSystem';

describe('LoadProgress', () => {
  it('weights tasks and only moves forward', () => {
    const p = new LoadProgress();
    p.add('a', 'files', 300);
    p.add('b', 'files', 100);
    expect(p.fraction).toBe(0);
    p.update('a', 0.5);
    expect(p.fraction).toBeCloseTo(150 / 400);
    p.update('a', 0.2); // lower report is ignored
    expect(p.fraction).toBeCloseTo(150 / 400);
    p.complete('b');
    expect(p.fraction).toBeCloseTo(250 / 400);
    expect(p.allFinished).toBe(false);
    p.fail('a'); // given up: counts as finished, listed as failed
    expect(p.fraction).toBe(1);
    expect(p.allFinished).toBe(true);
    expect(p.failed.map((t) => t.id)).toEqual(['a']);
    p.update('a', 0.1); // no effect after finishing
    expect(p.fraction).toBe(1);
  });

  it('reports the first unfinished group and per-group counts', () => {
    const p = new LoadProgress();
    p.add('s', 'setup', 10);
    p.add('e1', 'environment', 10);
    p.add('e2', 'environment', 10);
    expect(p.activeGroup).toBe('setup');
    p.complete('s');
    p.complete('e1');
    expect(p.activeGroup).toBe('environment');
    expect(p.groupCounts('environment')).toEqual({ finished: 1, total: 2 });
    p.complete('e2');
    expect(p.activeGroup).toBeNull();
  });

  it('is never complete with nothing registered', () => {
    expect(new LoadProgress().allFinished).toBe(false);
    expect(new LoadProgress().fraction).toBe(0);
  });
});

function streamResponse(chunks: number[], headers: Record<string, string> = {}, status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const n of chunks) c.enqueue(new Uint8Array(n));
      c.close();
    },
  });
  return new Response(body, { status, headers });
}

describe('fetchWithProgress', () => {
  it('reports real byte progress against Content-Length', async () => {
    const seen: [number, number][] = [];
    const buf = await fetchWithProgress('x', (r, t) => seen.push([r, t]), 0, 5000, async () => streamResponse([40, 60], { 'content-length': '100' }));
    expect(buf.byteLength).toBe(100);
    expect(seen[0]).toEqual([40, 100]);
    expect(seen.at(-1)).toEqual([100, 100]);
  });

  it('falls back to the expected size without Content-Length', async () => {
    const seen: number[] = [];
    await fetchWithProgress('x', (r, t) => seen.push(r / t), 200, 5000, async () => streamResponse([50, 150]));
    expect(seen[0]).toBeCloseTo(0.25);
    expect(seen.at(-1)).toBe(1);
  });

  it('rejects on HTTP errors', async () => {
    await expect(fetchWithProgress('x', () => {}, 0, 5000, async () => new Response('no', { status: 404 }))).rejects.toThrow('HTTP 404');
  });

  it('gives up on a stalled download', async () => {
    const never = (_u: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))));
    await expect(fetchWithProgress('x', () => {}, 0, 30, never)).rejects.toThrow();
  });
});

describe('preload store', () => {
  it('parks a failed file as null and hands each file out once', async () => {
    clearPreloaded();
    const p = preload('k', 'http://127.0.0.1:9/never-there', () => {});
    expect(await p).toBeNull();
    expect(takePreloaded('k')).toBe(p);
    expect(takePreloaded('k')).toBeUndefined();
  });
});

describe('bootAssets', () => {
  const sizes = { 'environments/backdrop-present.jpg': 1000, 'models/characters/aaron.glb': 5000 };

  const paintings = (a: ReturnType<typeof bootAssets>) => a.filter((x) => x.group === 'environment' && x.path.startsWith('environments/')).map((x) => x.path);
  const scans = (a: ReturnType<typeof bootAssets>) => a.filter((x) => x.path.startsWith('scenery/')).map((x) => x.path);

  it('preloads only the next level: its backdrop pair, its scenery, Aaron and the audio', () => {
    const a = bootAssets(CAMPAIGN_LEVELS[0], 'sculpted', sizes);
    expect(scans(a)).toContain('scenery/grass-color.webp');
    expect(scans(a)).not.toContain('scenery/lamp-color.webp'); // only the city has street lamps
    expect(paintings(a)).toEqual(['environments/backdrop-present.jpg', 'environments/backdrop-past.jpg']);
    expect(a.filter((x) => x.group === 'character').map((x) => x.key)).toEqual(['model:aaron']);
    expect(a.filter((x) => x.group === 'audio')).toHaveLength(SFX_NAMES.length + 2);
    expect(a.find((x) => x.key === 'model:aaron')!.size).toBe(5000);
    expect(a.find((x) => x.path === 'environments/backdrop-past.jpg')!.size).toBe(0); // unknown size stays 0
  });

  it('uses the Sunken Ruins paintings for ruins levels and skips the model in classic style', () => {
    const ruins = campaignLevel(6)!;
    expect(ruins.environment).toBe('sunkenRuins');
    const a = bootAssets(ruins, 'classic', sizes);
    expect(scans(a)).not.toContain('scenery/grass-color.webp');
    expect(paintings(a)).toEqual(['environments/ruins-present.jpg', 'environments/ruins-past.jpg']);
    expect(a.some((x) => x.group === 'character')).toBe(false);
  });

  it('every preloaded file exists in the build-time size table', () => {
    // __ASSET_SIZES__ is filled from public/ by vite.config.ts
    for (const lvl of CAMPAIGN_LEVELS) for (const x of bootAssets(lvl, 'sculpted', __ASSET_SIZES__)) expect(x.size, x.path).toBeGreaterThan(0);
  });
});

describe('loading tips', () => {
  it('has the five gameplay tips for keyboard and touch, and says where Rubies are', () => {
    expect(LOADING_TIPS).toHaveLength(5);
    for (const t of LOADING_TIPS) {
      expect(t.keyboard.length).toBeGreaterThan(20);
      expect(t.touch.length).toBeGreaterThan(20);
    }
    const ruby = LOADING_TIPS.find((t) => /Rubies/.test(t.keyboard))!;
    expect(ruby.keyboard).toMatch(new RegExp(`From Level ${stageNumber(12)},`));
  });
});
