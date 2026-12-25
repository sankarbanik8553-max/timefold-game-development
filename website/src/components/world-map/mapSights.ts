/**
 * What stands and moves on the 3D world map: each chapter's own buildings, trees and crystals, and
 * its own weather (waterfalls, chimney smoke, blown snow, lightning, cave mist, embers).
 * Still things are merged by material; moving ones are animated on the graphics chip.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLOUD, heightAt, landOf, onRoad, sunAt, SUN, waterAt, wx, wz, type Clock, type LandData, type Stuffs } from './mapLand';

export interface Sights { group: THREE.Group; tick(t: number, dt: number): void }
type Bag = Record<'stone' | 'pale' | 'metal' | 'wood' | 'dark', THREE.BufferGeometry[]>;

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Picture size on built things: one tile is this many units. */
const TILE = 9;
/** Texture laid on from the front, side or top, at true size, so no stone is ever stretched. */
function laid(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  const p = f.getAttribute('position'), n = f.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    uv[i * 2] = (ax > az && ax > ay ? p.getZ(i) : p.getX(i)) / TILE;
    uv[i * 2 + 1] = (ay > ax && ay > az ? p.getZ(i) : p.getY(i)) / TILE;
  }
  f.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'uv'].includes(k)) f.deleteAttribute(k);
  return f;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const drum = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);

/** A round arch of wedge stones on two piers. */
function arch(w: number, h: number, d: number): THREE.BufferGeometry[] {
  const r = w / 2, t = w * 0.2, out = [box(t, h, d, -r - t / 2), box(t, h, d, r + t / 2), box(t * 1.4, h * 0.08, d * 1.2, -r - t / 2, h), box(t * 1.4, h * 0.08, d * 1.2, r + t / 2, h)];
  for (let i = 0; i < 11; i++) {
    const a = (Math.PI * (i + 0.5)) / 11;
    out.push(new THREE.BoxGeometry(t * (i === 5 ? 1.35 : 1), (Math.PI * (r + t / 2)) / 11.4, d).rotateZ(a).translate(Math.cos(a) * (r + t / 2), h * 1.08 + Math.sin(a) * (r + t / 2), 0));
  }
  return out;
}
function column(h: number, r: number, broken: boolean): THREE.BufferGeometry[] {
  const out = [box(r * 3, r * 0.7, r * 3), drum(r * 1.1, r * 0.92, h, 0, r * 0.7, 0, 16)];
  if (!broken) out.push(drum(r, r * 1.5, r * 0.7, 0, h + r * 0.7, 0, 16), box(r * 3, r * 0.6, r * 3, 0, h + r * 1.4));
  return out;
}
/** A wall or tower whose top has fallen in: blocks of uneven height. */
function ruin(w: number, h: number, d: number, r: () => number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [], n = Math.max(3, Math.round(w / 3.4));
  const lean = r() * 6;
  for (let i = 0; i < n; i++) {
    const k = 0.62 + 0.38 * Math.sin(lean + i * 0.9) + (r() - 0.5) * 0.16;
    out.push(box(w / n + 0.05, h * k, d, (i + 0.5 - n / 2) * (w / n)));
  }
  return out;
}

/** Soft puffs of cloud, smoke, spray or blown snow; every one lives its whole life in the shader. */
interface Puff { x: number; y: number; z: number; dx: number; dy: number; dz: number; from: number; to: number; life: number; phase: number; r: number; g: number; b: number; a: number; storm?: boolean }
function puffs(list: Puff[], noise: THREE.Texture, clock: Clock): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  g.instanceCount = list.length;
  const add = (n: string, size: number, f: (p: Puff) => number[]) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), size));
  add('aAt', 4, (p) => [p.x, p.y, p.z, p.phase]);
  add('aGo', 4, (p) => [p.dx, p.dy, p.dz, p.life]);
  add('aLook', 4, (p) => [p.r, p.g, p.b, p.a]);
  add('aSize', 3, (p) => [p.from, p.to, p.storm ? 1 : 0]);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tNoise: { value: noise }, uTime: clock.time, uFlash: clock.flash, uSun: { value: SUN } },
    vertexShader: `attribute vec4 aAt, aGo, aLook; attribute vec3 aSize; uniform float uTime, uFlash; uniform vec3 uSun;
      varying vec2 vUv; varying vec4 vLook; varying vec2 vSeed; varying float vAge; varying vec2 vSun;
      void main() {
        float age = fract(uTime / aGo.w + aAt.w); vAge = age; vUv = uv; vSeed = fract(aAt.xz * 0.137 + aAt.w * 7.0);
        vec3 c = aAt.xyz + aGo.xyz * age; c.x += sin(uTime * 0.5 + aAt.w * 40.0) * aSize.y * 0.05;
        float size = mix(aSize.x, aSize.y, sqrt(age));
        vec4 mv = viewMatrix * vec4(c, 1.0);
        float turn = aAt.w * 6.28 + uTime * 0.03; vec2 q = position.xy;
        mv.xy += q * size;
        vSun = (viewMatrix * vec4(uSun, 0.0)).xy;
        vLook = vec4(aLook.rgb + aSize.z * uFlash * vec3(1.1, 1.25, 1.8), aLook.a * smoothstep(0.0, 0.18, age) * smoothstep(1.0, 0.55, age));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D tNoise; varying vec2 vUv, vSeed, vSun; varying vec4 vLook; varying float vAge;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
        vec3 n = texture2D(tNoise, vUv * 0.34 + vSeed + vAge * 0.05).rgb;
        float a = smoothstep(1.0, 0.1, d + (n.g - 0.45) * -0.9) * smoothstep(1.0, 0.75, d);
        float lit = 0.72 + 0.34 * dot(p, normalize(vSun + 0.001)) + (n.g - 0.5) * 0.5;
        gl_FragColor = vec4(vLook.rgb * lit, a * vLook.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'puffs';
  return mesh;
}

/** Small lights: fireflies, embers, falling snow, crystal glints. */
interface Mote { x: number; y: number; z: number; dx: number; dy: number; dz: number; life: number; size: number; color: number; glow: number }
function motes(list: Mote[], clock: Clock, ratio: { value: number }): THREE.Points {
  const g = new THREE.BufferGeometry(), c = new THREE.Color(), r = rng(9);
  const put = (n: string, size: number, f: (m: Mote) => number[]) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(list.flatMap(f)), size));
  put('position', 3, (m) => [m.x, m.y, m.z]);
  put('aGo', 4, (m) => [m.dx, m.dy, m.dz, m.life]);
  put('aLook', 4, (m) => { c.set(m.color); return [c.r * m.glow, c.g * m.glow, c.b * m.glow, m.size]; });
  put('aPhase', 1, () => [r()]);
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: clock.time, uUnit: ratio },
    vertexShader: `attribute vec4 aGo, aLook; attribute float aPhase; uniform float uTime, uUnit; varying vec3 vC; varying float vA;
      void main() { float a = fract(uTime / aGo.w + aPhase); vec3 q = position + aGo.xyz * a; q.x += sin(uTime * 0.8 + aPhase * 50.0) * 1.6; q.z += cos(uTime * 0.6 + aPhase * 30.0) * 1.6;
        vA = smoothstep(0.0, 0.2, a) * smoothstep(1.0, 0.7, a) * (0.65 + 0.35 * sin(uTime * 3.0 + aPhase * 90.0)); vC = aLook.rgb;
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); gl_PointSize = clamp(aLook.w * uUnit, 1.5, 16.0); }`,
    fragmentShader: 'varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC, vA * pow(max(0.0, 1.0 - d), 1.6)); }',
  }));
  p.frustumCulled = false; p.renderOrder = 6; p.name = 'motes';
  return p;
}

/** Soft light around things that shine; kept low, so nothing outshines the level markers. */
function halo(color: number, size: number, strength: number): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const k = c.getContext('2d')!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,.9)'); f.addColorStop(0.3, 'rgba(255,255,255,.32)'); f.addColorStop(1, 'rgba(255,255,255,0)');
  k.fillStyle = f; k.fillRect(0, 0, 64, 64);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.renderOrder = 4;
  return s;
}

export function buildSights(d: LandData, st: Stuffs, clock: Clock, unit: { value: number }, rich: boolean, calm: boolean): Sights {
  const group = new THREE.Group(), r = rng(77), bag: Bag = { stone: [], pale: [], metal: [], wood: [], dark: [] };
  const spin: { o: THREE.Object3D; axis: 'x' | 'y' | 'z'; v: number }[] = [], bob: { o: THREE.Object3D; y: number; p: number }[] = [];
  const smoke: Puff[] = [], lights: Mote[] = [];
  const Y = (mx: number, my: number) => heightAt(d, mx, my);
  const put = (kind: keyof Bag, parts: THREE.BufferGeometry[], mx: number, my: number, turn = 0, sink = 1.2, tilt = 0) => {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, tilt * 0.6)).setPosition(wx(mx), Y(mx, my) - sink, wz(my));
    for (const g of parts) bag[kind].push(laid(g).applyMatrix4(m));
  };
  /** Somewhere on a land that is level, dry and clear of the road. */
  const spots = (land: number, n: number, ok: (mx: number, my: number, y: number) => boolean, area: [number, number, number, number], steep = 5, clear = 0.03): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < n * 30 && out.length < n; i++) {
      const mx = area[0] + r() * area[2], my = area[1] + r() * area[3], y = Y(mx, my);
      if (landOf(d, mx, my) !== land || y < 24 || onRoad(d, mx, my) > clear || waterAt(d, mx, my)) continue;
      if (Math.abs(Y(mx + 4, my) - Y(mx - 4, my)) + Math.abs(Y(mx, my + 4) - Y(mx, my - 4)) > steep || !ok(mx, my, y)) continue;
      out.push([mx, my]);
    }
    return out;
  };
  const any = () => true, dense = rich ? 1 : 0.5;

  // ---- trees: photographs of real ones, turned to the viewer
  const kinds = [{ t: 0, tall: 0.4 }, { t: 1, tall: 0.33 }, { t: 2, tall: 0.78 }, { t: 3, tall: 0.32 }];
  const wood: { m: THREE.Matrix4; c: THREE.Color }[][] = [[], [], [], []];
  const q = new THREE.Quaternion(), e = new THREE.Euler(), size = st.trees.image as { width: number; height: number };
  const shape = st.trees.userData.plain ? 0 : size.width / 4 / size.height;
  const plant = (list: [number, number][], h: [number, number], tint: number, kindsOf: number[]) => {
    for (const [mx, my] of list) {
      const k = kindsOf[Math.floor(r() * kindsOf.length)], full = (h[0] + r() * (h[1] - h[0])) / kinds[k].tall;
      q.setFromEuler(e.set(-0.42, (r() - 0.5) * 0.5, (r() - 0.5) * 0.08));
      const c = new THREE.Color(tint).multiplyScalar((0.75 + r() * 0.5) * (0.5 + 0.5 * sunAt(d, mx, my)));
      wood[k].push({ m: new THREE.Matrix4().compose(new THREE.Vector3(wx(mx), Y(mx, my) - 0.8, wz(my)), q, new THREE.Vector3((r() < 0.5 ? -1 : 1) * full * shape, full, 1)), c });
    }
  };
  if (shape) {
    plant(spots(1, 1250 * dense, (x, y) => Math.sin(x * 0.045) * Math.cos(y * 0.06 + 1) > -0.45 || y < 455, [30, 390, 480, 230], 11, 0.004), [11, 19], 0xe6f0c8, [0, 1, 0, 3]);
    plant(spots(1, 16, any, [70, 420, 380, 90], 8, 0.004), [34, 46], 0xe9f2cc, [0, 1]);
    plant(spots(2, 150 * dense, (_x, _y, y) => y > 33.5, [560, 450, 480, 220], 10), [8, 13], 0xd8e8c0, [0, 1, 3]);
    plant(spots(4, 170 * dense, any, [800, 210, 380, 200], 8), [8, 14], 0xf0e2b4, [0, 1, 3]);
    plant(spots(5, 420 * dense, (_x, _y, y) => y < 112, [380, 220, 420, 210], 12), [9, 16], 0xa9c09a, [0, 2, 1]);
    plant(spots(9, 90 * dense, (x, y) => Math.hypot((x - 665) / 46, (y - 108) / 24) > 1, [570, 60, 190, 100], 12), [8, 12], 0xe8efc4, [0, 1, 3]);
    plant(spots(7, 60 * dense, any, [790, 20, 420, 150], 6), [7, 11], 0xc4dcc0, [0, 3]);
    wood.forEach((list, k) => {
      if (!list.length) return;
      const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), uv = g.getAttribute('uv') as THREE.BufferAttribute, n = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let i = 0; i < 4; i++) { uv.setX(i, (kinds[k].t + 0.01 + uv.getX(i) * 0.98) / 4); n.setXYZ(i, (uv.getX(i) * 4 - kinds[k].t - 0.5) * 1.3, 0.75, 0.35); }
      const mat = new THREE.MeshLambertMaterial({ map: st.trees, alphaTest: 0.32, side: THREE.DoubleSide, forceSinglePass: true });
      mat.onBeforeCompile = (sh) => { // the far crowns keep their cover, and are lit like round tops, not like cards
        sh.vertexShader = sh.vertexShader.replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4((uv.y - 0.35) * 0.3 + objectNormal.x * 0.8, 0.85, 0.1, 0.0)).xyz);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <map_fragment>', 'vec4 leaf = texture2D(map, vMapUv, -0.7); leaf.a *= 1.35; leaf.rgb *= 2.1; diffuseColor *= leaf;')
          .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
      };
      const im = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((t, i) => { im.setMatrixAt(i, t.m); im.setColorAt(i, t.c); });
      im.castShadow = im.receiveShadow = true;
      im.name = `trees${k}`;
      group.add(im);
    });
  }

  // ---- 1 Ancient Forest: mossy arches by the path, fireflies, morning mist between the trees
  put('stone', arch(13, 13, 5), 330, 487, 0.25);
  put('stone', arch(9, 10, 4), 250, 496, -0.2);
  put('stone', ruin(18, 11, 3.5, r), 405, 486, 0.1);
  for (const [mx, my] of spots(1, 60, any, [60, 420, 420, 170])) lights.push({ x: wx(mx), y: Y(mx, my) + 5, z: wz(my), dx: 0, dy: 16, dz: 0, life: 7 + r() * 6, size: 1.5, color: 0xffe08a, glow: 1 });
  for (const [mx, my] of spots(1, 12, any, [60, 400, 420, 150], 9)) smoke.push({ x: wx(mx), y: Y(mx, my) + 9, z: wz(my), dx: 26, dy: 3, dz: 4, from: 46, to: 74, life: 26, phase: r(), r: 0.95, g: 0.94, b: 0.86, a: 0.17 });

  // ---- 2 Sunken Ruins: temples and arches standing in the lake
  const lakeY = 31;
  const inLake = (kind: keyof Bag, parts: THREE.BufferGeometry[], mx: number, my: number, turn: number) => put(kind, parts, mx, my, turn, 0);
  for (const [x, y, w, h] of [[720, 528, 12, 24], [845, 505, 16, 30], [905, 560, 13, 22], [650, 545, 9, 18], [945, 520, 11, 26]] as const) inLake('stone', arch(w, h, 6), x, y, (r() - 0.5) * 0.7);
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { // the old road's colonnade, half of it fallen
    const x = 636 + i * 14, y = 580 + side * 11;
    put('stone', column(r() < 0.4 ? 5 + r() * 6 : 15, 1.15, r() < 0.5), x, y, 0, 2);
  }
  inLake('stone', [...ruin(20, 44, 16, r), ...ruin(16, 58, 11, r).map((g) => g.translate(4, 0, -4))], 880, 487, 0.3);
  inLake('stone', ruin(15, 40, 13, r), 780, 497, -0.2);
  inLake('stone', ruin(13, 34, 12, r), 985, 548, 0.5);
  { // the temple on its own island
    const x = 795, y = 590, parts: THREE.BufferGeometry[] = [box(34, 3, 24), box(30, 3, 20, 0, 3)];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (!(i === 4 && s === 1)) parts.push(...column(13, 1.1, false).map((g) => g.translate(-12.5 + i * 5, 6, s * 8)));
    parts.push(box(30, 2.4, 20, 0, 22), new THREE.CylinderGeometry(0.1, 13.5, 6, 4, 1).rotateY(Math.PI / 4).scale(1.55, 1, 1.02).translate(0, 27.4, 0));
    put('stone', parts, x, y, 0.12, 1);
  }
  for (let i = 0; i < 9; i++) smoke.push({ x: wx(620 + r() * 380), y: lakeY + 5, z: wz(500 + r() * 120), dx: 34, dy: 1, dz: 3, from: 50, to: 84, life: 30, phase: r(), r: 0.75, g: 0.9, b: 0.98, a: 0.14 });

  // ---- 3 Crystal Canyons and the crystals of the caves: clear six-sided quartz with light inside
  const gem = (color: number, inner: number) => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: inner, roughness: 0.16, flatShading: true, transparent: true, opacity: 0.93 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vTip;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTip = position.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTip;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.25, 1.25, vTip);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rim = 1.0 - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance *= (0.35 + vTip) * (0.6 + rim * 1.6); totalEmissiveRadiance += vec3(0.8, 0.85, 1.0) * pow(rim, 3.0) * 0.25;');
    };
    return m;
  };
  const shard = new THREE.LatheGeometry([[0.62, 0], [0.8, 0.2], [0.72, 0.74], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed();
  shard.computeVertexNormals();
  const gems: { at: THREE.Matrix4; k: number }[] = [];
  const cluster = (mx: number, my: number, h: number, n: number, k: number, y = Y(mx, my)) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, out = i === 0 ? 0 : 0.18 + r() * 0.34, tall = h * (i === 0 ? 1 : 0.35 + r() * 0.45);
      q.setFromEuler(e.set(Math.sin(a) * out, r() * 3, -Math.cos(a) * out));
      gems.push({ k: r() < 0.24 ? 1 - k : k, at: new THREE.Matrix4().compose(new THREE.Vector3(wx(mx) + Math.cos(a) * h * out * 0.42, y - h * 0.06, wz(my) + Math.sin(a) * h * out * 0.42), q, new THREE.Vector3(tall * 0.17, tall, tall * 0.17)) });
    }
  };
  for (const [x, y, h, n] of [[1150, 425, 62, 11], [1190, 455, 46, 9], [1072, 432, 36, 8], [1206, 505, 30, 7], [1050, 478, 24, 6], [1120, 528, 28, 7], [1165, 540, 22, 6], [1040, 415, 26, 6]] as const) {
    cluster(x, y, h, n, 0);
    const glow = halo(0x9a62ff, h * 2.1, 0.3); glow.position.set(wx(x), Y(x, y) + h * 0.35, wz(y) + 6); group.add(glow);
  }
  for (const [mx, my] of spots(3, 26, any, [980, 380, 260, 200], 9)) cluster(mx, my, 6 + r() * 10, 4, r() < 0.3 ? 1 : 0);
  for (const [mx, my] of spots(3, 46, any, [980, 380, 260, 200], 14)) lights.push({ x: wx(mx), y: Y(mx, my) + 4, z: wz(my), dx: 0, dy: 26, dz: 0, life: 6 + r() * 6, size: 1.6, color: r() < 0.6 ? 0xc79aff : 0x8fe9ff, glow: 1 });

  // ---- 5 Echo Caverns: the mouth of the mountain, crystals and violet mist inside
  {
    const cx = 590, cy = 349, floor = Y(590, 326);
    // one thick, worn brow of rock over the opening, grown out of the mountain behind it
    const brow = new THREE.TorusGeometry(50, 13, 26, 90, Math.PI), p = brow.getAttribute('position') as THREE.BufferAttribute, uv = brow.getAttribute('uv') as THREE.BufferAttribute;
    const v = new THREE.Vector3(), mid = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const a = Math.atan2(v.y, v.x); mid.set(Math.cos(a) * 50, Math.sin(a) * 50, 0);
      const n = Math.sin(v.x * 0.21 + 1.3) * Math.sin(v.y * 0.17 + v.z * 0.13) * 0.24 + Math.sin(v.x * 0.63 + v.z * 0.4) * Math.sin(v.y * 0.58) * 0.13 + Math.sin(a * 41 + v.z * 0.2) * 0.07;
      v.sub(mid).multiplyScalar(1 + n + 0.35 * Math.sin(a)).add(mid);
      if (v.z < 0) v.z *= 3.4;
      p.setXYZ(k, v.x * 0.98, v.y * 1.02, v.z);
      uv.setXY(k, uv.getX(k) * 7, uv.getY(k) * 3.4);
    }
    brow.computeVertexNormals();
    const mesh = new THREE.Mesh(brow.translate(wx(cx), floor - 3, wz(cy) - 16), new THREE.MeshLambertMaterial({ map: st.cliff, color: 0xd8cfe0 }));
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(50, 40, 0, Math.PI).scale(0.92, 1.08, 1).translate(wx(cx), floor - 2, wz(cy) - 40), new THREE.ShaderMaterial({
      uniforms: { uTime: clock.time, tNoise: { value: d.tex.noise } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; uniform sampler2D tNoise; varying vec2 vUv; void main() { float n = texture2D(tNoise, vUv * 0.7 + vec2(0.0, -uTime * 0.01)).g; float g = smoothstep(0.62, 0.0, distance(vUv, vec2(0.5, 0.52)));
        gl_FragColor = vec4(mix(vec3(0.008, 0.006, 0.02), vec3(0.34, 0.13, 0.75), g * g * (0.6 + n * 0.7)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }));
    group.add(deep);
    for (const [x, y, h] of [[568, 340, 30], [610, 340, 34], [590, 330, 46], [634, 352, 22], [546, 353, 20]] as const) cluster(x, y, h, 6, 0, floor);
    const glow = halo(0x8a4dff, 120, 0.42); glow.position.set(wx(cx), floor + 24, wz(cy) - 22); group.add(glow);
    for (let i = 0; i < 10; i++) smoke.push({ x: wx(cx) + (r() - 0.5) * 50, y: floor + 6, z: wz(cy) - 16, dx: (r() - 0.5) * 34, dy: 5, dz: 40, from: 22, to: 50, life: 15, phase: r(), r: 0.62, g: 0.46, b: 1.05, a: 0.2 });
    for (let i = 0; i < 34; i++) lights.push({ x: wx(cx) + (r() - 0.5) * 76, y: floor + 3, z: wz(cy) - 20 + r() * 30, dx: 0, dy: 34, dz: 6, life: 6 + r() * 5, size: 1.6, color: 0xb488ff, glow: 1 });
    for (const [mx, my] of spots(5, 10, (_x, y) => y > 340, [400, 330, 370, 80], 9)) cluster(mx, my, 6 + r() * 8, 4, 0);
  }
  const mats = [gem(0x7a3df0, 0.34), gem(0x35c4e8, 0.3)];
  mats.forEach((m, k) => {
    const list = gems.filter((x) => x.k === k), im = new THREE.InstancedMesh(shard, m, list.length);
    list.forEach((x, i) => im.setMatrixAt(i, x.at));
    im.castShadow = true; im.renderOrder = 3; im.name = `gems${k}`;
    group.add(im);
  });

  // ---- 4 Abandoned City: streets of roofless houses, watchtowers, foundry chimneys and the great gear
  const streets = spots(4, rich ? 58 : 40, any, [820, 225, 340, 170], 5, 0.02);
  const taken: [number, number][] = [];
  for (const [mx, my] of streets) {
    if (taken.some(([a, b]) => Math.hypot(a - mx, (b - my) * 1.25) < 15)) continue;
    taken.push([mx, my]);
    const w = 8 + r() * 7, h = 8 + r() * 16, dd = 7 + r() * 5, turn = Math.round(r() * 2) * 0.4 - 0.4;
    if (r() < 0.55) {
      const t = 1.1, parts = [box(w, h * (0.6 + r() * 0.4), t, 0, 0, -dd / 2), box(t, h * (0.5 + r() * 0.5), dd, -w / 2), box(t, h * (0.4 + r() * 0.5), dd, w / 2), ...[-0.36, 0, 0.36].map((k) => box(w * 0.2, h * 0.75, t, w * k, 0, dd / 2)), box(w, h * 0.16, t, 0, h * 0.5, dd / 2)];
      put('stone', parts, mx, my, turn);
      put('dark', [box(w - 1, h * 0.35, dd - 1)], mx, my, turn);
    } else {
      put('stone', [box(w, h, dd), box(w + 1, 0.8, dd + 1, 0, h)], mx, my, turn);
      put('dark', [-1, 0, 1].flatMap((k) => [box(w * 0.14, h * 0.2, 0.3, w * 0.28 * k, h * 0.2, dd / 2), box(w * 0.14, h * 0.2, 0.3, w * 0.28 * k, h * 0.6, dd / 2)]), mx, my, turn);
      put('wood', [new THREE.CylinderGeometry(0.01, dd * 0.78, dd * 0.55, 4, 1).rotateY(Math.PI / 4).scale(w / dd, 1, 1).translate(0, h + 0.8 + dd * 0.27, 0)], mx, my, turn);
    }
  }
  for (const [x, y, h] of [[905, 262, 62], [1050, 268, 54], [1120, 300, 40]] as const) {
    put('stone', [box(13, h, 13), box(16, 2, 16, 0, h), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(3, 9, 3, a * 5, h + 2, b * 5))), box(16, 2, 16, 0, h + 11)], x, y, 0.2);
    put('wood', [new THREE.ConeGeometry(12, 12, 4).rotateY(Math.PI / 4).translate(0, h + 19, 0)], x, y, 0.2);
  }
  for (const [x, y, h] of [[960, 250, 44], [975, 255, 36], [1012, 262, 50], [868, 300, 34]] as const) {
    put('metal', [drum(4, 2.8, h, 0, 0, 0, 18), drum(3.4, 3.4, 1.6, 0, h - 1.6, 0, 18), drum(3.7, 3.7, 1.4, 0, h * 0.5, 0, 18)], x, y);
    for (let i = 0; i < 9; i++) smoke.push({ x: wx(x), y: Y(x, y) + h, z: wz(y), dx: 58, dy: 48, dz: -8, from: 5, to: 36, life: 13, phase: i / 9 + r() * 0.05, r: 0.34, g: 0.29, b: 0.26, a: 0.55 });
  }
  const gear = (rad: number, teeth: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i < teeth; i++) for (const [k, v] of [[0, 0.88], [0.26, 0.88], [0.34, 1], [0.66, 1], [0.74, 0.88]]) { const a = ((i + k) / teeth) * Math.PI * 2; if (i || k) s.lineTo(Math.cos(a) * v * rad, Math.sin(a) * v * rad); else s.moveTo(v * rad, 0); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * rad * 0.52, Math.sin(a) * rad * 0.52, rad * 0.2, 0, Math.PI * 2, true); s.holes.push(h); }
    return laid(new THREE.ExtrudeGeometry(s, { depth: rad * 0.16, bevelEnabled: true, bevelSize: rad * 0.02, bevelThickness: rad * 0.02, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -rad * 0.08));
  };
  const bronze = new THREE.MeshStandardMaterial({ map: st.metal, color: 0xffd9a8, metalness: 0.45, roughness: 0.55 });
  for (const [x, y, rad, up, v] of [[1006, 288, 30, 25, 0.08], [1046, 292, 17, 15, -0.14]] as const) {
    const g = new THREE.Mesh(gear(rad, 20), bronze);
    g.position.set(wx(x), Y(x, y) + up, wz(y)); g.castShadow = true;
    spin.push({ o: g, axis: 'z', v }); group.add(g);
    put('stone', [box(7, up, 9, 0, 0, -5), box(5, up, 6, 0, 0, 6)], x, y);
  }
  for (let i = 0; i < 6; i++) smoke.push({ x: wx(840 + r() * 280), y: 72, z: wz(250 + r() * 110), dx: 30, dy: 3, dz: 4, from: 50, to: 80, life: 28, phase: r(), r: 1.05, g: 0.85, b: 0.62, a: 0.15 });

  // ---- 6 Temporal Peaks: snow blown from the summits, a storm that never leaves
  for (const [x, y] of [[196, 172], [108, 232], [318, 222], [172, 190], [240, 160]] as const) {
    const top = Y(x, y);
    for (let i = 0; i < 7; i++) smoke.push({ x: wx(x), y: top - 3, z: wz(y), dx: 86, dy: 9, dz: 8, from: 10, to: 46, life: 9, phase: i / 7, r: 1.0, g: 1.04, b: 1.12, a: 0.5 });
  }
  for (let i = 0; i < (rich ? 26 : 16); i++) smoke.push({ x: wx(-20 + r() * 190), y: 200 + r() * 24, z: wz(120 + r() * 110), dx: 40, dy: 0, dz: 4, from: 80, to: 104, life: 60, phase: r(), r: 0.2, g: 0.23, b: 0.33, a: 0.5, storm: true });
  for (let i = 0; i < (rich ? 260 : 130); i++) lights.push({ x: wx(60 + r() * 330), y: 205, z: wz(120 + r() * 240), dx: 60, dy: -170, dz: 10, life: 9 + r() * 6, size: 1.15, color: 0xdfeaff, glow: 0.8 });
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.5, 3.4), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  bolt.visible = false; bolt.frustumCulled = false; bolt.renderOrder = 6; group.add(bolt);
  const strike = () => {
    const mx = 60 + Math.random() * 220, my = 150 + Math.random() * 90, end = Y(mx, my), v: number[] = [];
    let x = wx(mx) - 20 + Math.random() * 40, y = 214;
    const seg = (x0: number, y0: number, x1: number, y1: number, w: number) => v.push(x0 - w, y0, 0, x0 + w, y0, 0, x1 - w * .8, y1, 0, x1 - w * .8, y1, 0, x0 + w, y0, 0, x1 + w * .8, y1, 0);
    for (let i = 10; i > 0; i--) {
      const ny = y - (y - end) / i, nx = x + (wx(mx) - x) / i + (Math.random() - 0.5) * 16;
      seg(x, y, nx, ny, 0.75);
      if (Math.random() < 0.35) seg(nx, ny, nx + (Math.random() - 0.5) * 34, ny - 14, 0.35);
      x = nx; y = ny;
    }
    bolt.geometry.dispose();
    bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    bolt.position.z = wz(my);
  };

  // ---- 7 Time Lab: white halls round the great ring and its core
  const steel = new THREE.MeshStandardMaterial({ map: st.metal, color: 0xcfe2f2, metalness: 0.5, roughness: 0.4 });
  const beam = (color: number, rad: number, h: number, x: number, y: number, z: number, k: number) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 20, 1, true).translate(0, h / 2, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(color) }, uTime: clock.time, tNoise: { value: d.tex.noise } },
      vertexShader: 'varying vec2 vUv; varying float vF; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 uC; uniform float uTime; uniform sampler2D tNoise; varying vec2 vUv; varying float vF; void main() { float n = texture2D(tNoise, vec2(vUv.x, vUv.y * 0.6 - uTime * 0.06)).g; gl_FragColor = vec4(uC, ${k.toFixed(2)} * pow(vF, 2.2) * (0.5 + n * 0.7) * smoothstep(1.0, 0.35, vUv.y)); }`,
    }));
    m.position.set(x, y, z); m.renderOrder = 4; group.add(m);
  };
  {
    const x = 1056, y = 92, g = Y(x, y);
    put('pale', [drum(34, 31, 5, 0, 0, 0, 32), drum(22, 20, 4, 0, 5, 0, 32)], x, y);
    const core = new THREE.Mesh(new THREE.SphereGeometry(8, 28, 20), new THREE.MeshStandardMaterial({ color: 0x0c2c3a, emissive: 0x35d6ff, emissiveIntensity: 1.1, roughness: 0.2 }));
    core.position.set(wx(x), g + 40, wz(y)); group.add(core); bob.push({ o: core, y: g + 40, p: 0 });
    for (const [rad, tilt, v] of [[28, 0.35, 0.16], [22, -0.5, -0.24], [16, 0.9, 0.34]] as const) {
      const ring = new THREE.Group(), body = new THREE.Mesh(laid(new THREE.TorusGeometry(rad, rad * 0.06, 8, 64)), steel);
      body.castShadow = true; ring.add(body); ring.position.copy(core.position); ring.rotation.set(tilt, 0, tilt * 0.6);
      spin.push({ o: ring, axis: 'y', v }); group.add(ring);
    }
    const glow = halo(0x4fdcff, 90, 0.42); glow.position.copy(core.position); group.add(glow);
    beam(0x55dcff, 4, 46, wx(x), g + 6, wz(y), 0.5);
    for (const [mx, my] of spots(7, rich ? 30 : 20, (a, b) => Math.hypot(a - x, (b - y) * 1.25) > 42, [800, 30, 400, 130], 4)) {
      const h = 9 + r() * 24, rad = 3 + r() * 3.4;
      put('pale', [drum(rad, rad * 0.9, h, 0, 0, 0, 18), new THREE.SphereGeometry(rad * 0.95, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, h, 0)], mx, my);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.98, rad * 0.98, 0.7, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x63d9f2 }));
      band.position.set(wx(mx), Y(mx, my) + h * 0.76, wz(my)); group.add(band);
      if (r() < 0.6) lights.push({ x: wx(mx), y: Y(mx, my) + h, z: wz(my), dx: 0, dy: 34, dz: 0, life: 4 + r() * 4, size: 1.8, color: 0x7fe9ff, glow: 1 });
    }
  }

  // ---- 8 Final Timeline: a dark star over broken ground, stones falling upward
  {
    const x = 320, y = 78, g = Y(x, y), at = new THREE.Vector3(wx(x), g + 66, wz(y));
    const star = new THREE.Mesh(new THREE.SphereGeometry(17, 40, 28), new THREE.ShaderMaterial({
      uniforms: { uTime: clock.time }, vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uTime; varying vec3 vN, vV; void main() { float f = 1.0 - max(0.0, dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vec3(0.004, 0.0, 0.01) + vec3(1.0, 0.24, 0.72) * pow(f, 4.0) * (0.9 + 0.15 * sin(uTime)), 1.0); }',
    }));
    star.position.copy(at); group.add(star);
    const disc = new THREE.Mesh(new THREE.RingGeometry(20, 42, 90, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: clock.time, tNoise: { value: d.tex.noise } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uTime; uniform sampler2D tNoise; varying vec2 vP; void main() { float d = length(vP), a = atan(vP.y, vP.x) / 6.2832; float n = texture2D(tNoise, vec2(a * 2.0 + uTime * 0.05 + 10.0 / d, d * 0.02)).g; float k = smoothstep(20.0, 23.0, d) * smoothstep(42.0, 24.0, d); gl_FragColor = vec4(mix(vec3(0.75, 0.1, 0.62), vec3(1.0, 0.62, 0.42), smoothstep(34.0, 21.0, d)), k * (0.12 + n * 0.6)); }',
    }));
    disc.position.copy(at); disc.rotation.set(0.3, 0, 0.22); disc.renderOrder = 4; group.add(disc);
    const glow = halo(0xff3da0, 110, 0.18); glow.position.copy(at); group.add(glow);
    beam(0xff58b4, 3, 60, at.x, g, at.z, 0.5);
    for (const [mx, my] of spots(8, rich ? 34 : 22, (a, b) => Math.hypot(a - x, b - y) > 14, [140, 22, 330, 110], 9)) {
      const h = 14 + r() * 34;
      put('dark', [drum(h * 0.11, h * 0.07, h * 0.6, 0, 0, 0, 6), new THREE.ConeGeometry(h * 0.085, h * 0.5, 6).translate(0, h * 0.85, 0), box(h * 0.2, h * 0.2, h * 0.16, h * 0.1)], mx, my, r() * 3, 1, (r() - 0.5) * 0.2);
    }
    const stone = laid(new THREE.IcosahedronGeometry(1, 1)), mat = new THREE.MeshLambertMaterial({ map: st.cliff, color: 0x7c6a80 });
    for (let i = 0; i < 26; i++) {
      const s = 2 + r() * 5, a = r() * 7, far = 40 + r() * 110, o = new THREE.Mesh(stone, mat);
      o.scale.set(s, s * (1.2 + r()), s); o.rotation.set(r() * 3, r() * 3, r() * 3);
      o.position.set(at.x + Math.cos(a) * far, g + 18 + r() * 70, at.z + Math.sin(a) * far * 0.6);
      bob.push({ o, y: o.position.y, p: r() * 6 }); group.add(o);
    }
    for (let i = 0; i < 70; i++) lights.push({ x: at.x + (r() - 0.5) * 260, y: g, z: at.z + (r() - 0.5) * 120, dx: 0, dy: 70, dz: 0, life: 6 + r() * 7, size: 1.7, color: r() < 0.6 ? 0xff5cae : 0xffa06a, glow: 1 });
  }

  // ---- 9 the Chrono Engine: a cathedral of time under turning rings of gold
  {
    const x = 665, y = 106, g = Y(x, y), gold = new THREE.MeshStandardMaterial({ map: st.metal, color: 0xffd787, emissive: 0x6a4410, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.4 });
    const parts: THREE.BufferGeometry[] = [box(66, 4, 34), box(26, 32, 18, 0, 4), box(12, 48, 12, 0, 4, 2)];
    for (const [a, b, h] of [[-19, 0, 34], [19, 0, 34], [-29, 4, 22], [29, 4, 22], [-11, 9, 28], [11, 9, 28]]) parts.push(box(6, h, 6, a, 4, b), new THREE.ConeGeometry(4.6, 15, 4).rotateY(Math.PI / 4).translate(a, h + 11.5, b));
    parts.push(new THREE.ConeGeometry(9, 28, 4).rotateY(Math.PI / 4).translate(0, 66, 2));
    put('pale', parts, x, y, 0, 1);
    for (const [rad, tilt, v] of [[46, 0.1, 0.07], [38, 0.5, -0.1], [30, -0.6, 0.14]] as const) {
      const ring = new THREE.Group(), body = new THREE.Mesh(laid(mergeGeometries([new THREE.TorusGeometry(rad, 0.9, 6, 90).toNonIndexed(), new THREE.TorusGeometry(rad - 3, 0.45, 6, 90).toNonIndexed()])!), gold);
      ring.add(body); ring.position.set(wx(x), g + 54, wz(y) - 6); ring.rotation.set(tilt, 0, 0);
      spin.push({ o: body, axis: 'z', v }); group.add(ring);
    }
    beam(0xffdf9a, 3.4, 120, wx(x), g + 70, wz(y) + 2, 0.55);
    const glow = halo(0xffd58a, 130, 0.34); glow.position.set(wx(x), g + 60, wz(y)); group.add(glow);
  }

  // ---- waterfalls: from the edge down into the clouds
  const falls: THREE.BufferGeometry[] = [];
  for (const [x, y0, w] of [[150, 560, 9], [236, 570, 13], [352, 575, 10], [430, 545, 6], [640, 600, 9], [742, 610, 14], [880, 610, 12], [955, 590, 8], [1130, 560, 8], [560, 385, 9], [655, 380, 7], [905, 370, 7], [660, 130, 10], [1010, 140, 8], [280, 300, 6]] as const) {
    let y = y0;
    const top0 = Y(x, y0);
    while (y < 719 && Y(x, y) > Math.min(top0, 60) - 9) y += 0.5;
    const top = Math.min(top0, Y(x, y - 3)) + 0.8, z = wz(y) + 1.5, h = top + 22, X = wx(x);
    const g = new THREE.PlaneGeometry(w, h, 4, 14), p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const down = 1 - (p.getY(i) + h / 2) / h; p.setX(i, p.getX(i) * (1 + down * 0.4)); p.setZ(i, 7 * Math.sqrt(Math.max(0, down)) + down * 7); }
    falls.push(g.translate(X, top - h / 2, z));
    for (let i = 0; i < 5; i++) smoke.push({ x: X + (r() - 0.5) * w, y: 2, z: z + 13, dx: (r() - 0.5) * 24, dy: 20, dz: 10, from: w * 1.4, to: w * 4, life: 6, phase: i / 5, r: 1, g: 1.03, b: 1.08, a: 0.42 });
  }
  const fall = new THREE.Mesh(mergeGeometries(falls)!, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: clock.time, tNoise: { value: d.tex.noise } },
    vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform sampler2D tNoise; varying vec2 vUv; varying vec3 vAt; void main() {
      float s = texture2D(tNoise, vec2(vAt.x * 0.05, vAt.y * 0.006 + uTime * 0.22)).b, f = texture2D(tNoise, vec2(vAt.x * 0.021 + 0.3, vAt.y * 0.004 + uTime * 0.16)).g;
      float side = smoothstep(0.0, 0.22, vUv.x + (f - 0.5) * 0.2) * smoothstep(1.0, 0.78, vUv.x + (s - 0.5) * 0.2);
      gl_FragColor = vec4(mix(vec3(0.42, 0.6, 0.78), vec3(1.05), smoothstep(0.25, 0.75, s * 0.6 + f * 0.5)), side * (0.45 + 0.6 * s) * smoothstep(0.0, 0.2, vUv.y));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  fall.renderOrder = 3; fall.name = 'falls'; group.add(fall);

  // ---- loose clouds drifting between the lands, and in front of them
  for (const [x, y] of [[520, 470], [560, 620], [430, 640], [1030, 640], [720, 440], [880, 420], [480, 180], [790, 190], [600, 210], [30, 420], [1240, 640], [120, 650], [420, 420], [1230, 250], [760, 40]] as const) {
    for (let i = 0; i < (rich ? 3 : 2); i++) smoke.push({ x: wx(x) + (r() - 0.5) * 70, y: 8 + r() * 16, z: wz(y) + (r() - 0.5) * 40, dx: 46, dy: 0, dz: 0, from: 80, to: 116, life: 70, phase: r(), r: CLOUD.lit.r, g: CLOUD.lit.g, b: CLOUD.lit.b, a: 0.55 });
  }

  // ---- everything that stands still, in a few pieces
  const looks: Record<keyof Bag, THREE.Material> = {
    stone: new THREE.MeshLambertMaterial({ map: st.masonry, color: 0xf2ead8 }), metal: bronze,
    pale: new THREE.MeshLambertMaterial({ map: st.paving, color: 0xffffff, emissive: 0x2a2c30 }),
    wood: new THREE.MeshLambertMaterial({ map: st.wood, color: 0xb08a70 }), dark: new THREE.MeshLambertMaterial({ map: st.cliff, color: 0x3a3038 }),
  };
  for (const k of Object.keys(bag) as (keyof Bag)[]) {
    if (!bag[k].length) continue;
    const m = new THREE.Mesh(mergeGeometries(bag[k])!, looks[k]);
    m.castShadow = m.receiveShadow = true; m.name = k;
    group.add(m);
  }

  // ---- birds over the wood and the lake
  const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.8, 0, 0, 0.6, -2.4, 0, 0.5, 0, 0, -0.8, 2.4, 0, 0.5, 0, 0, 0.6], 3));
  const birds = new THREE.InstancedMesh(wing, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: clock.time },
    vertexShader: 'uniform float uTime; void main() { vec3 p = position; float s = instanceMatrix[3].x + instanceMatrix[3].z; p.y += abs(p.x) * 0.55 * sin(uTime * 7.0 + s); float a = uTime * 0.16 + s * 0.013; vec3 c = instanceMatrix[3].xyz; float R = 58.0 + mod(s * 7.0, 30.0); vec3 q = vec3(cos(a) * p.x - sin(a) * p.z, p.y, sin(a) * p.x + cos(a) * p.z); gl_Position = projectionMatrix * viewMatrix * vec4(c + vec3(cos(a) * R * 1.6, sin(uTime * 0.4 + s) * 4.0, sin(a) * R) + q, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(0.05, 0.055, 0.07, 1.0); }',
  }), 22);
  for (let i = 0; i < 22; i++) birds.setMatrixAt(i, new THREE.Matrix4().setPosition(wx(i < 13 ? 250 : 800) + (r() - 0.5) * 26, (i < 13 ? 104 : 96) + r() * 14, wz(i < 13 ? 480 : 540) + (r() - 0.5) * 22));
  birds.frustumCulled = false; group.add(birds);

  // far puffs first, so near ones lie over them
  smoke.sort((a, b) => a.z - b.z);
  group.add(puffs(smoke, d.tex.noise, clock), motes(lights, clock, unit));

  let next = 3, left = 0;
  return {
    group,
    tick(t, dt) {
      for (const s of spin) s.o.rotation[s.axis] += s.v * dt;
      for (const b of bob) b.o.position.y = b.y + Math.sin(t * 0.5 + b.p) * 2.4;
      if (calm) return; // no flashes for players who asked for less motion
      if (t > next) { strike(); left = 0.42; next = t + 5 + Math.random() * 7; }
      left = Math.max(0, left - dt);
      const f = left > 0 ? Math.abs(Math.sin(left * 24)) * (left / 0.42) : 0;
      clock.flash.value = f * 0.55; bolt.visible = left > 0.12; (bolt.material as THREE.MeshBasicMaterial).opacity = Math.min(1, f * 1.6);
    },
  };
}
