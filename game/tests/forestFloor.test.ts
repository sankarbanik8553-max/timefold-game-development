import { describe, expect, it } from 'vitest';
// @ts-ignore — node types are not part of the game build
import { existsSync } from 'node:fs';
import { crag, forestBed, litterAt, pathAt, riseAt } from '../src/environments/forestFloor';
import { sceneryFiles } from '../src/environments/scenery';
import { THEMES } from '../src/environments/themes';
import { bootAssets } from '../src/core/bootAssets';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';

const LANE = 2.9; // the outer path and half a body
describe('the forest floor', () => {
  it('is flat under his feet on all three paths, so he neither sinks nor floats', () => {
    for (const wx of [0, 57, 143]) {
      const p = forestBed(20, -46, 4.5, wx).getAttribute('position');
      let seen = 0;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        if (Math.abs(z) > LANE || Math.abs(x) > 9.2) continue;
        seen++;
        expect(Math.abs(y)).toBeLessThan(0.03);
      }
      expect(seen).toBeGreaterThan(100);
    }
  });
  it('rock he stands on is flat too', () => {
    for (const seed of [3, 40, 77]) {
      const p = crag(14, 4, 50.5, seed, -20.75).getAttribute('position');
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 1.9 && Math.abs(p.getZ(i) - 20.75) < LANE) expect(Math.abs(p.getY(i) - 2)).toBeLessThan(0.03);
    }
  });
  it('keeps the road calm: hardly any dead leaves on the worn path', () => {
    let road = 0, wood = 0, n = 0;
    for (let x = 0; x < 200; x += 1.3) { n++; road += litterAt(x, 0) * pathAt(x, 0); wood += litterAt(x, -8); }
    expect(road / n).toBeLessThan(0.15);
    expect(wood / n).toBeGreaterThan(road / n * 2);
  });
  it('rises only behind the road', () => {
    for (let x = 0; x < 100; x += 3) { expect(riseAt(x, -2.5)).toBe(0); expect(riseAt(x, 3)).toBe(0); expect(riseAt(x, -20)).toBeGreaterThan(0.3); }
  });
});

describe('the fine scenery', () => {
  it('has every file it asks for, in every region', () => {
    for (const t of Object.values(THEMES)) for (const f of sceneryFiles(t.scenes, true)) expect(existsSync(`public/${f}`), f).toBe(true);
    for (const t of Object.values(THEMES)) if (t.fineBackdrop) for (const f of Object.values(t.fineBackdrop)) expect(existsSync(`public/environments/${f}`), f).toBe(true);
  });
  it('is fetched behind the loading screen, never twice', () => {
    for (const l of CAMPAIGN_LEVELS) {
      const a = bootAssets(l, 'sculpted', {}, 'aaron', true).map((x) => x.path);
      expect(new Set(a).size).toBe(a.length);
      expect(a.some((p) => p.startsWith('scenery/hd/'))).toBe(true);
    }
  });
});
