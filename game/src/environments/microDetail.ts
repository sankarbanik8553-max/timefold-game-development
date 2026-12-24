import * as THREE from 'three';
import { lite } from '../effects/glowLight';

/**
 * Micro detail. A photographed surface looks real from a few metres and soft from close by. This
 * lays one small tiling picture of grain, pits and hairline cracks over it: fine relief for the
 * light to catch, small colour changes, and dull and shiny spots. It fades out with distance, so it
 * never flickers. One texture for the whole game, made at load; the light picture for weak phones skips it.
 */
const SIZE = 512;
let texture: THREE.DataTexture | null = null;

/** Repeating noise: `cells` across the tile. */
function layer(cells: number, seed: number): (x: number, y: number) => number {
  const v = new Float32Array(cells * cells);
  let s = seed;
  for (let i = 0; i < v.length; i++) { s = (s * 16807) % 2147483647; v[i] = s / 2147483647; }
  return (x, y) => {
    const fx = (x / SIZE) * cells, fy = (y / SIZE) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
    let u = fx - ix, w = fy - iy;
    u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
    const at = (a: number, b: number) => v[((b + cells) % cells) * cells + ((a + cells) % cells)];
    return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - w) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * w;
  };
}

/** Height field 0..1, tiling: rough grain, pits and cracks. Exported for the test. */
export function detailHeights(): Float32Array {
  const a = layer(9, 11), b = layer(23, 37), c = layer(61, 71), d = layer(151, 97), e = layer(256, 131), crack = layer(7, 53), wander = layer(13, 19);
  const h = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const grain = a(x, y) * 0.22 + b(x, y) * 0.24 + c(x, y) * 0.24 + d(x, y) * 0.18 + e(x, y) * 0.12;
    const line = Math.abs(crack(x + wander(x, y) * 34, y + wander(y, x) * 34) - 0.5);
    const pit = Math.max(0, c(y, x) - 0.72) * 1.6;
    h[y * SIZE + x] = Math.min(1, Math.max(0, (grain - 0.5) * 2.2 + 0.56 - Math.max(0, 0.022 - line) * 11 - pit * 0.5));
  }
  return h;
}

function detailTexture(): THREE.DataTexture {
  if (texture) return texture;
  const h = detailHeights(), px = new Uint8Array(SIZE * SIZE * 4), at = (x: number, y: number) => h[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const o = (y * SIZE + x) * 4, nx = (at(x - 1, y) - at(x + 1, y)) * 3.4, ny = (at(x, y - 1) - at(x, y + 1)) * 3.4;
    px[o] = Math.min(255, Math.max(0, 128 + nx * 127)); px[o + 1] = Math.min(255, Math.max(0, 128 + ny * 127)); px[o + 2] = at(x, y) * 255; px[o + 3] = 255;
  }
  texture = new THREE.DataTexture(px, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export interface Micro {
  /** Tiles of detail per tile of the material's own picture. */
  scale: number;
  /** Relief, 0..1. */
  relief?: number;
  /** Colour change, 0..1. */
  tone?: number;
  /** Fades out between here and three times this distance, metres. */
  near?: number;
  /** A photographed surface laid over it as well (skins stretched over a whole boulder are soft from close by), and its tiles. */
  photo?: { map: THREE.Texture; scale: number };
}

const done = new WeakSet<THREE.Material>();
/** Give a photographed material its close-up detail. Must have a colour picture; call before it is first drawn. */
export function microDetail(m: THREE.Material, o: Micro): void {
  const std = m as THREE.MeshStandardMaterial;
  if (lite() || typeof document === 'undefined' || !std.isMeshStandardMaterial || !std.map || done.has(m)) return;
  done.add(m);
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  const photo = o.photo;
  const n = (v: number) => v.toFixed(3), near = o.near ?? 6;
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    sh.uniforms.tMicro = { value: detailTexture() };
    if (photo) sh.uniforms.tPhoto = { value: photo.map };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tMicro;' + (photo ? '\nuniform sampler2D tPhoto;' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        float microNear = 1.0 - smoothstep(${n(near)}, ${n(near * 3)}, length(vViewPosition));
        vec3 micro = vec3(0.5);
        if (microNear > 0.0) {
          vec3 m1 = texture2D(tMicro, vMapUv * ${n(o.scale)}).xyz, m2 = texture2D(tMicro, vMapUv.yx * ${n(o.scale * 3.7)} + 0.37).xyz;
          micro = mix(vec3(0.5), m1 * 0.6 + m2 * 0.4, microNear);
        }
        diffuseColor.rgb *= 1.0 + (micro.z - 0.5) * ${n((o.tone ?? 0.5) * 2)};
        ${photo ? `diffuseColor.rgb *= clamp(texture2D(tPhoto, vMapUv * ${n(photo.scale)}).rgb / (textureLod(tPhoto, vec2(0.5), 9.0).rgb + 0.02), 0.25, 2.2);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (0.5 - micro.z) * 0.5, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + vec3(micro.xy * 2.0 - 1.0, 0.0) * ${n(o.relief ?? 0.6)});`);
  };
  m.customProgramCacheKey = () => `${key}|micro${n(o.scale)},${n(o.relief ?? 0.6)},${n(o.tone ?? 0.5)},${n(near)},${photo ? photo.scale : 0}`;
}
