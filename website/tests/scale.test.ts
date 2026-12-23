import { describe, expect, it } from 'vitest';
import { pageScale } from '../src/services/display/scale';

describe('page scale', () => {
  it('leaves phones, tablets and laptops alone', () => {
    for (const [w, h] of [[360, 800], [863, 360], [1180, 820], [1366, 768], [1440, 900]]) expect(pageScale(w, h)).toBe(1);
  });
  it('grows with big windows, limited by the shorter side, up to 3', () => {
    expect(pageScale(1920, 1080)).toBeCloseTo(1.33);
    expect(pageScale(2560, 1440)).toBeCloseTo(1.78);
    expect(pageScale(3440, 1440)).toBeCloseTo(1.78);
    expect(pageScale(7680, 4320)).toBe(3);
  });
});
