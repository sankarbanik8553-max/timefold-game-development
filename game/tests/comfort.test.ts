import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Comfort, COMFORT_STEPS, FINE_STEP, FINEST_LOSS, firstComfort, loadComfort, saveComfort } from '../src/core/Comfort';
import { calmMaterials, freeze, warmUp } from '../src/core/warmUp';
import { TemporalObject } from '../src/time/TemporalObject';
import { shadowAxes } from '../src/environments/AncientForest';
import { glowLight, setLite } from '../src/effects/glowLight';
import { foliageMaterial } from '../src/environments/foliage';

/** Keeping the game smooth on phones: see docs/PERFORMANCE.md. */
const run = (c: Comfort, fps: number, seconds: number, watching = true) => {
  const taken: number[] = [];
  for (let t = 0; t < seconds; t += 1 / fps) if (c.frame(1 / fps, watching)) taken.push(c.fine);
  return taken;
};

describe('Comfort', () => {
  it('leaves a smooth game alone', () => {
    expect(run(new Comfort(), 60, 60)).toEqual([]);
    expect(run(new Comfort(), 52, 60)).toEqual([]);
  });
  it('a slow phone gets a slightly coarser picture, step by small step, and nothing disappears while he runs', () => {
    const c = new Comfort();
    const steps = run(c, 35, 60);
    [1, ...steps].reduce((a, b) => { expect(a - b).toBeLessThanOrEqual(FINE_STEP + 1e-9); return b; });
    expect(steps.at(-1)).toBeCloseTo(FINEST_LOSS);
    // the lighter picture is for the next level, and only one step of it
    expect(c.level).toBe(1);
  });
  it('one hitch is not a slow game, and menus are not judged', () => {
    const c = new Comfort();
    run(c, 60, 5);
    c.frame(0.4, true);
    expect(run(c, 60, 10)).toEqual([]);
    expect(run(new Comfort(), 20, 30, false)).toEqual([]);
  });
  it('behind the loading screen every step can be taken, cheapest losses first', () => {
    const c = new Comfort();
    expect(COMFORT_STEPS.map(() => c.heavier())).toEqual([...COMFORT_STEPS]);
    expect(c.heavier()).toBeNull();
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
    c.heavier();
    expect(c.level).toBe(4);
    const next = new Comfort(c.level, c.floor);
    run(next, 60, 60);
    expect(next.proven).toBe(false);
  });
  it('is remembered for the same quality only', () => {
    const box = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v) };
    expect(loadComfort('low', 4)).toEqual([4, 0, 1]);
    saveComfort('low', 3, 2, 0.86);
    expect(loadComfort('low', 4)).toEqual([3, 2, 0.86]);
    expect(loadComfort('high')).toEqual([0, 0, 1]);
    box.set('timefold.comfort', 'low:nonsense');
    expect(loadComfort('low', 4)).toEqual([4, 0, 1]);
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

describe('A calm picture', () => {
  it('a thing of one age comes and goes without changing its program, and keeps its fine detail', () => {
    const mat = new THREE.MeshStandardMaterial();
    let detail = 0;
    mat.onBeforeCompile = () => { detail++; };
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), mat);
    mesh.castShadow = true;
    const t = new TemporalObject('past', null, null, mesh, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.4 }));
    const own = mesh.material as THREE.MeshStandardMaterial;
    const sh = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
    own.onBeforeCompile(sh as never, null as never);
    expect(detail).toBe(1);
    t.setEra('present', true);
    expect([t.group.visible, t.echo.visible, sh.uniforms.uHere.value]).toEqual([false, true, 0]);
    const version = own.version;
    t.setEra('past');
    let last = 0;
    for (let i = 0; i < 60; i++) {
      t.update(1 / 60);
      const v = sh.uniforms.uHere.value;
      expect(v - last).toBeGreaterThanOrEqual(0);
      expect(v - last).toBeLessThan(0.06); // no jumps
      expect([own.transparent, own.depthWrite, own.opacity]).toEqual([false, true, 1]);
      last = v;
    }
    expect([last, t.echo.visible, own.version]).toEqual([1, false, version]);
  });
  it('shadow edges keep to the grid of the sun that really shines', () => {
    for (const sun of [new THREE.Vector3(-10, 15, 7), new THREE.Vector3(-14, 9.5, 5.5)]) {
      const cam = new THREE.OrthographicCamera();
      cam.position.copy(sun);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld();
      const [right, up] = shadowAxes(sun);
      expect(right.distanceTo(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0))).toBeLessThan(1e-6);
      expect(up.distanceTo(new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1))).toBeLessThan(1e-6);
    }
  });
  it('a crowd gets a twin of a shared material, which still follows its colour', () => {
    const m = new THREE.MeshStandardMaterial(), glass = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide });
    const one = new THREE.Mesh(new THREE.BoxGeometry(), m), crowd = new THREE.InstancedMesh(one.geometry, m, 2), pane = new THREE.Mesh(one.geometry, glass);
    calmMaterials(new THREE.Group().add(one, crowd, pane));
    expect(one.material).toBe(m);
    expect(crowd.material).not.toBe(m);
    m.color.set(0xff0000);
    m.roughness = 0.2;
    expect([(crowd.material as THREE.MeshStandardMaterial).color.getHex(), (crowd.material as THREE.MeshStandardMaterial).roughness]).toEqual([0xff0000, 0.2]);
    expect(glass.forceSinglePass).toBe(true);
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
