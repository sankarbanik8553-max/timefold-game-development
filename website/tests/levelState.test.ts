import { describe, expect, it } from 'vitest';
import { markerState } from '../src/services/progression/levelState';
import { levelByNumber } from '../src/data/levels';

const L = (n: number) => levelByNumber(n)!;

describe('markerState', () => {
  it('without player progress: built → available, others from region status', () => {
    expect(markerState(L(1))).toBe('available');
    expect(markerState(L(6))).toBe('available');
    expect(markerState(L(8))).toBe('available');    // Crystal Canyons
    expect(markerState(L(9))).toBe('available');    // Abandoned City
    expect(markerState(L(11))).toBe('available');   // Abandoned City
    expect(markerState(L(13))).toBe('available');   // Echo Caverns
    expect(markerState(L(24))).toBe('planned');     // Temporal Peaks, not built yet
    expect(markerState(L(50))).toBe('planned');
  });
  it('with progress: completed / current / locked', () => {
    const p = { completed: [1, 2] };
    expect(markerState(L(1), p)).toBe('completed');
    expect(markerState(L(3), p)).toBe('current');
    expect(markerState(L(4), p)).toBe('locked');
    expect(markerState(L(30), p)).toBe('planned'); // never pretends a future level is playable
  });
  it('a level added behind the player is the current one; those after it stay open', () => {
    const p = { completed: [1, 2, 3, 4, 6, 7] };
    expect(markerState(L(5), p)).toBe('current');
    expect(markerState(L(8), p)).toBe('available');
    expect(markerState(L(9), p)).toBe('locked');
  });
  it('empty progress makes Level 1 current', () => {
    expect(markerState(L(1), { completed: [] })).toBe('current');
    expect(markerState(L(2), { completed: [] })).toBe('locked');
  });
});
