import { LEVEL_ORDER, stageNumber } from '../src/config/levels';
import { describe, expect, it } from 'vitest';
import { CHAPTERS, TOTAL_LEVELS, chapterForLevel } from '../src/config/levels';
import { CHARACTERS, CHARACTER_ORDER, DEFAULT_CHARACTER, SWITCH_RULES } from '../src/config/characters';

/** Guards the master specification's fixed rules (spec §7, §8, §11, §26). */
describe('master specification invariants', () => {
  it('has exactly 8 chapters over the levels of the world map', () => {
    expect(CHAPTERS).toHaveLength(8);
    expect(CHAPTERS.map((c) => c.levels.length)).toEqual(LEVEL_ORDER.map((c) => c.size));
    const all = CHAPTERS.flatMap((c) => c.levels);
    expect(all).toEqual(Array.from({ length: TOTAL_LEVELS }, (_, i) => i + 1));
  });

  it('chapter names follow the world map', () => {
    expect(CHAPTERS.map((c) => c.name)).toEqual([
      'Ancient Forest', 'Sunken Ruins', 'Crystal Canyons', 'Abandoned City',
      'Echo Caverns', 'Temporal Peaks', 'Time Lab', 'Final Timeline',
    ]);
  });

  it('has exactly four playable characters with Aaron as default', () => {
    expect(CHARACTER_ORDER).toEqual(['aaron', 'aerin', 'kael', 'nyra']);
    expect(DEFAULT_CHARACTER).toBe('aaron');
    expect(CHARACTERS.aaron.unlockLevel).toBe(0);
    expect(CHARACTERS.aaron.abilities).toEqual(['timeShift', 'echoSight']);
  });

  it('recruits Aerin L3 (Forest), Kael L6 (Ruins), Nyra L10 (City)', () => {
    expect([CHARACTERS.aerin.unlockLevel, chapterForLevel(stageNumber(3))?.name]).toEqual([3, 'Ancient Forest']);
    expect([CHARACTERS.kael.unlockLevel, chapterForLevel(stageNumber(6))?.name]).toEqual([6, 'Sunken Ruins']);
    expect([CHARACTERS.nyra.unlockLevel, chapterForLevel(stageNumber(10))?.name]).toEqual([10, 'Abandoned City']);
  });

  it('switching rules: max 3 per level, checkpoints only', () => {
    expect(SWITCH_RULES.maxSwitchesPerLevel).toBe(3);
    expect(SWITCH_RULES.checkpointOnly).toBe(true);
  });
});
