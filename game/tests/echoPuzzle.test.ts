import { describe, expect, it } from 'vitest';
import { EchoSight } from '../src/time/EchoSight';
import { SequencePuzzle } from '../src/puzzles/SequencePuzzle';

describe('Echo Sight', () => {
  it('is locked until awakened', () => {
    const e = new EchoSight();
    expect(e.phase).toBe('locked');
    expect(e.toggle().ok).toBe(false);
    expect(e.active).toBe(false);
  });

  it('activates, runs for its duration, then recharges', () => {
    const e = new EchoSight(6, 2.5);
    e.unlocked = true;
    expect(e.toggle().ok).toBe(true);
    expect(e.phase).toBe('active');
    for (let i = 0; i < 60 * 5; i++) e.update(1 / 60);
    expect(e.active).toBe(true);
    expect(e.strength).toBeCloseTo(1, 5);
    for (let i = 0; i < 61; i++) e.update(1 / 60);
    expect(e.phase).toBe('recharging');
    expect(e.toggle().ok).toBe(false);
    for (let i = 0; i < 60 * 3; i++) e.update(1 / 60);
    expect(e.phase).toBe('ready');
    expect(e.strength).toBe(0);
  });

  it('pressing again ends it early and starts the recharge', () => {
    const e = new EchoSight(6, 2.5);
    e.unlocked = true;
    e.toggle();
    e.update(1);
    expect(e.toggle().ok).toBe(true);
    expect(e.active).toBe(false);
    expect(e.cooldownLeft).toBeCloseTo(2.5);
  });

  it('meter reports remaining reveal, then recharge progress', () => {
    const e = new EchoSight(4, 2);
    e.unlocked = true;
    expect(e.meter).toBe(1);
    e.toggle();
    e.update(1);
    expect(e.meter).toBeCloseTo(0.75);
    e.update(3.01);
    expect(e.meter).toBeCloseTo(0, 1);
    e.update(1);
    expect(e.meter).toBeCloseTo(0.5, 1);
  });

  it('reset keeps it unlocked but clears timers', () => {
    const e = new EchoSight();
    e.unlocked = true;
    e.toggle();
    e.update(0.5);
    e.reset();
    expect(e.phase).toBe('ready');
    expect(e.strength).toBe(0);
  });
});

describe('Sequence puzzle', () => {
  const make = () => new SequencePuzzle('gate', ['c', 'a', 'b']);

  it('solves when switches are used in order', () => {
    const p = make();
    expect(p.activate('c')).toBe('progress');
    expect(p.activate('a')).toBe('progress');
    expect(p.activate('b')).toBe('solved');
    expect(p.solved).toBe(true);
    expect(p.lit).toEqual(['c', 'a', 'b']);
  });

  it('a wrong switch resets progress and counts a mistake', () => {
    const p = make();
    p.activate('c');
    expect(p.activate('b')).toBe('wrong');
    expect(p.lit).toEqual([]);
    expect(p.mistakes).toBe(1);
    expect(p.activate('c')).toBe('progress');
  });

  it('re-using a lit switch is harmless', () => {
    const p = make();
    p.activate('c');
    expect(p.activate('c')).toBe('already-lit');
    expect(p.lit).toEqual(['c']);
  });

  it('stays solved and ignores unknown switches', () => {
    const p = make();
    p.activate('c'); p.activate('a'); p.activate('b');
    expect(p.activate('a')).toBe('already-solved');
    p.reset();
    expect(p.solved).toBe(true);
    expect(make().activate('zzz')).toBe('unknown');
  });

  it('restores a saved solved state', () => {
    const p = make();
    p.restore(true);
    expect(p.solved).toBe(true);
    expect(p.isLit('b')).toBe(true);
  });

  it('rejects empty or duplicate orders', () => {
    expect(() => new SequencePuzzle('x', [])).toThrow();
    expect(() => new SequencePuzzle('x', ['a', 'a'])).toThrow();
  });
});
