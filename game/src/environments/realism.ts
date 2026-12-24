import { microDetail } from './microDetail';
import * as THREE from 'three';
import type { Materials } from './materials';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Realism toolkit — procedural PBR surface sets (albedo + normal + roughness),
 * world-space UV baking and helpers. Everything is generated at load time from
 * seeded noise, so there are no texture downloads and nothing is "faked" as a
 * licensed asset. Authored/scanned texture sets can later replace these maps
 * one-for-one (see docs/ASSET_MANIFEST.md).
 */

// ------------------------------------------------------------------ noise
function lattice(seed: number, n: number): Float32Array {
  const a = new Float32Array(n * n);
  let s = seed >>> 0;
  for (let i = 0; i < a.length; i++) {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    a[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return a;
}

/** Tileable fractal value noise over u,v ∈ [0,1). */
class TileNoise {
  private layers: { n: number; v: Float32Array }[] = [];
  constructor(seed: number, basePeriod: number, octaves: number) {
    for (let o = 0; o < octaves; o++) {
      const n = basePeriod << o;
      this.layers.push({ n, v: lattice(seed + o * 101, n) });
    }
  }
  private sample(l: { n: number; v: Float32Array }, u: number, v: number): number {
    const x = u * l.n, y = v * l.n;
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const n = l.n;
    const x0 = ((xi % n) + n) % n, y0 = ((yi % n) + n) % n;
    const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const a = l.v[y0 * n + x0], b = l.v[y0 * n + x1], c = l.v[y1 * n + x0], d = l.v[y1 * n + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  fbm(u: number, v: number, gain = 0.5, maxOct = 99): number {
    let sum = 0, amp = 1, norm = 0;
    const count = Math.min(maxOct, this.layers.length);
    for (let o = 0; o < count; o++) {
      sum += this.sample(this.layers[o], u, v) * amp;
      norm += amp;
      amp *= gain;
    }
    return sum / norm;
  }
  ridged(u: number, v: number): number {
    let sum = 0, amp = 1, norm = 0;
    for (const l of this.layers) {
      sum += (1 - Math.abs(this.sample(l, u, v) * 2 - 1)) * amp;
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  }
}

// ------------------------------------------------------------------ surfaces
export type SurfaceKind = 'soil' | 'grass' | 'moss' | 'rock' | 'masonry' | 'bark' | 'leaf' | 'metal';

interface SurfaceSample { h: number; r: number; g: number; b: number; rough: number }
export interface SurfaceSet { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture; normalStrength: number }

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Per-kind surface function. Returns height (for normals), a near-white albedo
 * multiplier (the material colour supplies the hue, so era tints keep working)
 * and roughness.
 */
function surfaceFn(kind: SurfaceKind, seed: number): { fn: (u: number, v: number) => SurfaceSample; strength: number } {
  switch (kind) {
    case 'soil': {
      const n = new TileNoise(seed, 6, 6), p = new TileNoise(seed + 9, 24, 2);
      return {
        strength: 2.2,
        fn: (u, v) => {
          const base = n.fbm(u, v, 0.55);
          const peb = smooth(0.72, 0.8, p.fbm(u, v));
          const h = base * 0.7 + peb * 0.5;
          const l = 0.62 + base * 0.45 + peb * 0.18;
          return { h, r: l * 1.02, g: l, b: l * 0.95, rough: 0.92 - peb * 0.2 };
        },
      };
    }
    case 'grass':
    case 'moss': {
      const n = new TileNoise(seed, 4, 6), blades = new TileNoise(seed + 3, 48, 2), patch = new TileNoise(seed + 7, 3, 3);
      const moss = kind === 'moss';
      return {
        strength: moss ? 2.6 : 1.8,
        fn: (u, v) => {
          const b = blades.fbm(u, v);
          const big = patch.fbm(u, v);
          const h = n.fbm(u, v) * 0.5 + b * 0.6;
          const l = 0.6 + b * 0.38 + (n.fbm(u, v) - 0.5) * 0.25;
          const dry = smooth(0.55, 0.75, big) * (moss ? 0.25 : 0.5); // sun-dried patches → warmer
          return { h, r: l * (1 + dry * 0.55), g: l * (1 + dry * 0.12), b: l * (1 - dry * 0.35), rough: moss ? 0.7 : 0.85 };
        },
      };
    }
    case 'rock': {
      const n = new TileNoise(seed, 5, 6), c = new TileNoise(seed + 5, 4, 5);
      return {
        strength: 3.2,
        fn: (u, v) => {
          const base = n.fbm(u, v, 0.55);
          const crack = Math.pow(c.ridged(u, v), 6);
          const strata = Math.sin((v + base * 0.15) * Math.PI * 10) * 0.5 + 0.5;
          const h = base * 0.8 + strata * 0.12 - crack * 0.6;
          const l = 0.58 + base * 0.4 + strata * 0.06 - crack * 0.35;
          const lichen = smooth(0.66, 0.74, c.fbm(u + 0.37, v + 0.11));
          return { h, r: l * (1 - lichen * 0.1), g: l * (1 + lichen * 0.12), b: l * (1 - lichen * 0.2), rough: 0.88 - lichen * 0.1 };
        },
      };
    }
    case 'masonry': {
      // Chronari cut-stone blocks: 4 courses per tile, staggered joints, worn edges.
      const n = new TileNoise(seed, 6, 6), w = new TileNoise(seed + 11, 3, 4);
      const rows = 4, cols = 2;
      return {
        strength: 3.0,
        fn: (u, v) => {
          const row = Math.floor(v * rows);
          const fv = v * rows - row;
          const shift = (row % 2) * 0.5;
          const uu = u * cols + shift;
          const col = Math.floor(uu);
          const fu = uu - col;
          const wear = n.fbm(u, v);
          const edge = Math.min(fu, 1 - fu) * 2.2, edgeV = Math.min(fv, 1 - fv);
          const joint = smooth(0.0, 0.07 + wear * 0.05, Math.min(edge * 0.5, edgeV));
          const blockTint = ((row * 7 + ((col % cols) + cols) % cols * 13) % 5) / 5; // per-stone variation
          const h = joint * (0.75 + wear * 0.4);
          const grime = smooth(0.45, 0.8, w.fbm(u, v)) * 0.25;
          const l = (0.66 + blockTint * 0.14 + wear * 0.22 - grime) * (0.55 + joint * 0.45);
          return { h, r: l, g: l * 0.985, b: l * 0.955, rough: 0.8 + (1 - joint) * 0.15 };
        },
      };
    }
    case 'bark': {
      const n = new TileNoise(seed, 8, 5), g = new TileNoise(seed + 2, 4, 4);
      return {
        strength: 3.5,
        fn: (u, v) => {
          // grain runs along v: stretch the noise across u
          const ridge = 1 - Math.abs(Math.sin((u * 14 + g.fbm(u, v) * 3) * Math.PI));
          const h = ridge * 0.7 + n.fbm(u, v) * 0.4;
          const l = 0.45 + ridge * 0.45 + (n.fbm(u, v) - 0.5) * 0.3;
          return { h, r: l, g: l * 0.96, b: l * 0.9, rough: 0.95 };
        },
      };
    }
    case 'leaf': {
      const n = new TileNoise(seed, 16, 4), big = new TileNoise(seed + 4, 4, 3);
      return {
        strength: 2.8,
        fn: (u, v) => {
          const leaves = n.ridged(u, v);
          const clump = big.fbm(u, v);
          const h = leaves * 0.6 + clump * 0.5;
          const l = 0.45 + leaves * 0.5 + (clump - 0.5) * 0.3;
          return { h, r: l * (0.95 + clump * 0.1), g: l, b: l * 0.9, rough: 0.7 };
        },
      };
    }
    case 'metal': {
      const n = new TileNoise(seed, 3, 4), brush = new TileNoise(seed + 6, 64, 2);
      return {
        strength: 0.6,
        fn: (u, v) => {
          const b = brush.fbm(u * 0.02, v); // brushed streaks along u
          const tarnish = smooth(0.55, 0.85, n.fbm(u, v));
          const l = 0.85 + b * 0.15 - tarnish * 0.25;
          return { h: b * 0.3, r: l, g: l, b: l * 0.97, rough: 0.25 + b * 0.15 + tarnish * 0.35 };
        },
      };
    }
  }
}

function canvasTex(c: HTMLCanvasElement, srgb: boolean, aniso: number): THREE.Texture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export function makeSurface(kind: SurfaceKind, size: number, seed: number, aniso = 4): SurfaceSet {
  const { fn, strength } = surfaceFn(kind, seed);
  const N = size * size;
  const height = new Float32Array(N);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const albedoC = mk(), normalC = mk(), roughC = mk();
  const a = albedoC.getContext('2d')!.createImageData(size, size);
  const r = roughC.getContext('2d')!.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = fn(x / size, y / size);
      const i = y * size + x;
      height[i] = s.h;
      a.data[i * 4] = clamp01(s.r) * 255;
      a.data[i * 4 + 1] = clamp01(s.g) * 255;
      a.data[i * 4 + 2] = clamp01(s.b) * 255;
      a.data[i * 4 + 3] = 255;
      const rv = clamp01(s.rough) * 255;
      r.data[i * 4] = r.data[i * 4 + 1] = r.data[i * 4 + 2] = rv;
      r.data[i * 4 + 3] = 255;
    }
  }
  // Normal map from the height field (central differences, wrapping so it tiles).
  const nImg = normalC.getContext('2d')!.createImageData(size, size);
  const k = strength * (size / 256);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size, xr = (x + 1) % size;
      const yu = (y - 1 + size) % size, yd = (y + 1) % size;
      const dx = (height[y * size + xr] - height[y * size + xl]) * k;
      const dy = (height[yd * size + x] - height[yu * size + x]) * k;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      nImg.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      nImg.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      nImg.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      nImg.data[i + 3] = 255;
    }
  }
  albedoC.getContext('2d')!.putImageData(a, 0, 0);
  roughC.getContext('2d')!.putImageData(r, 0, 0);
  normalC.getContext('2d')!.putImageData(nImg, 0, 0);
  return {
    map: canvasTex(albedoC, true, aniso),
    normalMap: canvasTex(normalC, false, aniso),
    roughnessMap: canvasTex(roughC, false, aniso),
    normalStrength: 1,
  };
}

function applySet(m: THREE.MeshStandardMaterial, set: SurfaceSet, opts: { normal?: number; roughness?: number; brighten?: number } = {}) {
  m.map = set.map;
  m.normalMap = set.normalMap;
  m.normalScale.setScalar(opts.normal ?? 1);
  m.roughnessMap = set.roughnessMap;
  m.roughness = opts.roughness ?? 1;
  m.flatShading = false;
  if (opts.brighten) m.color.multiplyScalar(opts.brighten);
  m.needsUpdate = true;
}

/**
 * Upgrade the shared stylised materials to textured PBR. Browser only (uses
 * canvas); the headless simulation keeps the untextured materials.
 */
export function applySurfaceDetail(M: Materials, size: number, aniso: number): Record<SurfaceKind, SurfaceSet> {
  const sets = {
    soil: makeSurface('soil', size, 11, aniso),
    grass: makeSurface('grass', size, 21, aniso),
    moss: makeSurface('moss', size, 31, aniso),
    rock: makeSurface('rock', size, 41, aniso),
    masonry: makeSurface('masonry', size, 51, aniso),
    bark: makeSurface('bark', size, 61, aniso),
    leaf: makeSurface('leaf', Math.min(size, 256), 71, aniso),
    metal: makeSurface('metal', Math.min(size, 256), 81, aniso),
  } satisfies Record<SurfaceKind, SurfaceSet>;
  applySet(M.dirt, sets.soil, { brighten: 1.25 });
  applySet(M.dirtDark, sets.soil, { brighten: 1.25 });
  applySet(M.grass, sets.grass, { brighten: 1.2 });
  applySet(M.grassDark, sets.grass, { brighten: 1.2 });
  applySet(M.moss, sets.moss, { brighten: 1.2 });
  applySet(M.rock, sets.rock, { brighten: 1.2, normal: 1.2 });
  applySet(M.rockDark, sets.rock, { brighten: 1.2 });
  applySet(M.ruin, sets.masonry, { brighten: 1.2, normal: 1.1 });
  applySet(M.ruinPast, sets.masonry, { brighten: 1.12, normal: 0.8 });
  applySet(M.wood, sets.bark, { brighten: 1.3 });
  applySet(M.woodDark, sets.bark, { brighten: 1.3 });
  applySet(M.bark, sets.bark, { brighten: 1.35 });
  applySet(M.leaf, sets.leaf, { brighten: 1.2 });
  applySet(M.leafLight, sets.leaf, { brighten: 1.2 });
  applySet(M.gold, sets.metal, { normal: 0.4 });
  M.gold.metalness = 1;
  M.stem.flatShading = false;
  M.mushroomGlow.flatShading = false;
  M.chronariGlow.flatShading = false;
  for (const m of [M.stem, M.mushroomGlow, M.chronariGlow]) m.needsUpdate = true;
  return sets;
}

/**
 * Phones: the photographed stone, earth and wood are lit by the plain formula instead of the full
 * one with reflections. They have no shine to lose, and it costs about half. Metal keeps its shine.
 */
export function simplerLight(M: Materials, scan: Partial<Record<keyof Materials, readonly [string, number]>>): void {
  for (const [key, entry] of Object.entries(scan)) {
    if (entry[0] === 'metal') continue;
    const old = M[key as keyof Materials] as THREE.MeshStandardMaterial;
    const m = new THREE.MeshLambertMaterial({ color: old.color, side: old.side });
    (M as unknown as Record<string, THREE.Material>)[key] = m;
    old.dispose();
  }
}

/** The scans are stored with this mean brightness (linear); the material's colour gives the real one. */
const SCAN_MEAN = 0.42;

/**
 * Dress the shared materials in the region's photographed surfaces. `plain` leaves out the
 * roughness maps (small phones: one texture lookup fewer on every pixel).
 */
export function applyScans(M: Materials, scan: Partial<Record<keyof Materials, readonly [string, number]>>, sets: ReadonlyMap<string, SurfaceSet>, plain: boolean): void {
  for (const [key, entry] of Object.entries(scan)) {
    const m = M[key as keyof Materials] as THREE.MeshStandardMaterial;
    const set = sets.get(entry[0]);
    if (!set) continue;
    m.map = set.map;
    m.normalMap = set.normalMap;
    m.normalScale.setScalar(entry[0] === 'metal' ? 0.6 : 1.15);
    m.roughnessMap = plain ? null : set.roughnessMap;
    m.roughness = plain ? 0.88 : 1;
    m.metalness = 0;
    m.flatShading = false;
    m.color.set(entry[1]).multiplyScalar(1 / SCAN_MEAN);
    if (entry[0] === 'metal') { m.metalness = 0.75; m.roughness = plain ? 0.5 : 0.75; }
    if (key === 'grass') groundVariation(m);
    microDetail(m, entry[0] === 'metal' ? { scale: 5, relief: 0.25, tone: 0.3 } : entry[0] === 'bark' || entry[0] === 'wood' ? { scale: 4, relief: 0.5, tone: 0.45 } : { scale: 5, relief: 0.6, tone: 0.55 });
    m.needsUpdate = true;
  }
  M.stem.flatShading = M.mushroomGlow.flatShading = false;
}

/** Large soft patches of light and dark across the ground, so the repeat of the photograph never shows. */
function groundVariation(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float patchy = texture2D(map, vMapUv.yx * 0.083 + 0.31).g;
      diffuseColor.rgb *= 0.68 + 0.76 * patchy;`);
  };
  m.customProgramCacheKey = () => 'ground-variation';
}

/** Whether a mesh wears one of the photographed surfaces (and so needs them at their real size). */
export function wearsScan(sets: ReadonlyMap<string, SurfaceSet>): (m: THREE.Mesh) => boolean {
  const maps = new Set([...sets.values()].map((s) => s.map));
  return (m) => !Array.isArray(m.material) && maps.has((m.material as THREE.MeshStandardMaterial).map!);
}

// ------------------------------------------------------------------ world UVs
/**
 * Replace each mesh's UVs with world-space planar projections (dominant axis
 * per triangle) so textures keep a constant physical scale on blocks of any
 * size — no stretching on a 46 m deep terrain slab. Pure geometry math, runs
 * headless too. `metersPerTile` = world size of one texture repeat.
 */
export function bakeWorldUVs(root: THREE.Object3D, metersPerTile = 2, only: (m: THREE.Mesh) => boolean = () => true): void {
  root.updateMatrixWorld(true);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const inv = 1 / metersPerTile;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || mesh.userData.keepUV || !only(mesh)) return;
    let geo = mesh.geometry as THREE.BufferGeometry;
    if (geo.index) {
      const ni = geo.toNonIndexed();
      geo.dispose();
      geo = ni;
      mesh.geometry = ni;
    }
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    const w = mesh.matrixWorld;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i).applyMatrix4(w);
      b.fromBufferAttribute(pos, i + 1).applyMatrix4(w);
      c.fromBufferAttribute(pos, i + 2).applyMatrix4(w);
      n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      for (let k = 0; k < 3; k++) {
        const p = k === 0 ? a : k === 1 ? b : c;
        let u: number, v: number;
        if (ay >= ax && ay >= az) { u = p.x; v = p.z; }
        else if (ax >= az) { u = p.z; v = p.y; }
        else { u = p.x; v = p.y; }
        uv[(i + k) * 2] = u * inv;
        uv[(i + k) * 2 + 1] = v * inv;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  });
}

/**
 * Join the still meshes under `root` that share a material into one, so a block of thirty stones
 * is drawn in one go instead of thirty. Children marked `noEcho` stay apart from the others.
 */
export function mergeByMaterial(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const groups = new Map<string, THREE.Mesh[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.children.length) return;
    const k = `${m.material.uuid}|${m.userData.noEcho ? 1 : 0}|${m.castShadow ? 1 : 0}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(m);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      const g = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'uv']) if (src.getAttribute(n)) g.setAttribute(n, src.getAttribute(n).clone());
      return g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    });
    const geo = mergeGeometries(parts);
    if (!geo) continue;
    const first = list[0];
    const joined = new THREE.Mesh(geo, first.material);
    joined.castShadow = first.castShadow;
    joined.receiveShadow = first.receiveShadow;
    if (first.userData.noEcho) joined.userData.noEcho = true;
    for (const m of list) m.removeFromParent();
    root.add(joined);
  }
}

// ------------------------------------------------------------------ geometry helpers
/** Organic blob for tree canopies: subdivided icosahedron with layered noise displacement. */
export function canopyGeometry(detail: number, seed: number): THREE.BufferGeometry {
  // Polyhedra are non-indexed; weld vertices so normals come out smooth.
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute('uv');
  raw.deleteAttribute('normal');
  const g = mergeVertices(raw, 1e-4);
  raw.dispose();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const s = seed * 1.37;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = 1
      + Math.sin(v.x * 3.1 + s) * Math.cos(v.z * 2.7 + s) * 0.14
      + Math.sin(v.y * 5.3 + v.x * 4.1 + s * 2) * 0.07
      + Math.sin(v.z * 9.7 + v.y * 8.3) * 0.035;
    v.multiplyScalar(d);
    if (v.y < -0.3) v.y = -0.3 + (v.y + 0.3) * 0.4; // flatter underside
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  // spherical-ish UVs for the leaf texture (seams are hidden inside the foliage mass)
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (Math.atan2(pos.getZ(i), pos.getX(i)) / (Math.PI * 2) + 0.5) * 4;
    uv[i * 2 + 1] = pos.getY(i) * 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Tapered tree trunk with a flared root base. UVs repeat along the bark. */
export function trunkGeometry(radial: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.45, 0.8, 1, radial, 6, false);
  g.translate(0, 0.5, 0);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const flare = 1 + Math.max(0, 0.12 - y) * 5; // roots flare out at the base
    const ang = Math.atan2(pos.getZ(i), pos.getX(i));
    const buttress = 1 + Math.max(0, 0.15 - y) * 2.5 * Math.max(0, Math.sin(ang * 5));
    pos.setX(i, pos.getX(i) * flare * buttress);
    pos.setZ(i, pos.getZ(i) * flare * buttress);
  }
  g.computeVertexNormals();
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 6);
  return g;
}
