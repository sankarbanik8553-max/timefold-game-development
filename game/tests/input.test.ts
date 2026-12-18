import { describe, expect, it } from 'vitest';
import { InputManager, type InputSource } from '../src/input/InputState';
import { applyDeadzone } from '../src/input/GamepadInput';
import { KeyboardInput } from '../src/input/KeyboardInput';
import { rectsOverlap, playerRect } from '../src/physics/PhysicsWorld';
import type { Action } from '../src/config/controls';

class Fake implements InputSource {
  x = 0;
  down = new Set<Action>();
  axisX() { return this.x; }
  axisY() { return 0; }
  isDown(a: Action) { return this.down.has(a); }
}

describe('input manager', () => {
  it('detects press and release edges', () => {
    const im = new InputManager();
    const f = new Fake();
    im.add(f);
    f.down.add('jump');
    im.poll();
    expect(im.pressed('jump')).toBe(true);
    im.poll();
    expect(im.pressed('jump')).toBe(false);
    expect(im.held('jump')).toBe(true);
    f.down.delete('jump');
    im.poll();
    expect(im.released('jump')).toBe(true);
  });

  it('merges sources and clamps the axis', () => {
    const im = new InputManager();
    const a = new Fake(), b = new Fake();
    im.add(a); im.add(b);
    a.x = 0.8; b.down.add('right');
    im.poll();
    expect(im.moveX).toBe(1);
    a.x = 0; b.down.clear(); b.down.add('left');
    im.poll();
    expect(im.moveX).toBe(-1);
  });

  it('disabled manager reports nothing', () => {
    const im = new InputManager();
    const f = new Fake();
    im.add(f);
    im.enabled = false;
    f.down.add('jump'); f.x = 1;
    im.poll();
    expect(im.held('jump')).toBe(false);
    expect(im.moveX).toBe(0);
  });

  it('gamepad deadzone', () => {
    expect(applyDeadzone(0.1)).toBe(0);
    expect(applyDeadzone(1)).toBeCloseTo(1);
    expect(applyDeadzone(-1)).toBeCloseTo(-1);
    expect(applyDeadzone(0.625)).toBeCloseTo(0.5);
  });
});

describe('rect overlap', () => {
  it('detects overlap and separation', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 1.5, y: 0, w: 2, h: 2 })).toBe(true);
    expect(rectsOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 2.5, y: 0, w: 2, h: 2 })).toBe(false);
    // touching edges with a margin are not overlapping
    expect(rectsOverlap({ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 2, h: 2 }, 0.01)).toBe(false);
  });
  it('player rect matches capsule size', () => {
    const r = playerRect(0, 0);
    expect(r.w).toBeCloseTo(0.64);
    expect(r.h).toBeCloseTo(1.6);
  });
});

describe('keyboard tap latch', () => {
  const key = (type: string, code: string, repeat = false) =>
    Object.assign(new Event(type), { code, repeat });

  it('registers a key pressed and released between two polls', () => {
    const target = new EventTarget();
    const im = new InputManager();
    im.add(new KeyboardInput(target as unknown as Window));
    im.poll();
    target.dispatchEvent(key('keydown', 'KeyT'));
    target.dispatchEvent(key('keyup', 'KeyT'));
    im.poll();
    expect(im.pressed('timeShift')).toBe(true);
    im.poll();
    expect(im.held('timeShift')).toBe(false);
  });

  it('does not re-trigger on auto-repeat while held', () => {
    const target = new EventTarget();
    const im = new InputManager();
    im.add(new KeyboardInput(target as unknown as Window));
    target.dispatchEvent(key('keydown', 'KeyT'));
    im.poll();
    expect(im.pressed('timeShift')).toBe(true);
    target.dispatchEvent(key('keydown', 'KeyT', true));
    im.poll();
    expect(im.pressed('timeShift')).toBe(false);
    expect(im.held('timeShift')).toBe(true);
  });
});
