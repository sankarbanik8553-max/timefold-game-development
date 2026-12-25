import { describe, expect, it } from 'vitest';
import { CharacterRoster, recruitmentProblem } from '../src/characters/CharacterRoster';

describe('character roster (spec §8)', () => {
  it('starts with Aaron, who is always unlocked', () => {
    const r = new CharacterRoster([]);
    expect(r.active).toBe('aaron');
    expect(r.isUnlocked('aaron')).toBe(true);
    expect(r.available).toEqual(['aaron']);
  });

  it('only unlocked characters can be selected', () => {
    const r = new CharacterRoster(['aaron']);
    const res = r.switchTo('aerin', true);
    expect(res.ok).toBe(false);
    expect(!res.ok && res.reason).toContain('Level 3');
    expect(r.active).toBe('aaron');
  });

  it('switching only at checkpoints', () => {
    const r = new CharacterRoster(['aaron', 'aerin']);
    expect(r.switchTo('aerin', false).ok).toBe(false);
    expect(r.switchTo('aerin', true).ok).toBe(true);
    expect(r.active).toBe('aerin');
  });

  it('maximum three switches per level; Aaron fallback is always free', () => {
    const r = new CharacterRoster(['aaron', 'aerin', 'kael', 'nyra']);
    expect(r.switchTo('aerin', true)).toEqual({ ok: true, free: false });
    expect(r.switchTo('kael', true)).toEqual({ ok: true, free: false });
    expect(r.switchTo('nyra', true)).toEqual({ ok: true, free: false });
    expect(r.switchesLeft).toBe(0);
    const denied = r.switchTo('aerin', true);
    expect(denied.ok).toBe(false);
    expect(!denied.ok && denied.reason).toContain('return to Aaron');
    expect(r.switchTo('aaron', true)).toEqual({ ok: true, free: true });
    expect(r.active).toBe('aaron');
    expect(r.switchesLeft).toBe(0);
    // still checkpoint-only, even for the fallback
    r.switchesUsed = 0;
    r.switchTo('kael', true);
    expect(r.switchTo('aaron', false).ok).toBe(false);
  });

  it('switching to the active character is refused and costs nothing', () => {
    const r = new CharacterRoster(['aaron']);
    expect(r.switchTo('aaron', true).ok).toBe(false);
    expect(r.switchesUsed).toBe(0);
  });

  it('a new level refills switches and Aaron leads again', () => {
    const r = new CharacterRoster(['aaron', 'kael']);
    r.switchTo('kael', true);
    r.startLevel();
    expect(r.active).toBe('aaron');
    expect(r.switchesLeft).toBe(3);
  });

  it('repairs impossible states (locked active character, bad counts)', () => {
    const r = new CharacterRoster(['aaron']);
    r.active = 'nyra';
    r.switchesUsed = 99;
    r.ensureValid();
    expect(r.active).toBe('aaron');
    expect(r.switchesLeft).toBe(0);
  });

  it('recruitment only at the story levels (Aerin L3, Kael L6, Nyra L10)', () => {
    expect(recruitmentProblem(3, 'aerin', false)).toBeNull();
    expect(recruitmentProblem(6, 'kael', false)).toBeNull();
    expect(recruitmentProblem(10, 'nyra', false)).toBeNull();
    expect(recruitmentProblem(2, 'aerin', false)).toMatch(/stage 3/);
    expect(recruitmentProblem(10, 'kael', false)).toMatch(/stage 6/);
    expect(recruitmentProblem(1, 'aaron', false)).toMatch(/never recruited/);
    expect(recruitmentProblem(undefined, 'nyra', true)).toBeNull();
    expect(recruitmentProblem(undefined, 'nyra', false)).toMatch(/preview/);
    expect(recruitmentProblem(10, 'nyra', true)).toMatch(/preview/);
  });
});
