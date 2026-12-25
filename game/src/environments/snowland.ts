import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lite } from '../effects/glowLight';
import type { LevelDef } from '../levels/LevelData';
import { landAt, RAVINE } from './footing';
import type { Materials } from './materials';
import { bakeWorldUVs } from './realism';
import { scenery, type ScanModel } from './scenery';

/**
 * The snow land of the Temporal Peaks: drifts with soft edges, a mountainside behind the road,
 * snow on everything that faces the sky, scanned cliffs, snowed-in firs and icicles.
 */

// ------------------------------------------------------------------ noise (the same on every load)
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  let u = x - ix, v = y - iy;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
}
const fbm = (x: number, y: number, n = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += noise(x, y) * a; t += a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s / t; };
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ snow on a material
export interface Cover {
  /** Snow lies where the surface faces up more than this (−1: everywhere). */
  from: number;
  to: number;
}
const covered = new WeakSet<THREE.Material>();

/** Snow lies on whatever faces the sky; ripples, blue depth and a little glitter included. */
export function snowCover(m: THREE.Material, c: Cover): void {
  if (covered.has(m)) return;
  covered.add(m);
  m.userData.snow = { ...c };
  const ripple = scenery()?.surfaces.get('snow')?.normalMap;
  const std = (m as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;
  // weak phones go without the finest relief and the glitter: every pixel of snow pays for them
  const fine = !lite();
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  const f = (v: number) => v.toFixed(3);
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    if (ripple) sh.uniforms.tRipple = { value: ripple };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 snowP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          snowP = instanceMatrix * snowP;
        #endif
        vSnowP = (modelMatrix * snowP).xyz;`);
    // (the soft glow of all materials has already rewritten the emissive part, so this goes in before it)
    const hook = std ? '#include <clearcoat_normal_fragment_maps>' : '#include <normal_fragment_maps>';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSnowP;
        ${ripple ? 'uniform sampler2D tRipple;' : ''}
        float snowH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(snowH(i), snowH(i + vec2(1.0, 0.0)), f.x), mix(snowH(i + vec2(0.0, 1.0)), snowH(i + 1.0), f.x), f.y); }`)
      .replace(hook, `${hook}
        {
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec2 flat2 = abs(wn.y) > 0.5 ? vSnowP.xz : vec2(vSnowP.x + vSnowP.z, vSnowP.y);
          ${ripple ? 'vec2 rip = (texture2D(tRipple, flat2 * 0.19).xy - 0.5) * 1.5;' : ''}
          // where the snow thins out: from noise, or on weak phones from the ripples that are read anyway
          ${fine || !ripple ? 'float broad = snowN(vSnowP.xz * 0.31 + vSnowP.y * 0.4), fine = snowN(vSnowP.xz * 2.7 + vSnowP.y * 2.1);'
            : 'float broad = clamp(0.5 + rip.y, 0.0, 1.0), fine = clamp(0.5 + rip.x * 1.4, 0.0, 1.0);'}
          float cover = smoothstep(${f(c.from)}, ${f(c.to)}, wn.y + (broad - 0.5) * 0.3 + (fine - 0.5) * 0.22);
          if (cover > 0.0) {
            ${ripple ? `rip += (texture2D(tRipple, flat2.yx * 0.67 + 0.37).xy - 0.5) * 0.9;
            vec3 sn = normalize(wn + vec3(rip.x, 0.0, rip.y) * 0.95);` : 'vec3 sn = wn;'}
            ${fine ? `// sastrugi: long low ridges the wind has cut, and the hollows between them
            if (wn.y > 0.5) {
              vec2 w = vec2(vSnowP.x * 0.62 + vSnowP.z * 0.3, vSnowP.z * 1.9 - vSnowP.x * 0.25);
              float h0 = snowN(w) + 0.45 * snowN(w * 2.3 + 4.0), hx = snowN(w + vec2(0.14, 0.0)) + 0.45 * snowN((w + vec2(0.14, 0.0)) * 2.3 + 4.0), hz = snowN(w + vec2(0.0, 0.14)) + 0.45 * snowN((w + vec2(0.0, 0.14)) * 2.3 + 4.0);
              sn = normalize(sn + vec3(h0 - hx, 0.0, (h0 - hz) * 1.6) * 0.8);
            }` : ''}
            normal = normalize(mix(normal, (viewMatrix * vec4(sn, 0.0)).xyz, cover));
            // clean snow: nearly white, a breath of blue in the hollows
            vec3 snow = mix(vec3(0.70, 0.78, 0.88), vec3(0.89, 0.91, 0.93), smoothstep(0.15, 0.75, broad * 0.6 + sn.y * 0.45 ));
            diffuseColor.rgb = mix(diffuseColor.rgb, snow, cover);
            ${std ? 'roughnessFactor = mix(roughnessFactor, 0.82, cover); metalnessFactor *= 1.0 - cover;' : ''}
            // light that went into the snow and comes out blue
            totalEmissiveRadiance += vec3(0.010, 0.022, 0.040) * cover;
            ${fine ? `// single crystals flash as he walks by
            // only where a crystal is larger than a point of the screen: smaller ones flicker as he runs
            vec2 wide = fwidth(flat2 * 26.0);
            float seen = 1.0 - smoothstep(0.35, 0.7, max(wide.x, wide.y));
            if (seen > 0.0) {
              vec2 cell = floor(flat2 * 26.0);
              float g = snowH(cell);
              vec3 vd = normalize(vViewPosition);
              float flash = step(0.988, g) * pow(max(0.0, sin(g * 917.0 + (vd.x + vd.y) * 24.0)), 10.0);
              totalEmissiveRadiance += vec3(0.75, 0.85, 1.0) * flash * cover * seen * smoothstep(0.42, 0.2, length(fract(flat2 * 26.0) - 0.5)) * 0.4;
            }` : ''}
          }
        }`);
  };
  m.customProgramCacheKey = () => `${key}|snow${f(c.from)},${f(c.to)},${ripple ? 1 : 0}${fine ? 1 : 0}`;
  m.needsUpdate = true;
}

/** A copied material forgets its shader: put the snow back on it. */
export function snowAgain(m: THREE.Material): void {
  const c = m.userData.snow as Cover | undefined;
  if (c) snowCover(m, c);
}

/** Snow on the stone, wood and rock of the region. */
export function dressForSnow(M: Materials): void {
  for (const m of [M.grass, M.grassDark, M.moss]) snowCover(m, { from: -3, to: -2 });
  for (const m of [M.rock, M.rockDark, M.dirt, M.dirtDark]) snowCover(m, { from: 0.42, to: 0.68 });
  for (const m of [M.ruin, M.ruinPast, M.wood, M.woodDark, M.bark]) snowCover(m, { from: 0.62, to: 0.86 });
  const kit = scenery();
  for (const n of ['rock0', 'stone0', 'cliff0', 'cliff1', 'cliff2', 'boulder0'] as ScanModel[]) {
    const s = kit?.model(n);
    if (s) snowCover(s.mat, { from: 0.38, to: 0.62 });
  }
}

export const snowy = (M: Materials): boolean => Boolean(M.grass.userData.snow);

// ------------------------------------------------------------------ a bed of snow
/** Stations along an edge of length `w`: close together where it bends, a metre apart between. */
function stations(w: number, bend: number, step: number): number[] {
  const half = w / 2, out: number[] = [], b = Math.min(bend, half * 0.8);
  for (const k of [0, 0.12, 0.34, 0.66, 1]) out.push(-half + b * k);
  const n = Math.max(1, Math.round((w - 2 * b) / step));
  for (let i = 1; i < n; i++) out.push(-half + b + ((w - 2 * b) * i) / n);
  for (const k of [1, 0.66, 0.34, 0.12, 0]) out.push(half - b * k);
  return out;
}

/**
 * A bed of snow `w` × `d`, its top at y = 0: rounded, hanging a little over every edge, thicker here
 * and thinner there. (wx, wz): where it will lie, so that neighbouring beds do not look alike.
 */
/** The gentle ups and downs of lying snow at a place in the world. */
export const snowSwell = (x: number, z: number): number => (fbm(x * 0.7, z * 0.7, 3) - 0.4) * 0.07;

export function snowBed(w: number, d: number, thick: number, wx: number, wz: number, step = 1): THREE.BufferGeometry {
  const xs = stations(w, 0.34, step), zs = stations(d, 0.34, step), nx = xs.length, nz = zs.length;
  const pos: number[] = [], idx: number[] = [];
  const bend = (q: number, half: number) => { const t = Math.max(0, 1 - (half - Math.abs(q)) / 0.34); return 1 - Math.sqrt(Math.max(0, 1 - t * t)); };
  for (const z of zs) for (const x of xs) {
    const px = x + wx, pz = z + wz, ex = bend(x, w / 2), ez = bend(z, d / 2), e = Math.min(1, Math.hypot(ex, ez));
    const swell = snowSwell(px, pz);
    const out = 1 + (fbm(px * 0.9 + 9, pz * 0.9, 2) - 0.5) * 0.02;
    pos.push(x * out, swell * (1 - e) - e * thick * 0.55, z + (Math.abs(z) > d / 2 - 0.05 ? Math.sign(z) * (fbm(px * 0.8, 3, 3) - 0.35) * 0.26 : 0));
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  // the hanging edge: down and back under
  const ring: number[] = [];
  for (let i = 0; i < nx; i++) ring.push(i);
  for (let j = 1; j < nz; j++) ring.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0; i--) ring.push((nz - 1) * nx + i);
  for (let j = nz - 2; j > 0; j--) ring.push(j * nx);
  let last = ring;
  for (const [down, inward] of [[0.82, 0.02], [1, 0.12], [0.96, 0.4]] as const) {
    const next = ring.map((v) => {
      const x = pos[v * 3], z = pos[v * 3 + 2], sag = 0.55 + 0.95 * fbm((x + wx) * 1.3 + 5, (z + wz) * 1.3, 3);
      pos.push(x - Math.sign(x) * (Math.abs(x) > w / 2 - 0.3 ? inward : 0), -thick * down * sag, z - Math.sign(z) * (Math.abs(z) > d / 2 - 0.3 ? inward : 0));
      return pos.length / 3 - 1;
    });
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length;
      idx.push(last[i], last[j], next[i], last[j], next[j], next[i]);
    }
    last = next;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function snowBedMesh(w: number, d: number, thick: number, M: Materials, y: number, z: number, wx: number, step = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(snowBed(w, d, thick, wx, z, step), M.grass);
  mesh.position.set(0, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

// ------------------------------------------------------------------ icicles
let icicle: THREE.BufferGeometry | null = null;
let iceMat: THREE.MeshStandardMaterial | null = null;
export function iceMaterial(): THREE.MeshStandardMaterial {
  return iceMat ??= new THREE.MeshStandardMaterial({ color: 0xc4deee, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.72, envMapIntensity: 1.6 });
}
/** A row of icicles under an edge from x0 to x1, in groups. */
export function icicles(x0: number, x1: number, y: number, z: number, r: () => number): THREE.Mesh | null {
  icicle ??= (() => {
    const pts = [[0.0, -1], [0.1, -0.82], [0.2, -0.6], [0.42, -0.3], [0.75, -0.08], [1, 0.05]].map(([a, b]) => new THREE.Vector2(a, b));
    return new THREE.LatheGeometry(pts, 6);
  })();
  const parts: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let x = x0 + r() * 1.5; x < x1; x += 1.2 + r() * 3.6) {
    const n = 2 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      const at = x + i * (0.07 + r() * 0.1), len = 0.1 + r() ** 2 * 0.55;
      if (at < x1) parts.push(icicle.clone().applyMatrix4(m.compose(new THREE.Vector3(at, y, z + (r() - 0.5) * 0.08), q, new THREE.Vector3(0.02 + len * 0.045, len, 0.02 + len * 0.045))));
    }
  }
  if (!parts.length) return null;
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, iceMaterial());
  mesh.userData.keepUV = mesh.userData.noEcho = true;
  return mesh;
}

// ------------------------------------------------------------------ the mountainside
export const TERRAIN_FROM = -4.6;
const TERRAIN_TO = -47;

/** Height of the land behind the road at (x, z). */
export function mountainside(level: LevelDef): (x: number, z: number) => number {
  const x0 = level.bounds.minX - 45, x1 = level.bounds.maxX + 45, dx = 0.5, n = Math.ceil((x1 - x0) / dx) + 1;
  const raw = new Float32Array(n);
  let first = 0, last = 0;
  { let seen = false; for (let i = 0; i < n; i++) { const l = landAt(level, x0 + i * dx, 0); raw[i] = l ?? RAVINE; if (l !== null && l > RAVINE + 3) { if (!seen) { first = i; seen = true; } last = i; } } }
  for (let i = 0; i < first; i++) raw[i] = raw[first];
  for (let i = last + 1; i < n; i++) raw[i] = raw[last];
  // the land without its gaps, for the slopes farther up
  const filled = raw.slice();
  for (let i = first; i <= last; i++) if (raw[i] <= RAVINE + 3) {
    let a = i, b = i;
    while (raw[a] <= RAVINE + 3) a--;
    while (raw[b] <= RAVINE + 3) b++;
    filled[i] = raw[a] + ((raw[b] - raw[a]) * (i - a)) / (b - a);
  }
  const sums = (v: Float32Array) => { const s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + v[i]; return s; };
  const R = sums(raw), F = sums(filled);
  const mean = (s: Float64Array, x: number, w: number) => {
    const c = (x - x0) / dx, a = Math.min(n - 1, Math.max(0, Math.floor(c - w / dx))), b = Math.min(n, Math.max(a + 1, Math.ceil(c + w / dx) + 1));
    return (s[b] - s[a]) / (b - a);
  };
  return (x, z) => {
    const d = Math.max(0, TERRAIN_FROM - z);
    const near = mean(R, x, 0.25 + d * 0.12), far = mean(F, x, 1 + d * 0.5);
    // gaps go on as gullies and close higher up
    const wander = (fbm(x * 0.13, z * 0.1, 3) - 0.5) * 8 * ease(0, 8, d);
    const shut = ease(7, 24, d + wander);
    let h = near + (far - near) * shut;
    const drifts = (fbm(x * 0.16 + 3, z * 0.22, 4) - 0.42) * 2.3 * ease(0, 7, d);
    const slope = ease(3, 42, d) * (2.2 + 7.5 * fbm(x * 0.045 + 11, z * 0.03, 3));
    const ridge = 1 - Math.abs(2 * fbm(x * 0.11 + 31, z * 0.13 + 5, 4) - 1);
    h += drifts + slope + ease(0.72, 0.96, ridge) * 3.4 * ease(6, 18, d);
    return h - 0.12 * (1 - ease(0, 0.6, d));
  };
}

export interface Snowland { group: THREE.Group; trees: THREE.MeshLambertMaterial | null }

export function buildSnowland(level: LevelDef, M: Materials, r: () => number, density: number): Snowland {
  const group = new THREE.Group(), height = mountainside(level);
  const minX = level.bounds.minX - 34, maxX = level.bounds.maxX + 34, k = Math.max(0.55, density);
  // --- land, in pieces the camera can leave out
  const zs: number[] = [];
  for (let z = TERRAIN_FROM; z > TERRAIN_TO; z -= 0.55 + (TERRAIN_FROM - z) * 0.045) zs.push(z);
  zs.push(TERRAIN_TO);
  const dx = 0.8, wide = 32;
  for (let a = minX; a < maxX; a += wide) {
    const nx = Math.round(wide / dx) + 1, pos: number[] = [], idx: number[] = [], nor: number[] = [];
    for (const z of zs) for (let i = 0; i < nx; i++) {
      const x = a + i * dx, h = height(x, z);
      pos.push(x, h, z);
      const e = 0.35, gx = height(x + e, z) - height(x - e, z), gz = height(x, z + e) - height(x, z - e);
      const l = Math.hypot(gx, 2 * e, gz);
      nor.push(-gx / l, (2 * e) / l, -gz / l);
    }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const p = j * nx + i;
      idx.push(p, p + 1, p + nx, p + 1, p + nx + 1, p + nx);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, M.rock);
    mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    bakeWorldUVs(holder, 3);
    group.add(holder);
  }
  const kit = scenery();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const scatter = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadow = false) => {
    if (!list.length) return;
    // cut along the road, so only what is near is drawn
    const cells = new Map<number, THREE.Matrix4[]>();
    for (const mm of list) { const c = Math.floor(mm.elements[12] / 36); (cells.get(c) ?? cells.set(c, []).get(c)!).push(mm); }
    for (const c of cells.values()) {
      const im = new THREE.InstancedMesh(geo, mat, c.length);
      c.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.computeBoundingSphere();
      im.castShadow = shadow;
      im.receiveShadow = true;
      group.add(im);
    }
  };
  // a thing needs land under all of it, not the lip of a gully
  const stands = (x: number, z: number, room: number, drop: number) => {
    const h = height(x, z);
    return h > RAVINE + 5 && [[-room, 0], [room, 0], [0, room]].every(([a, b]) => height(x + a, Math.min(TERRAIN_FROM, z + b)) > h - drop);
  };
  // --- cliffs that break through the snow
  const cliffs = (['cliff0', 'cliff1', 'cliff2'] as ScanModel[]).map((n) => kit?.model(n)).filter((v) => v != null);
  if (cliffs.length) {
    const lists: THREE.Matrix4[][] = cliffs.map(() => []);
    for (let x = minX; x < maxX; x += (7 + r() * 8) / k) {
      const z = -13 - r() * 22; if (!stands(x, z, 3, 2.6)) continue;
      const s = 0.55 + r() * 0.75 + (-z - 13) * 0.02, i = Math.floor(r() * cliffs.length);
      q.setFromEuler(e.set(-0.12 - r() * 0.2, (r() - 0.5) * 0.9, (r() - 0.5) * 0.3));
      lists[i].push(m.compose(new THREE.Vector3(x, height(x, z) - 2.6 * s, z), q, new THREE.Vector3(s * (r() < 0.5 ? 1 : 1.25), s, s)).clone());
    }
    cliffs.forEach((c, i) => scatter(c.geo, c.mat, lists[i]));
  }
  // --- boulders near the road, sunk in
  const boulder = kit?.model('boulder0') ?? kit?.model('rock2');
  if (boulder) {
    const list: THREE.Matrix4[] = [];
    for (let x = minX; x < maxX; x += (4 + r() * 8) / k) {
      const z = -6.4 - r() * 9, s = 0.35 + r() * 0.75, h = height(x, z);
      if (h < RAVINE + 4 || Math.abs(height(x + 1, z) - height(x - 1, z)) > 1.6) continue;
      q.setFromEuler(e.set((r() - 0.5) * 0.5, r() * 6.28, (r() - 0.5) * 0.5));
      list.push(m.compose(new THREE.Vector3(x, h - 0.28 * s, z), q, new THREE.Vector3(s, s * (0.8 + r() * 0.4), s)).clone());
    }
    scatter(boulder.geo, boulder.mat, list, true);
  }
  // --- firs under snow
  const tex = kit?.cards.get('firs');
  let trees: THREE.MeshLambertMaterial | null = null;
  if (tex) {
    trees = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, forceSinglePass: true });
    // light falls on a tree from above, whichever way its card faces
    trees.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        normal = normalize((viewMatrix * vec4(-0.35, 0.8, 0.5, 0.0)).xyz);`);
    };
    trees.customProgramCacheKey = () => 'fir-card';
    const kinds: { u0: number; u1: number; h: number; w: number }[] = FIRS;
    const lists: THREE.Matrix4[][] = kinds.map(() => []);
    for (let x = minX; x < maxX; x += (5 + r() * 9) / k) {
      const n = 2 + Math.floor(r() * 4), zc = -10 - r() * 22;
      for (let i = 0; i < n; i++) {
        const px = x + (r() - 0.5) * 7, pz = zc + (r() - 0.5) * 7, h = height(px, pz);
        if (pz > -8 || !stands(px, pz, 0.8, 0.9)) continue;
        const t = Math.floor(r() * kinds.length), s = 0.75 + r() * 0.6;
        q.setFromEuler(e.set(0, (r() - 0.5) * 0.7, (r() - 0.5) * 0.05));
        lists[t].push(m.compose(new THREE.Vector3(px, h - 0.25, pz), q, new THREE.Vector3(r() < 0.5 ? -s : s, s, s)).clone());
      }
    }
    kinds.forEach((t, i) => {
      const g = new THREE.PlaneGeometry(t.w, t.h).translate(0, t.h / 2, 0), uv = g.attributes.uv as THREE.BufferAttribute;
      for (let j = 0; j < uv.count; j++) uv.setX(j, t.u0 + (t.u1 - t.u0) * uv.getX(j));
      scatter(g, trees!, lists[i]);
    });
  }
  return { group, trees };
}

/** Where each tree stands in scenery/firs.webp, and its size in metres. */
export const FIRS = [
  { u0: 0, u1: 0.25, h: 8.6, w: 4.3 },
  { u0: 0.25, u1: 0.5, h: 7.4, w: 3.7 },
  { u0: 0.5, u1: 0.75, h: 7, w: 3.5 },
  { u0: 0.75, u1: 1, h: 3.4, w: 1.7 },
];

/** A picture of cracks in ice, for snow that is about to fall. */
let crackMap: THREE.CanvasTexture | null = null;
export function crackTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (crackMap) return crackMap;
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let s = 5;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = g.lineJoin = 'round';
  const branch = (x: number, y: number, a: number, len: number, w: number) => {
    let px = x, py = y;
    for (let d = 0; d < len; d += 9) {
      a += (r() - 0.5) * 0.75;
      const nx = px + Math.cos(a) * 9, ny = py + Math.sin(a) * 9, t = 1 - d / len;
      g.lineWidth = Math.max(0.6, w * t);
      g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
      if (r() < 0.13 && w > 1) branch(nx, ny, a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.7), len * t * 0.6, w * 0.6);
      px = nx; py = ny;
    }
  };
  g.strokeStyle = '#fff';
  for (let i = 0; i < 7; i++) branch(S * (0.42 + r() * 0.16), S * (0.42 + r() * 0.16), (i / 7) * 6.28 + r() * 0.5, S * (0.36 + r() * 0.14), 5.5);
  crackMap = new THREE.CanvasTexture(c);
  crackMap.anisotropy = 4;
  return crackMap;
}

