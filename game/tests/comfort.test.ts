import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Comfort, COMFORT_STEPS, firstComfort, loadComfort, saveComfort } from '../src/core/Comfort';
import { freeze, warmUp } from '../src/core/warmUp';
import { glowLight, setLite } from '../src/effects/glowLight';
import { foliageMaterial } from '../src/environments/foliage';

/** Keeping the game smooth on phones: see docs/PERFORMANCE.md. */
const run = (c: Comfort, fps: number, seconds: number, watching = true) => {
  const taken: string[] = [];
  for (let t = 0; t < seconds; t += 1 / fps) { const s = c.frame(1 / fps, watching); if (s) taken.push(s); }
  return taken;
};

describe('Comfort', () => {
  it('leaves a smooth game alone', () => {
    expect(run(new Comfort(), 60, 60)).toEqual([]);
    expect(run(new Comfort(), 52, 60)).toEqual([]);
  });
  it('helps a phone that runs at 35 frames a second, within a few seconds, cheapest losses first', () => {
    const c = new Comfort();
    expect(run(c, 35, 5)[0]).toBe('effects');
    expect(run(c, 35, 40)).toEqual(COMFORT_STEPS.slice(1));
    expect(run(c, 20, 40)).toEqual([]); // nothing left to take
  });
  it('one hitch is not a slow game, and menus are not judged', () => {
    const c = new Comfort();
    run(c, 60, 5);
    c.frame(0.4, true);
    expect(run(c, 60, 10)).toEqual([]);
    expect(run(new Comfort(), 20, 30, false)).toEqual([]);
  });
  it('starts light on weak phones and earns a richer picture for the next level', () => {
    expect([firstComfort('low', true), firstComfort('medium', true), firstComfort('high', false)]).toEqual([5, 1, 0]);
    const c = new Comfort(4);
    expect(run(c, 60, 20)).toEqual([]);
    expect(c.proven).toBe(false);
    run(c, 60, 15);
    expect(c.proven).toBe(true);
    expect(c.level).toBe(4); // nothing changes in the middle of this level
  });
  it('never goes back to a picture that was too heavy', () => {
    const c = new Comfort(3);
    run(c, 30, 4.5);
    expect(c.level).toBe(4);
    const next = new Comfort(c.level, c.floor);
    run(next, 60, 60);
    expect(next.proven).toBe(false);
  });
  it('is remembered for the same quality only', () => {
    const box = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v) };
    expect(loadComfort('low', 4)).toEqual([4, 0]);
    saveComfort('low', 3, 2);
    expect(loadComfort('low', 4)).toEqual([3, 2]);
    expect(loadComfort('high')).toEqual([0, 0]);
    box.set('timefold.comfort', 'low:nonsense');
    expect(loadComfort('low', 4)).toEqual([4, 0]);
    delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('Warm-up', () => {
  it('shows everything while drawing, in both forms of a fading material, and puts it all back', () => {
    const scene = new THREE.Scene();
    const hidden = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial();
    mat.userData.fades = true;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    const inner = new THREE.PointLight(), outer = new THREE.PointLight();
    hidden.visible = false;
    hidden.add(mesh, inner);
    scene.add(hidden, outer);
    const seen: unknown[] = [];
    warmUp(scene, () => seen.push([hidden.visible, mesh.frustumCulled, mat.transparent, inner.layers.mask, outer.layers.mask]));
    // a light that is off in play must not count here, or every program would be the wrong one
    expect(seen).toEqual([[true, false, false, 0, 1], [true, false, true, 0, 1], [true, false, false, 0, 1]]);
    expect([hidden.visible, mesh.frustumCulled, mat.transparent, inner.layers.mask]).toEqual([false, true, false, 1]);
  });
  it('a frozen object keeps its place', () => {
    const g = new THREE.Group(), m = new THREE.Mesh();
    g.position.set(3, 0, 0);
    m.position.y = 2;
    g.add(m);
    freeze(g);
    new THREE.Scene().add(g).updateMatrixWorld(true);
    expect(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld).toArray()).toEqual([3, 2, 0]);
  });
});

describe('Lite drawing', () => {
  afterEach(() => setLite(false));
  it('on weak phones glow lights do not shine and leaves use the cheap light', () => {
    const o = { map: new THREE.Texture(), color: new THREE.Color(), tiles: [1, 1] as [number, number], time: { value: 0 }, sway: 0, light: 'turf' as const };
    expect(glowLight(0xffffff, 1, 1).layers.mask).toBe(1);
    expect((foliageMaterial(o) as THREE.MeshStandardMaterial).isMeshStandardMaterial).toBe(true);
    setLite(true);
    expect(glowLight(0xffffff, 1, 1).layers.mask).toBe(0);
    expect((foliageMaterial(o) as THREE.MeshLambertMaterial).isMeshLambertMaterial).toBe(true);
  });
});
