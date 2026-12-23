import { describe, expect, it } from 'vitest';
import { uiScale, wordingFor } from '../src/ui/device';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { WAYSTONE_TRIALS } from '../src/levels/data/waystoneTrials';

describe('One interface for phones and desktops', () => {
  it('stays as designed on phones and laptops, grows on big monitors and tablets', () => {
    expect(uiScale(667, 375, true)).toBe(1);
    expect(uiScale(863, 360, true)).toBe(1);
    expect(uiScale(1180, 820, true)).toBeGreaterThan(1.1);
    expect(uiScale(1280, 720, false)).toBe(1);
    expect(uiScale(1920, 1080, false)).toBeCloseTo(1.42, 1);
    expect(uiScale(2560, 1440, false)).toBeCloseTo(1.9, 1);
    expect(uiScale(3440, 1440, false)).toBe(uiScale(2560, 1440, false)); // ultrawide: height decides
    expect(uiScale(10000, 9000, false)).toBe(3);
  });

  it('names buttons on touch and keys on a keyboard', () => {
    const t = 'Take it: press E (touch: the hand button). Then Echo Sight (Q) or a waystone (switch: C).';
    expect(wordingFor(t, true)).toBe('Take it: tap the hand button. Then Echo Sight or a waystone (switch).');
    expect(wordingFor(t, false)).toBe('Take it: press E. Then Echo Sight (Q) or a waystone (switch: C).');
    expect(wordingFor('Press Q (touch: ✦) to see', true)).toBe('Tap the eye button to see');
  });

  it('no level hint shows a key on touch, or touch wording on a keyboard', () => {
    for (const l of [...CAMPAIGN_LEVELS, WAYSTONE_TRIALS]) {
      for (const h of l.triggers.filter((x) => x.text)) {
        expect(wordingFor(h.touchText ?? h.text!, true), h.id).not.toMatch(/[Pp]ress [A-Z]\b|\([A-Z]\)|: [A-Z]\)|\([A-Z] (or|as)|touch:/);
        expect(wordingFor(h.text!, false), h.id).not.toContain('touch:');
      }
    }
  });
});
