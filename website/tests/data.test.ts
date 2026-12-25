import { LEVEL_ORDER, num, rangeOf } from '../src/data/levelOrder';
import { describe, expect, it } from 'vitest';
import { REGIONS, MAP_WIDTH, MAP_HEIGHT, TOTAL_LEVELS, regionOfLevel, regionById, regionByNumber } from '../src/data/regions';
import { LEVELS, MARKER_POSITIONS, levelByNumber, levelsOfRegion } from '../src/data/levels';

// The approved allocation from game/docs/MORE_LEVELS.md (it grows two levels at a time). It must not change without approval.
const ALLOCATION: [string, string, number, number][] = [
  ['ancient-forest', 'Ancient Forest', 1, 5],
  ['sunken-ruins', 'Sunken Ruins', 6, 8],
  ['crystal-canyons', 'Crystal Canyons', 9, 10],
  ['abandoned-city', 'Abandoned City', 11, 13],
  ['echo-caverns', 'Echo Caverns', 14, 21],
  ['temporal-peaks', 'Temporal Peaks', 22, 29],
  ['time-lab', 'Time Lab', 30, 40],
  ['final-timeline', 'Final Timeline', 41, 52],
];

describe('regions', () => {
  it('has exactly 8 regions in the approved order and ranges', () => {
    expect(REGIONS).toHaveLength(8);
    REGIONS.forEach((r, i) => {
      const [id, name, first, last] = ALLOCATION[i];
      expect([r.id, r.name, r.firstLevel, r.lastLevel, r.number]).toEqual([id, name, first, last, i + 1]);
    });
  });
  it('ranges are contiguous and cover every level', () => {
    expect(REGIONS[0].firstLevel).toBe(1);
    for (let i = 1; i < REGIONS.length; i++) expect(REGIONS[i].firstLevel).toBe(REGIONS[i - 1].lastLevel + 1);
    expect(REGIONS[7].lastLevel).toBe(TOTAL_LEVELS);
  });
  it('lookups work', () => {
    expect(regionOfLevel(1)?.id).toBe('ancient-forest');
    expect(regionOfLevel(rangeOf(5).lastLevel)?.id).toBe('echo-caverns');
    expect(regionOfLevel(rangeOf(6).firstLevel)?.id).toBe('temporal-peaks');
    expect(regionOfLevel(TOTAL_LEVELS)?.id).toBe('final-timeline');
    expect(regionOfLevel(TOTAL_LEVELS + 1)).toBeUndefined();
    expect(regionById('time-lab')?.number).toBe(7);
    expect(regionByNumber(3)?.id).toBe('crystal-canyons');
  });
  it('label and focus rectangles sit inside the map', () => {
    for (const r of REGIONS) for (const rect of [r.label, r.focus]) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.w).toBeLessThanOrEqual(MAP_WIDTH);
      expect(rect.y + rect.h).toBeLessThanOrEqual(MAP_HEIGHT);
    }
  });
});

describe('levels', () => {
  it('has every level, numbered without a gap', () => {
    expect(LEVELS).toHaveLength(TOTAL_LEVELS);
    expect(MARKER_POSITIONS).toHaveLength(TOTAL_LEVELS);
    LEVELS.forEach((l, i) => expect(l.number).toBe(i + 1));
  });
  it('each level belongs to the region whose range contains it', () => {
    for (const l of LEVELS) expect(l.regionId).toBe(regionOfLevel(l.number)?.id);
    for (const [id, , first, last] of ALLOCATION) expect(levelsOfRegion(id)).toHaveLength(last - first + 1);
  });
  it('exactly the built levels are marked developed, each with its texts', () => {
    expect(LEVELS.filter((l) => l.developed).map((l) => l.number)).toEqual(LEVEL_ORDER.flatMap((c) => c.built.map(num)));
  });
  it('undeveloped levels carry no invented details', () => {
    for (const l of LEVELS.filter((x) => !x.developed)) {
      expect([l.name, l.description, l.objective, l.puzzleCategory, l.abilities, l.collectibles, l.rewards]).toEqual(
        [undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
    }
  });
  it('developed levels have a name, objective and description', () => {
    for (const l of LEVELS.filter((x) => x.developed)) {
      expect(l.name).toBeTruthy(); expect(l.objective).toBeTruthy(); expect(l.description).toBeTruthy();
    }
  });
  it('marker positions are inside the map and not stacked on each other', () => {
    for (const p of MARKER_POSITIONS) {
      expect(p.x).toBeGreaterThan(10); expect(p.x).toBeLessThan(MAP_WIDTH - 10);
      expect(p.y).toBeGreaterThan(10); expect(p.y).toBeLessThan(MAP_HEIGHT - 10);
    }
    for (let i = 0; i < MARKER_POSITIONS.length; i++) for (let j = i + 1; j < MARKER_POSITIONS.length; j++) {
      const a = MARKER_POSITIONS[i], b = MARKER_POSITIONS[j];
      expect(Math.hypot(a.x - b.x, a.y - b.y), `levels ${i + 1} and ${j + 1}`).toBeGreaterThanOrEqual(14);
    }
  });
  it('levelByNumber', () => {
    expect(levelByNumber(3)?.rewards).toContain('Aerin joins the party');
    expect(levelByNumber(0)).toBeUndefined();
  });
});
