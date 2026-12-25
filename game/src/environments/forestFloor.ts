import * as THREE from 'three';
import { noise } from './snowland';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Scenery } from './scenery';

/**
 * The floor of the forest, after photographs of real woods: a worn earth path along the road,
 * dead leaves gathered in the hollows and under the trees, grass where light falls, and ground
 * that rises gently behind the paths. Everything that stands or grows there asks this one map.
 */
const fbm = (x: number, y: number, n = 3): number => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < n; i++) { s += noise(x, y) * a; t += a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s / t; };
const ease = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How much of the ground is bare trodden earth, 0..1. */
export function pathAt(x: number, z: number): number {
  const middle = (fbm(x * 0.13, 4.2) - 0.5) * 1.2;
  const wide = 1.7 + (fbm(x * 0.21, 9.7) - 0.5) * 1.3;
  const rough = (fbm(x * 1.6, z * 1.6) - 0.5) * 0.9;
  return ease(wide + 1, wide - 0.6, Math.abs(z - middle) + rough);
}

/** How thick the dead leaves lie, 0..1. */
export function litterAt(x: number, z: number): number {
  const drift = fbm(x * 0.33 + 40, z * 0.42 + 11, 4);
  const shade = ease(-3, -9, z) * 0.22; // under the trees
  const verge = ease(0.1, 0.5, pathAt(x, z)) * ease(1, 0.55, pathAt(x, z)) * 0.14; // blown to the edge of the path
  return ease(0.44, 0.74, drift + shade + verge) * (1 - 0.8 * ease(3.1, 1.9, Math.abs(z)) * ease(0.2, 0.7, pathAt(x, z)));
}

/** How far the ground stands above the road, metres. Flat where he walks; hillocks behind, a wooded slope far away. */
export function riseAt(x: number, z: number): number {
  const near = ease(-3.3, -8, z) * (0.08 + 0.62 * fbm(x * 0.17 + 3, z * 0.23, 3));
  const far = ease(-11, -34, z) * (1.4 + 3.2 * fbm(x * 0.05 + 8, z * 0.05, 3));
  return near + far;
}

/** Small unevenness under his feet, never more than two centimetres. */
const tread = (x: number, z: number): number => (fbm(x * 1.1, z * 1.1, 3) - 0.5) * 0.04;

/** The ground itself, `w` wide, from z1 (front) back to z0. Its edges break off unevenly and hang over a little. */
/** The other regions: 'rock' swells a little behind the road, 'paved' stays level. */
export type Lie = 'wood' | 'rock' | 'paved';
const lieAt = (lie: Lie, x: number, z: number): number => lie === 'wood' ? riseAt(x, z) : lie === 'rock' ? ease(-3.3, -9, z) * 0.32 * fbm(x * 0.2 + 3, z * 0.25, 3) : 0;

export function forestBed(w: number, z0: number, z1: number, wx: number, lie: Lie = 'wood'): THREE.BufferGeometry {
  const xs: number[] = [], zs: number[] = [];
  const half = w / 2, nx = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i <= nx; i++) xs.push(-half + (w * i) / nx);
  for (let z = z1; z > z0; z -= z > -9 ? 0.55 : z > -18 ? 1.3 : 3.2) zs.push(z);
  zs.push(z0);
  const pos: number[] = [], idx: number[] = [], n = xs.length, m = zs.length;
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const wX = x + wx, side = i === 0 || i === n - 1, front = j === 0;
    // the rim crumbles: pushed in and out, and rounded down
    const jag = (fbm(wX * 0.9 + 2, z * 0.9 + 5) - 0.42) * 0.3;
    const d = Math.min(half - Math.abs(x), z1 - z);
    const round = -0.09 * ease(0.5, 0, d);
    pos.push(side ? x + Math.sign(x) * jag * 0.5 : x, lieAt(lie, wX, z) + tread(wX, z) + round, front ? z + jag : z);
    if (i < n - 1 && j < m - 1) { const a = j * n + i, b = a + 1, c = a + n; idx.push(a, b, c, b, c + 1, c); }
  }));
  // turf hanging over the rim, tucked back in under itself
  const ring: number[] = [];
  for (let j = m - 1; j > 0; j--) ring.push(j * n);
  for (let i = 0; i < n; i++) ring.push(i);
  for (let j = 1; j < m; j++) ring.push(j * n + n - 1);
  let last = ring;
  for (const [y, tuck] of [[0.08, -0.05], [0.24, -0.04], [0.33, 0.3]] as const) {
    const next = ring.map((v) => {
      const x = pos[v * 3], z = pos[v * 3 + 2], sag = 0.45 + 1.1 * fbm((x + wx) * 1.7, z * 1.7 + 6);
      const ax = Math.abs(x) > half - 0.3 ? Math.sign(x) * tuck : 0, az = z > z1 - 0.3 ? tuck : 0;
      pos.push(x - ax, -y * sag - 0.02, z - az);
      return pos.length / 3 - 1;
    });
    for (let i = 0; i + 1 < ring.length; i++) idx.push(last[i], next[i], last[i + 1], last[i + 1], next[i], next[i + 1]);
    last = next;
  }
  return finish(pos, idx);
}

/** The broken earth below the turf: the front of a block and its two ends. */
export function earthBank(w: number, h: number, back: number, front: number, wx: number, seed: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  const tall = Math.min(h, 9), ny = Math.ceil(tall / 0.5);
  const wall = (len: number, at: (u: number, out: number) => [number, number]) => {
    const n = Math.max(2, Math.round(len / 0.55)), base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * len, y = -(tall * j) / ny;
      const ledge = fbm(u * 0.5 + seed, y * 1.3 + seed * 3, 4), lump = fbm(u * 1.9 + 5, y * 1.9 + seed, 3);
      const rim = ease(0, 0.6, -y); // the top meets the turf
      const [x, z] = at(u, rim * ((ledge - 0.32) * 0.62 + (lump - 0.5) * 0.22) * (i === 0 || i === n ? 0.35 : 1));
      pos.push(x, y, z);
      if (i < n && j < ny) { const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1; idx.push(a, c, b, b, c, c + 1); }
    }
  };
  wall(w, (u, o) => [-w / 2 + u, front + o]);
  wall(back + front, (u, o) => [w / 2 + o * 0.5, front - u]);
  wall(back + front, (u, o) => [-w / 2 - o * 0.5, -back + u]);
  void wx;
  return finish(pos, idx);
}

/** A crag: a block of rock as weather leaves it, with ledges and clefts. It only ever bulges out of its box, so what blocks him is what he sees. */
export function crag(w: number, h: number, d: number, seed: number, zAt = 0): THREE.BufferGeometry {
  const n = (v: number) => Math.max(2, Math.min(40, Math.round(v / 0.42)));
  const box = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d));
  box.deleteAttribute('uv'); box.deleteAttribute('normal');
  const g = mergeVertices(box, 1e-3), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // round the corners by pushing along the way out from a slimmer core
    const ox = x - Math.max(-w * 0.22, Math.min(w * 0.22, x)), oz = z - Math.max(-d / 2 + 0.6, Math.min(d / 2 - 0.6, z));
    const len = Math.hypot(ox, oz) || 1;
    const ledge = Math.abs(((y * 0.62 + fbm(x + z * 0.4 + seed, y * 0.5) * 1.6) % 1 + 1) % 1 - 0.5) * 0.5;
    const out = (fbm(z * 0.45 + seed, y * 0.4 + x * 0.3, 4) - 0.25) * 0.75 + ledge * 0.35 + (fbm(z * 1.7 + x * 1.7, y * 1.9 + seed, 3) - 0.5) * 0.3;
    p.setX(i, x + (ox / len) * out * 0.8);
    p.setZ(i, z + (oz / len) * out);
    if (y > h / 2 - 0.01) p.setY(i, y + (fbm(x * 1.2 + seed, z * 0.8) - 0.5) * 0.04 + ease(-3.3, -7, z + zAt) * fbm(x * 0.6 + seed, z * 0.5) * 0.7); // flat where he walks
  }
  g.computeVertexNormals();
  return g;
}

function finish(pos: number[], idx: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The map as a picture for the ground's shader: path, leaves, damp. */
const PX = 8, DEEP = 18, FRONT = 5;
function floorMap(x0: number, x1: number): { tex: THREE.DataTexture; box: THREE.Vector4 } {
  const w = Math.min(2048, Math.ceil((x1 - x0) * PX)), h = (DEEP + FRONT) * PX, px = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + ((i + 0.5) / w) * (x1 - x0), z = -DEEP + ((j + 0.5) / h) * (DEEP + FRONT), o = (j * w + i) * 4;
    px[o] = pathAt(x, z) * 255; px[o + 1] = litterAt(x, z) * 255; px[o + 2] = fbm(x * 0.24 + 60, z * 0.24 + 9, 3) * 255; px[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(px, w, h);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, box: new THREE.Vector4(x0, -DEEP, 1 / (x1 - x0), 1 / (DEEP + FRONT)) };
}

/** Three photographed grounds laid into one another. The higher grain wins where two meet, as it does outdoors. */
export function forestGround(m: THREE.Material, kit: Scenery, x0: number, x1: number, fine: boolean): boolean {
  const litter = kit.surfaces.get('litter'), path = kit.surfaces.get('path');
  if (!litter || !path) return false;
  const { tex, box } = floorMap(x0, x1);
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    Object.assign(sh.uniforms, { tFloor: { value: tex }, uFloor: { value: box }, tLitter: { value: litter.map }, tPath: { value: path.map }, nLitter: { value: litter.normalMap }, nPath: { value: path.normalMap } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFloorP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFloorP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFloorP; uniform sampler2D tFloor, tLitter, tPath, nLitter, nPath; uniform vec4 uFloor;\nvec2 floorMix;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float floorFar = clamp((-3.0 - vFloorP.z) * 0.18, 0.0, 2.0); // softer behind the road, as a lens sees it
        vec3 floorMask = texture2D(tFloor, (vFloorP.xz - uFloor.xy) * uFloor.zw).rgb;
        vec3 leaf = texture2D(tLitter, vMapUv * 0.83 + 0.2, floorFar).rgb, earth = texture2D(tPath, vMapUv * 0.71 + 0.6, floorFar).rgb;
        // the ground stays quiet: the photograph is there, its loudest leaves are not
        leaf = mix(vec3(dot(leaf, vec3(0.333))), mix(vec3(0.40), leaf, 0.55), 0.6);
        earth = mix(vec3(0.42), earth, 0.7);
        float tall = dot(diffuseColor.rgb, vec3(0.6)), tallLeaf = dot(leaf, vec3(0.33)), tallEarth = dot(earth, vec3(0.33));
        float crumbs = texture2D(tPath, vMapUv * 0.23).g - 0.42;
        floorMix.x = smoothstep(0.25, 0.75, floorMask.r + crumbs * 0.9 + (tallEarth - tall) * 0.9);
        floorMix.y = smoothstep(0.3, 0.7, floorMask.g + crumbs * 0.7 + (tallLeaf - 0.42) * 1.1);
        // each ground in the colour the camera saw it
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(tallEarth), earth, 0.3) * vec3(0.36, 0.27, 0.15), floorMix.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, leaf * vec3(0.38, 0.235, 0.105), floorMix.y);
        diffuseColor.rgb *= 0.6 + 0.6 * floorMask.b;`);
    if (fine) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
        vec3 floorN = mix(mapN, (texture2D(nPath, vMapUv * 0.71 + 0.6).xyz * 2.0 - 1.0) * vec3(1.3, 1.3, 1.0), floorMix.x);
        floorN = mix(floorN, (texture2D(nLitter, vMapUv * 0.83 + 0.2).xyz * 2.0 - 1.0) * vec3(1.5, 1.5, 1.0), floorMix.y);
        normal = normalize(tbn * floorN);
        #endif`);
  };
  m.customProgramCacheKey = () => `${key}|floor${fine ? 1 : 0}`;
  m.userData.forest = true;
  m.needsUpdate = true;
  return true;
}

/** A pillar of weathered rock, foot at -0.5, head at 0.5, about 1 across at the foot. */
export function rockSpire(seed: number): THREE.BufferGeometry {
  const g = mergeVertices(new THREE.CylinderGeometry(1, 1, 1, 24, 26).deleteAttribute('uv').deleteAttribute('normal'), 1e-4), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)), r0 = Math.hypot(p.getX(i), p.getZ(i));
    const cx = Math.cos(a) * 1.4 + 9, cz = Math.sin(a) * 1.4 + 9; // round the pillar without a seam
    const taper = 0.98 - 0.62 * h ** 0.8 + 0.25 * (1 - h) ** 6;
    const ledge = Math.abs((h * 7 + fbm(cx + seed, cz) * 2.2) % 1 - 0.5) * 0.26;
    const rough = (fbm(cx * 1.3 + seed, cz * 1.3 + h * 7, 4) - 0.5) * 0.75;
    const f = r0 < 0.01 ? 0 : Math.max(0.12, taper + rough * (0.5 + 0.5 * (1 - h)) + ledge - 0.06);
    p.setX(i, Math.cos(a) * f); p.setZ(i, Math.sin(a) * f);
    if (h > 0.99) p.setY(i, 0.5 + (fbm(cx * 2, cz * 2 + seed) - 0.7) * 0.06);
  }
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); uv[i * 2] = Math.abs(a) * 1.3; uv[i * 2 + 1] = p.getY(i) * 6; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Living quartz: cloudy and dark at the root, clear at the tip, its edges catching the light. */
export function quartz(m: THREE.MeshStandardMaterial): void {
  m.roughness = 0.14;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQuartz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQuartz = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vQuartz;
        float qh(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float qn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(qh(i), qh(i + vec3(1,0,0)), f.x), mix(qh(i + vec3(0,1,0)), qh(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(qh(i + vec3(0,0,1)), qh(i + vec3(1,0,1)), f.x), mix(qh(i + vec3(0,1,1)), qh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `
        // looking a little way into the stone: veils and cracks that move against the surface
        vec3 deep = vQuartz * vec3(3.0, 5.0, 3.0) - normalize(vViewPosition) * 0.5;
        float veil = qn(deep * 1.7) * 0.6 + qn(deep * 5.0) * 0.4, tip = smoothstep(-0.5, 0.5, vQuartz.y);
        float grey = dot(diffuseColor.rgb, vec3(0.333));
        diffuseColor.rgb = mix(mix(vec3(grey), diffuseColor.rgb, 0.75) * 0.35, mix(diffuseColor.rgb, vec3(0.86, 0.86, 0.92), 0.28), clamp(tip * 0.55 + (veil - 0.5) * 1.5 + 0.2, 0.0, 1.0));
        float crack = smoothstep(0.03, 0.0, abs(qn(deep * vec3(2.2, 1.1, 2.2) + 7.0) - 0.5));
        diffuseColor.rgb += crack * 0.16;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 0.4 + 1.2 * veil;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (1.0 - tip) * 0.4 * veil, 0.05, 1.0);');
  };
  m.customProgramCacheKey = () => 'quartz';
}

/** Moss on bark and roots: on what faces up and near the ground. `foot`: metres of moss up the trunk. */
export function mossy(m: THREE.Material, foot: number): void {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vMossP; varying float vMossU;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 mossW = vec4(transformed, 1.0); vec3 mossN = objectNormal;
        #ifdef USE_INSTANCING
          mossW = instanceMatrix * mossW; mossN = mat3(instanceMatrix) * mossN;
          vMossP.w = (mossW.y - instanceMatrix[3].y);
        #else
          vMossP.w = transformed.y;
        #endif
        vMossP.xyz = (modelMatrix * mossW).xyz; vMossU = normalize(mat3(modelMatrix) * mossN).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vMossP; varying float vMossU;
        float mossH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float mossR(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(mossH(i), mossH(i + vec3(1,0,0)), f.x), mix(mossH(i + vec3(0,1,0)), mossH(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(mossH(i + vec3(0,0,1)), mossH(i + vec3(1,0,1)), f.x), mix(mossH(i + vec3(0,1,1)), mossH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mossy = vMossU * 0.55 + (1.0 - smoothstep(0.0, ${foot.toFixed(2)}, vMossP.w)) * 0.65 + (mossR(vMossP.xyz * 2.3) + 0.5 * mossR(vMossP.xyz * 7.1) - 0.75) * 0.9;
        mossy = smoothstep(0.42, 0.72, mossy);
        float barkLight = dot(diffuseColor.rgb, vec3(0.33));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.150, 0.040) * (0.45 + barkLight * 3.2) * (0.7 + 0.6 * mossR(vMossP.xyz * 31.0)), mossy * 0.88);`);
  };
  m.customProgramCacheKey = () => `${key}|moss${foot.toFixed(2)}`;
}
