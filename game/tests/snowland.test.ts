import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeMaterials } from '../src/environments/materials';
import { buildSnowland, dressForSnow, icicles, mountainside, snowBed } from '../src/environments/snowland';
import { SnowTracks, snowTop } from '../src/effects/SnowTracks';
import { buildBlock, rng } from '../src/environments/props';
import { FROZEN_TIMELINE } from '../src/levels/data/frozenTimeline';
import { ASCENDING_FRONTIER } from '../src/levels/data/ascendingFrontier';

const whole = (a: ArrayLike<number>) => Array.from(a).every(Number.isFinite);

describe('the snow land', () => {
  it('beds of snow are sound: no broken corners, and flat enough to walk on', () => {
    for (const [w, d, t] of [[10, 9.9, 0.4], [1.8, 6, 0.17], [3.5, 6, 0.55], [0.6, 6, 0.17], [21.3, 9.9, 0.4]]) {
      const g = snowBed(w, d, t, 40, 0), p = g.attributes.position;
      expect(whole(p.array) && whole(g.attributes.normal.array), `${w}×${d}`).toBe(true);
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < w / 2 - 0.4 && Math.abs(p.getZ(i)) < 2.6 && p.getY(i) > -0.1) expect(Math.abs(p.getY(i))).toBeLessThan(0.08);
    }
    expect(whole(icicles(-4, 4, 0, 0, rng(3))!.geometry.attributes.position.array)).toBe(true);
  });
  it('no broken shape in either level', () => {
    const M = makeMaterials();
    dressForSnow(M);
    for (const L of [ASCENDING_FRONTIER, FROZEN_TIMELINE]) {
      const all = L.blocks.map((b, i) => [b.id ?? `${b.style}@${b.x} ${b.w}x${b.h}`, buildBlock(b, M, 1000 + i)] as const);
      for (const [name, g] of [...all, ['land', buildSnowland(L, M, rng(31), 1).group] as const]) g.traverse((o) => {
        const p = (o as THREE.Mesh).geometry?.attributes.position;
        if (p) expect(whole(p.array), `${L.number} ${name}`).toBe(true);
      });
    }
  });
  it('the mountain begins where the road ends, everywhere at a real height', () => {
    for (const L of [FROZEN_TIMELINE, ASCENDING_FRONTIER]) {
      const h = mountainside(L);
      for (let x = L.bounds.minX - 34; x < L.bounds.maxX + 34; x += 1.7) for (const z of [-4.6, -9, -20, -47]) expect(Number.isFinite(h(x, z)), `${x},${z}`).toBe(true);
      const g = L.blocks.find((b) => b.style === 'ground' && b.w > 10)!;
      expect(Math.abs(h(g.x, -4.7) - (g.y + g.h / 2))).toBeLessThan(0.5);
    }
  });
  it('a run leaves prints on lying snow, none in the air, and they fill up again', () => {
    const t = new SnowTracks(FROZEN_TIMELINE), who = {};
    let x = 2;
    for (let i = 0; i < 60; i++) { x += 6.2 / 60; t.walk(who, { x, feet: 0, z: 0, grounded: true }, 1 / 60); t.update(1 / 60); }
    const run = t.made;
    expect(run).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < 30; i++) { x += 0.1; t.walk(who, { x, feet: 3 - i / 10, z: 0, grounded: false }, 1 / 60); }
    expect(t.made).toBe(run);
    t.walk(who, { x, feet: 0, z: 0, grounded: true }, 1 / 60); // he lands: both feet
    expect(t.made).toBe(run + 2);
    const at = snowTop(FROZEN_TIMELINE);
    expect([at(5, 0), at(96, 0), at(121, 0)]).toEqual(['lies', 'loose', null]);
  });
});
