import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Sim } from './helpers/sim';
import { WAYSTONE_TRIALS } from '../src/levels/data/waystoneTrials';
import { drawnAt, rememberStep, setDrawAlpha } from '../src/utils/drawn';
import { EnemyViews } from '../src/enemies/EnemyView';
import { Enemy } from '../src/enemies/EnemyAI';
import { SHADOWLING } from '../src/enemies/EnemyConfig';
import { ClipBlend, gait } from '../src/characters/clipBlend';
import { GRAPHICS_PRESETS, detectDefaultQuality } from '../src/config/graphics';
import { FIXED_DT } from '../src/config/physics';

/** Draw `seconds` at `hz` the way Game.frame does; returns the x drawn on every frame. */
function play(hz: number, seconds: number, step: () => void, draw: () => number): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < hz * seconds; i++) {
    acc += 1 / hz;
    while (acc >= FIXED_DT - 1e-9) { step(); acc -= FIXED_DT; }
    setDrawAlpha(acc / FIXED_DT);
    out.push(draw());
  }
  return out;
}
/** The largest difference between one frame's movement and the next, after the first few frames. */
const shudder = (xs: number[]) => {
  const d = xs.slice(4).map((x, i, a) => (i ? x - a[i - 1] : 0)).slice(1);
  return Math.max(...d.map((v, i) => (i ? Math.abs(v - d[i - 1]) : 0)));
};

describe('everything that moves is drawn between two simulation steps', () => {
  for (const hz of [60, 90, 120, 144]) {
    it(`an enemy walking at 3 m/s moves evenly on a ${hz} Hz screen`, () => {
      const e = new Enemy(SHADOWLING);
      e.x = e.y = 0;
      const views = new EnemyViews(new THREE.Scene());
      let root: THREE.Object3D | undefined;
      const xs = play(hz, 1, () => { rememberStep([e]); e.x += 3 * FIXED_DT; }, () => {
        views.sync([e], 0, true);
        root ??= views.root(e.uid)!;
        return root.position.x;
      });
      expect(xs.at(-1)!).toBeGreaterThan(2.8);
      expect(shudder(xs)).toBeLessThan(1e-6);
    });
  }

  it('a moving platform glides on a 120 Hz screen', async () => {
    const s = await Sim.create(WAYSTONE_TRIALS);
    const p = s.level.mech.platforms;
    p.reset();
    const id = WAYSTONE_TRIALS.movers![0].id;
    const g = p.moverGroup(id)!;
    const at = (o: THREE.Object3D) => o.position.x + o.position.y;
    const xs = play(120, 2, () => { rememberStep(p.moving); p.fixedStep(FIXED_DT, -99, 0, 0); }, () => { p.update(0, 0); return at(g); });
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.3);
    expect(shudder(xs)).toBeLessThan(0.002);
  });

  it('a blink or a respawn is shown at once, not smeared across the screen', () => {
    const o = { x: 0, y: 0 };
    rememberStep([o]);
    o.x = 6;
    setDrawAlpha(0.5);
    expect(drawnAt(o).x).toBe(6);
  });
});

describe('the running hero holds together', () => {
  it('shares of the body clips always add up to one, even when changes interrupt each other', () => {
    const names = ['idle', 'walk', 'run', 'jump'] as const;
    const b = new ClipBlend(names);
    b.go('idle', 0);
    b.step(0.016);
    for (let i = 0; i < 400; i++) {
      if (i % 3 === 0) b.go(names[(i * 7) % 4], 0.2);
      b.step(0.016);
      expect(names.reduce((s, n) => s + b.of(n), 0)).toBeCloseTo(1, 6);
      for (const n of names) expect(b.of(n)).toBeGreaterThanOrEqual(0);
    }
    b.go('run', 0.2);
    for (let i = 0; i < 20; i++) b.step(0.016);
    expect(b.of('run')).toBe(1);
  });

  it('a speed at the edge between walking and running does not flip the clip', () => {
    let g: string = 'idle', changes = 0;
    for (let i = 0; i < 200; i++) {
      const n = gait(3.2 + (i % 2 ? 0.15 : -0.15), g);
      if (n !== g) changes++;
      g = n;
    }
    expect(changes).toBeLessThanOrEqual(2);
  });
});

describe('the picture on a phone', () => {
  it('is drawn sharply and with smooth edges in every quality', () => {
    for (const p of Object.values(GRAPHICS_PRESETS)) {
      expect(p.pixelRatioCap).toBeGreaterThanOrEqual(1.5);
      expect(p.postFX ? p.msaaSamples >= 4 : p.antialias).toBe(true);
    }
  });
  it('a strong phone starts on a better quality than a weak one', () => {
    expect(detectDefaultQuality(true, 412, 8, 'Adreno (TM) 740')).toBe('medium');
    expect(detectDefaultQuality(true, 412, 8, 'Adreno (TM) 610')).toBe('low');
    expect(detectDefaultQuality(true, 412, 8, 'Mali-G52 MC2')).toBe('low');
    expect(detectDefaultQuality(true, 412, 8, 'Mali-G710')).toBe('medium');
    expect(detectDefaultQuality(true, 390, 6, 'Apple GPU')).toBe('medium');
    expect(detectDefaultQuality(true, 412, 8)).toBe('low');
    expect(detectDefaultQuality(false, 1080, 8)).toBe('high');
  });
});
