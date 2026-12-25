import * as THREE from 'three';
import { radialTexture } from '../environments/materials';
import { snowSwell } from '../environments/snowland';
import type { LevelDef } from '../levels/LevelData';
import { lite } from './glowLight';

const PRINTS = 140, LUMPS = 170, PUFFS = 26;
/** Metres between two footfalls at a run. */
const STRIDE = 0.86;
/** Seconds until fresh snow has filled a print. */
const FILLS = 14;

export interface Walker { x: number; feet: number; z: number; grounded: boolean; /** Metres a second downwards at the moment of landing. */ fall?: number }
interface Trail { x: number; z: number; far: number; side: number; air: boolean; vy: number; y: number }
interface Print { t: number }
interface Lump { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; t: number; floor: number }

/** Where snow lies on a level: the tops of its ground, its snow and its old stone. */
export function snowTop(def: LevelDef): (x: number, feet: number) => 'lies' | 'loose' | null {
  const tops = def.blocks.filter((b) => ['ground', 'snow', 'stone', 'ruinStone'].includes(b.style) && b.solid !== false).map((b) => ({ a: b.x - b.w / 2, b: b.x + b.w / 2, y: b.y + b.h / 2 }));
  const loose = (def.unstables ?? []).filter((u) => u.crumbles).map((u) => ({ a: u.x - u.w / 2, b: u.x + u.w / 2, y: u.y + u.h / 2 }));
  const on = (l: typeof tops, x: number, y: number) => l.some((t) => x >= t.a && x <= t.b && Math.abs(t.y - y) < 0.16);
  return (x, y) => (on(tops, x, y) ? 'lies' : on(loose, x, y) ? 'loose' : null);
}

/** Boot prints that stay in the snow and fill up again, and the snow every step throws up. */
export class SnowTracks {
  readonly root = new THREE.Group();
  private prints: THREE.InstancedMesh;
  private fade: THREE.InstancedBufferAttribute;
  private printAt: Print[] = Array.from({ length: PRINTS }, () => ({ t: FILLS }));
  private next = 0;
  private lumps: THREE.InstancedMesh;
  private lump: Lump[] = Array.from({ length: LUMPS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, t: 9, floor: 0 }));
  private nextLump = 0;
  private puffs: THREE.InstancedMesh;
  private puff: Lump[] = Array.from({ length: PUFFS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, t: 9, floor: 0 }));
  private nextPuff = 0;
  private trails = new Map<unknown, Trail>();
  private surface: ReturnType<typeof snowTop>;
  /** How many prints were ever made (tests). */
  made = 0;

  constructor(def: LevelDef) {
    this.surface = snowTop(def);
    const geo = new THREE.PlaneGeometry(0.56, 0.86).rotateX(-Math.PI / 2);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(PRINTS), 1);
    geo.setAttribute('aFade', this.fade);
    const look = { ...printMaps(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const mat = lite() ? new THREE.MeshLambertMaterial(look) : new THREE.MeshStandardMaterial({ ...look, roughness: 0.85 });
    mat.normalScale.set(1.5, 1.5);
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFade;\nvarying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = aFade;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;');
    };
    this.prints = new THREE.InstancedMesh(geo, mat, PRINTS);
    this.prints.receiveShadow = true;
    this.prints.renderOrder = 2;
    const crumb = new THREE.IcosahedronGeometry(1, 0), snow = { color: 0xf2f6fa, emissive: 0x8fa6bd, emissiveIntensity: 0.55 };
    this.lumps = new THREE.InstancedMesh(crumb, lite() ? new THREE.MeshLambertMaterial(snow) : new THREE.MeshStandardMaterial({ ...snow, roughness: 0.9 }), LUMPS);
    this.puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xf0f5fa, map: typeof document === 'undefined' ? null : radialTexture(), transparent: true, opacity: 0.3, depthWrite: false }), PUFFS);
    this.puffs.renderOrder = 7;
    for (const m of [this.prints, this.lumps, this.puffs]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < m.count; i++) m.setMatrixAt(i, NOWHERE);
      this.root.add(m);
    }
  }

  /** Follow one walker for a frame. `who` is any fixed object that stands for it. */
  walk(who: unknown, w: Walker, dt: number): void {
    let t = this.trails.get(who);
    if (!t) this.trails.set(who, t = { x: w.x, z: w.z, far: 0, side: 1, air: !w.grounded, vy: 0, y: w.feet });
    const dx = w.x - t.x, dz = w.z - t.z, went = Math.hypot(dx, dz);
    if (dt > 0 && !w.grounded) t.vy = (w.feet - t.y) / dt;
    t.y = w.feet;
    t.x = w.x; t.z = w.z;
    if (went > 1.5) { t.far = 0; t.air = !w.grounded; return; } // set down somewhere else
    if (!w.grounded) { t.air = true; return; }
    const on = this.surface(w.x, w.feet);
    if (!on) { t.air = false; return; }
    const heading = went > 0.002 ? Math.atan2(dx, dz) : Math.PI / 2, speed = dt > 0 ? went / dt : 0;
    if (t.air) {
      t.air = false;
      const hard = Math.min(1, Math.max(0, -t.vy - 2) / 12);
      if (hard > 0.05) {
        if (on === 'lies') { this.print(w.x + 0.05, w.feet, w.z - 0.13, Math.PI / 2, 1.12); this.print(w.x - 0.08, w.feet, w.z + 0.13, Math.PI / 2, 1.12); }
        this.throwUp(w.x, w.feet, w.z, 0, 0, Math.round(8 + hard * 16), 1.1 + hard * 1.5);
        for (let i = 0; i < 2 + hard * 4; i++) this.cloud(w.x, w.feet, w.z, (Math.random() - 0.5) * 2.4, 0.35 + hard * 0.5);
        t.far = 0;
        return;
      }
    }
    t.far += went;
    if (t.far < STRIDE || speed < 0.6) return;
    t.far = 0;
    t.side = -t.side;
    const nx = Math.cos(heading), nz = -Math.sin(heading); // sideways of the way he goes
    const x = w.x + nx * 0.12 * t.side, z = w.z + nz * 0.12 * t.side;
    if (on === 'lies') this.print(x, w.feet, z, heading, 1);
    const push = Math.min(1, speed / 6);
    this.throwUp(x, w.feet, z, -dx / went, -dz / went, Math.round(4 + push * 8), 0.8 + push * 1.5);
    this.cloud(x, w.feet, z, (-dx / went) * push, 0.3 + push * 0.3);
  }

  forget(who: unknown): void { this.trails.delete(who); }

  private print(x: number, feet: number, z: number, heading: number, size: number): void {
    const i = this.next;
    this.next = (i + 1) % PRINTS;
    this.printAt[i].t = 0;
    this.made++;
    E.set(0, heading + Math.PI, 0);
    this.prints.setMatrixAt(i, M.compose(P.set(x, feet + snowSwell(x, z) + 0.014, z), Q.setFromEuler(E), V.setScalar(size)));
    this.prints.instanceMatrix.needsUpdate = true;
  }

  private throwUp(x: number, y: number, z: number, bx: number, bz: number, n: number, power: number): void {
    for (let i = 0; i < n; i++) {
      const l = this.lump[this.nextLump];
      this.nextLump = (this.nextLump + 1) % LUMPS;
      const a = Math.random() * Math.PI * 2, out = Math.random() * power * (bx || bz ? 0.45 : 1);
      Object.assign(l, { x: x + Math.cos(a) * 0.08, y: y + 0.04, z: z + Math.sin(a) * 0.08, vx: bx * power * (0.5 + Math.random()) + Math.cos(a) * out, vy: power * (0.7 + Math.random() * 1.1), vz: bz * power * (0.5 + Math.random()) + Math.sin(a) * out, s: 0.014 + Math.random() ** 2 * 0.05, t: 0, floor: y + 0.02 });
    }
  }

  private cloud(x: number, y: number, z: number, vx: number, s: number): void {
    const l = this.puff[this.nextPuff];
    this.nextPuff = (this.nextPuff + 1) % PUFFS;
    Object.assign(l, { x, y: y + 0.08, z: z + 0.1, vx, vy: 0.35 + Math.random() * 0.3, vz: 0, s, t: 0, floor: y });
  }

  update(dt: number): void {
    if (dt <= 0) return;
    for (let i = 0; i < PRINTS; i++) {
      const p = this.printAt[i];
      if (p.t >= FILLS) continue;
      p.t += dt;
      this.fade.setX(i, p.t >= FILLS ? 0 : Math.min(1, (FILLS - p.t) / (FILLS * 0.6)));
    }
    this.fade.needsUpdate = true;
    for (let i = 0; i < LUMPS; i++) {
      const l = this.lump[i];
      if (l.t > 2.2) continue;
      l.t += dt;
      l.vy -= 9.8 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt;
      if (l.y < l.floor && l.vy < 0) { l.y = l.floor; l.vy = 0; l.vx *= Math.max(0, 1 - 7 * dt); l.vz *= Math.max(0, 1 - 7 * dt); } // rolls out and lies
      const s = l.s * Math.min(1, Math.max(0, 2.2 - l.t) / 0.7);
      this.lumps.setMatrixAt(i, l.t > 2.2 ? NOWHERE : M.compose(P.set(l.x, l.y, l.z), Q.setFromEuler(E.set(l.t * 7 * (l.vy ? 1 : 0) + i, i, 0)), V.set(s, s * 0.8, s)));
    }
    this.lumps.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < PUFFS; i++) {
      const l = this.puff[i];
      if (l.t > 0.7) continue;
      l.t += dt;
      const k = l.t / 0.7;
      l.x += l.vx * dt * (1 - k); l.y += l.vy * dt * (1 - k);
      const s = l.s * (0.7 + k * 1.8) * (k > 0.55 ? Math.max(0, 1 - (k - 0.55) / 0.45) : 1); // grows, then thins out
      this.puffs.setMatrixAt(i, k >= 1 ? NOWHERE : M.compose(P.set(l.x, l.y, l.z), Q.identity(), V.setScalar(s)));
    }
    this.puffs.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    for (const p of this.printAt) p.t = FILLS;
    for (let i = 0; i < PRINTS; i++) this.fade.setX(i, 0);
    this.fade.needsUpdate = true;
    this.trails.clear();
  }
}

const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), V = new THREE.Vector3();

/** A boot pressed into snow: colour with shade in the hollow, and the relief of it with the snow pushed up around. */
function printMaps(): { map?: THREE.DataTexture; normalMap?: THREE.DataTexture } {
  const W = 96, H = 144, h = new Float32Array(W * H);
  const oval = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.hypot((x - cx) / rx, (y - cy) / ry);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / W - 0.5, y = (j + 0.5) / H - 0.5;
    const rough = 0.05 * Math.sin(x * 43 + y * 19) + 0.04 * Math.sin(y * 61 - x * 27);
    const d = Math.min(oval(x, y, 0.015, 0.1, 0.21, 0.2), oval(x, y, 0, -0.17, 0.165, 0.13), oval(x, y, 0.005, -0.04, 0.145, 0.16)) + rough;
    const inside = 1 - Math.min(1, Math.max(0, (d - 0.78) / 0.3)), rim = Math.exp(-(((d - 1.32) / 0.2) ** 2));
    const tread = inside * 0.13 * (Math.sin(y * 74) > 0.1 ? 1 : 0) * (Math.abs(x) < 0.15 ? 1 : 0);
    h[j * W + i] = -inside + tread + rim * 0.42;
  }
  const at = (i: number, j: number) => h[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];
  const col = new Uint8Array(W * H * 4), nor = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const o = (j * W + i) * 4, v = at(i, j), deep = Math.max(0, -v), up = Math.max(0, v);
    const x = (i + 0.5) / W - 0.5, y = (j + 0.5) / H - 0.5, edge = Math.max(0, Math.min(1, (0.5 - Math.max(Math.abs(x), Math.abs(y))) / 0.08));
    col[o] = 234 - deep * 118; col[o + 1] = 239 - deep * 103; col[o + 2] = 245 - deep * 84;
    col[o + 3] = 255 * Math.min(1, deep * 1.5 + up * 1.5) * edge;
    const nx = (at(i - 1, j) - at(i + 1, j)) * 5, ny = (at(i, j - 1) - at(i, j + 1)) * 5, l = Math.hypot(nx, ny, 1);
    nor[o] = 128 + (nx / l) * 127; nor[o + 1] = 128 + (ny / l) * 127; nor[o + 2] = 128 + (1 / l) * 127; nor[o + 3] = 255;
  }
  const tex = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(d, W, H);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(col, true), normalMap: tex(nor, false) };
}
