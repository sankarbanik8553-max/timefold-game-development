import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { detailHeights } from '../src/environments/microDetail';
import { softenGlow } from '../src/effects/softGlow';

describe('surface detail and glow', () => {
  it('the detail picture is even: no patch darker or lighter than the rest, and it repeats without a seam', () => {
    const h = detailHeights(), N = Math.sqrt(h.length);
    const mean = h.reduce((a, b) => a + b, 0) / h.length;
    expect(mean).toBeGreaterThan(0.4); expect(mean).toBeLessThan(0.6);
    let edge = 0, inside = 0;
    for (let y = 0; y < N; y++) { edge += Math.abs(h[y * N] - h[y * N + N - 1]); inside += Math.abs(h[y * N + 200] - h[y * N + 199]); }
    expect(edge / N).toBeLessThan((inside / N) * 2);
  });
  it('holding the glow back reaches every lit material, once', () => {
    softenGlow(); softenGlow();
    for (const k of ['standard', 'physical', 'lambert', 'phong'] as const) expect(THREE.ShaderLib[k].fragmentShader.split('float shine').length - 1, k).toBe(1);
  });
});
