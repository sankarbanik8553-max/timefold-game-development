import { LANES } from '../config/road';
import * as THREE from 'three';
import { glowLight } from '../effects/glowLight';
import { drawnAt } from '../utils/drawn';
import type { Guardian, Wave } from './Guardian';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GuardianDef } from './GuardianConfig';
import { gearGeometry } from '../environments/props';
import { withSculpt, type Sculpt } from '../enemies/SculptedEnemy';

/**
 * The keepers of the Time Spears. Look 'machine' is the Warden: iron instead of stone, a gear
 * for a halo, a boiler hatch for a core (barred while it is sealed), steam from the floor.
 * Otherwise the Stillwater Guardian. A sculpted body and fists (SculptedEnemy.ts) replace the simple
 * stone shapes once loaded; halo, core, shutters, ward and waves are always built here.
 * A tall Chronari statue of drowned stone and bronze: helm with a slit of light, a
 * tapering robe instead of legs, two free-floating stone fists, a halo ring at its
 * back and, behind two shutters on its chest, the core.
 *
 * It speaks the same telegraph language as every enemy: magenta glow + changing shape
 * + a strip on the ground showing the reach. New here: gold = open, strike now.
 */
const GLOW = new THREE.Color('#7ee8ff');
const HOT = new THREE.Color('#ff4fd8');
const GOLD = new THREE.Color('#ffd27a');
const MEMORY = new THREE.Color('#a98cff');
const WARD = { present: new THREE.Color('#4fd6ff'), past: new THREE.Color('#ffb45c') };
const lerp = THREE.MathUtils.lerp;

/** Cloudy white noise that tiles, for steam. Made once. */
let cloud: THREE.DataTexture | null = null;
function steamTexture(): THREE.DataTexture {
  if (cloud) return cloud;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  const TAU = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * TAU, v = (y / n) * TAU;
    const k = 0.5 + 0.2 * Math.sin(u * 2 + 1.7 * Math.sin(v)) + 0.18 * Math.sin(v * 3 + 2 * Math.sin(u * 2)) + 0.12 * Math.sin(u * 5 + v * 4);
    data.set([255, 255, 255, Math.max(0, Math.min(1, k)) * 255], (y * n + x) * 4);
  }
  cloud = new THREE.DataTexture(data, n, n);
  cloud.wrapS = cloud.wrapT = THREE.RepeatWrapping;
  cloud.magFilter = cloud.minFilter = THREE.LinearFilter;
  cloud.needsUpdate = true;
  return cloud;
}
/** Upright sheets, 1 high, that fade out at the sides and the top and widen upwards. */
function steamGeometry(half: number): THREE.BufferGeometry {
  const sheets = [-0.35, 0, 0.35].map((z) => {
    const g = new THREE.PlaneGeometry(2, 1, 8, 8).translate(0, 0.5, z);
    const p = g.attributes.position, uv = g.attributes.uv;
    const color = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      color.set([1, 1, 1, (1 - x * x) * Math.min(1, (1 - y) * 2.2)], i * 4);
      p.setX(i, x * half * (0.95 + 0.4 * y));
      uv.setXY(i, uv.getX(i) * 0.7 + z, uv.getY(i) * 1.6 + z * 2);
    }
    return g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  });
  return mergeGeometries(sheets)!;
}

interface WaveMesh { group: THREE.Group; mat: THREE.MeshBasicMaterial; foam: THREE.MeshBasicMaterial }

export class GuardianView {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private fists: THREE.Group[] = [];
  private shutters: THREE.Mesh[] = [];
  private halo: THREE.Mesh;
  private core: THREE.Mesh;
  private ward: THREE.Mesh;
  private light = glowLight('#7ee8ff', 0, 7, 2);
  private stone = new THREE.MeshStandardMaterial({ color: '#3d545f', roughness: 0.85, flatShading: true, transparent: true, emissive: '#0b1c26' });
  private bronze = new THREE.MeshStandardMaterial({ color: '#b08a3e', metalness: 0.65, roughness: 0.4, transparent: true, emissive: '#2a1a00' });
  private glow = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true });
  private coreMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true });
  private wardMat = new THREE.MeshBasicMaterial({ color: WARD.present, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending });
  private wardLine = new THREE.LineBasicMaterial({ color: WARD.present, transparent: true, opacity: 0 });
  private reachMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private reach: THREE.Mesh;
  private laneMat = this.reachMat.clone(); // the path of a wave
  private lanes: THREE.Mesh[] = [];
  /** 'chorus': the two paths that will sing, and the quiet one. */
  private song: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false });
  private waves: WaveMesh[] = [];
  private waveGeo = (() => {
    const s = new THREE.Shape(); // a curling crest, 0.75 high, running toward +x
    s.moveTo(-0.9, 0);
    s.quadraticCurveTo(-0.3, 0.12, -0.12, 0.55);
    s.quadraticCurveTo(0.0, 0.86, 0.36, 0.7);
    s.quadraticCurveTo(0.12, 0.62, 0.16, 0.4);
    s.quadraticCurveTo(0.2, 0.12, 0.42, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: false }).translate(0, 0, -0.9);
  })();
  /** Sculpted body and fists, once loaded. */
  private sculpts: Sculpt[] = [];
  /** Where the core sits, and how big it is, in the body in use. */
  private coreSize = 1;
  private shutterX = [0.12, 0.36];
  private tint = new THREE.Color();
  private hitT = 0;
  private wake = 0;
  private openK = 0;
  private machine: boolean;
  /** Bars across the hatch while it is sealed. */
  private bars = new THREE.Group();
  /** Look 'echo': the two false figures (copies that follow the body), and the remembered blows. */
  private echoLook: boolean;
  private falseOnes: { root: THREE.Group; pairs: [THREE.Object3D, THREE.Object3D][]; show: number }[] = [];
  private copied = -1;
  /** The figures of False Echoes grow out of the air together: nothing tells which one is real. */
  private grown = 1;
  private lastX = NaN;
  private marks: { group: THREE.Group; ring: THREE.MeshBasicMaterial; blow: THREE.MeshBasicMaterial; column: THREE.Mesh; up: number }[] = [];
  private vents: { grate: THREE.MeshBasicMaterial; column: THREE.Mesh; mat: THREE.MeshBasicMaterial; steam: number }[] = [];

  constructor(private scene: THREE.Scene, def: GuardianDef) {
    this.machine = def.look === 'machine';
    this.echoLook = def.look === 'echo';
    if (this.echoLook) {
      this.stone.color.set('#5d4f8c');
      this.stone.emissive.set('#1c1040');
      this.bronze.color.set('#9a8bd8');
    }
    if (this.machine) {
      this.stone.color.set('#5a4d43');
      this.stone.emissive.set('#1a0f08');
      this.bronze.color.set('#8a6334');
    }
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = true;
      parent.add(o);
      return o;
    };
    const b = this.body;
    // robe of drowned stone, belt, chest, shoulders
    add(b, new THREE.CylinderGeometry(0.36, 0.7, 1.05, 8), this.stone, 0, 0.62);
    add(b, new THREE.TorusGeometry(0.38, 0.05, 6, 20), this.bronze, 0, 1.13).rotation.x = Math.PI / 2;
    add(b, new THREE.CylinderGeometry(0.62, 0.36, 0.78, 8), this.stone, 0, 1.53);
    for (const s of [-1, 1]) {
      const sh = add(b, new THREE.SphereGeometry(0.34, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.stone, s * 0.66, 1.76);
      sh.scale.set(1, 0.85, 1.1);
      sh.rotation.z = -s * 0.35;
      add(b, new THREE.TorusGeometry(0.33, 0.04, 6, 18), this.bronze, s * 0.66, 1.77).rotation.set(Math.PI / 2, -s * 0.35, 0);
    }
    // helm: a tall mask with a crest and a slit of light
    add(b, new THREE.CylinderGeometry(0.2, 0.26, 0.42, 6), this.stone, 0, 2.18);
    add(b, new THREE.ConeGeometry(0.22, 0.3, 6), this.bronze, 0, 2.53);
    add(b, new THREE.BoxGeometry(0.05, 0.34, 0.05), this.bronze, 0, 2.12, 0.25);
    for (const s of [-1, 1]) add(b, new THREE.BoxGeometry(0.13, 0.045, 0.05), this.glow, s * 0.1, 2.23, 0.24).rotation.z = s * 0.25;
    const simple = [...b.children];
    // halo ring with eight hour marks
    this.halo = add(b, new THREE.TorusGeometry(0.85, 0.045, 8, 48), this.bronze, 0, 2.05, -0.4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(this.halo, new THREE.OctahedronGeometry(i % 2 ? 0.05 : 0.09), i % 2 ? this.bronze : this.glow, Math.sin(a) * 0.85, Math.cos(a) * 0.85);
    }
    // the core behind two shutters
    this.core = add(b, new THREE.IcosahedronGeometry(0.2, 1), this.coreMat, 0, 1.52, 0.52);
    this.core.name = 'guardian-core';
    for (const s of [-1, 1]) this.shutters.push(add(b, new THREE.BoxGeometry(0.24, 0.5, 0.08), this.bronze, s * 0.12, 1.52, 0.66));
    // water runes on the robe
    for (const x of [-0.24, 0, 0.24]) simple.push(add(b, new THREE.BoxGeometry(0.035, 0.34, 0.03), this.glow, x, 0.7, 0.55));
    for (const r of simple.slice(-3)) r.rotation.x = -0.3;
    for (let i = 0; i < 2; i++) {
      const f = new THREE.Group();
      add(f, new THREE.DodecahedronGeometry(0.33), this.stone, 0, 0).scale.set(1, 1.05, 0.9);
      add(f, new THREE.TorusGeometry(0.29, 0.055, 6, 18), this.bronze, 0, 0.24).rotation.x = Math.PI / 2;
      add(f, new THREE.BoxGeometry(0.34, 0.06, 0.06), this.glow, 0, -0.05, 0.28);
      this.fists.push(f);
      b.add(f);
    }
    if (this.machine) this.buildMachine(b, simple, def);
    else withSculpt('guardian-body', 'guardian-body', 0.3, () => true, (s) => {
      for (const o of simple) o.visible = false;
      const body = new THREE.Group();
      body.scale.set(1.18, 1, 1.18);
      body.add(s.mesh);
      b.add(body);
      this.sculpts.push(s);
      for (const k of [-1, 1]) add(b, new THREE.BoxGeometry(0.075, 0.03, 0.04), this.glow, k * 0.055, 2.34, 0.17).rotation.z = k * 0.2;
      // the core sits in the socket carved in its chest
      this.core.position.set(0, 1.875, 0.27);
      this.coreSize = 0.55;
      this.shutterX = [0.045, 0.17];
      for (const m of this.shutters) {
        m.scale.set(0.38, 0.42, 0.5);
        m.position.set(m.position.x, 1.875, 0.34);
      }
    }, this.echoLook ? '#9c8ce8' : undefined);
    if (this.echoLook) this.buildEchoes(def);
    withSculpt('guardian-fist', 'guardian-fist', 0.3, () => true, (s) => {
      this.fists.forEach((f, i) => {
        for (const o of f.children) o.visible = false;
        const one = i ? new THREE.Mesh(s.mesh.geometry, s.mat) : s.mesh;
        if (i) {
          one.position.copy(s.mesh.position);
          one.quaternion.copy(s.mesh.quaternion);
          one.scale.copy(s.mesh.scale);
        }
        const hand = new THREE.Group();
        hand.scale.x = i ? -1 : 1; // a left and a right
        hand.add(one);
        one.castShadow = true;
        f.add(hand);
      });
      this.sculpts.push(s);
    }, this.machine ? '#8c7767' : this.echoLook ? '#9c8ce8' : undefined);
    const wardGeo = new THREE.IcosahedronGeometry(1.65, 1);
    this.ward = new THREE.Mesh(wardGeo, this.wardMat);
    this.ward.name = 'guardian-ward';
    this.ward.add(new THREE.LineSegments(new THREE.EdgesGeometry(wardGeo), this.wardLine));
    this.ward.position.y = def.height * 0.51;
    this.ward.scale.setScalar(def.height / 2.65);
    this.reach = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), this.reachMat);
    this.reach.name = 'guardian-reach';
    this.reach.rotation.x = -Math.PI / 2;
    this.reach.position.set(0, 0.34, 0.75);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.22), this.laneMat);
      l.rotation.x = -Math.PI / 2;
      l.position.set(s * 4.9, 0.33, 0.75);
      this.lanes.push(l);
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28), this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.y = 0.5;
    shadow.position.y = 0.215;
    this.light.position.set(0, 1.5, 1.4);
    this.root.add(b, this.ward, this.reach, ...this.lanes, shadow, this.light);
    if (def.phases.some((p) => p.attacks.includes('chorus'))) for (const z of LANES) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ff6fd8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.5).rotateX(-Math.PI / 2), mat);
      mesh.name = 'guardian-song';
      mesh.position.set(0, 0.07, z);
      this.root.add(mesh);
      this.song.push({ mesh, mat });
    }
    this.root.name = 'guardian';
    this.floor = def.arena.groundY;
    scene.add(this.root);
  }

  /** The Echo Guardian: rings and columns of violet light for the blows it remembers. */
  private buildEchoes(def: GuardianDef): void {
    const half = def.recall?.halfWidth ?? 1.5;
    const ringGeo = new THREE.RingGeometry(half - 0.16, half, 40).rotateX(-Math.PI / 2);
    const colGeo = steamGeometry(half);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.MeshBasicMaterial({ color: '#b49cff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const blow = new THREE.MeshBasicMaterial({ color: '#d9c8ff', map: steamTexture(), vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      const group = new THREE.Group();
      group.name = 'guardian-mark';
      const flat = new THREE.Mesh(ringGeo, ring);
      flat.scale.z = 0.5;
      const column = new THREE.Mesh(colGeo, blow);
      group.add(flat, column);
      this.scene.add(group);
      this.marks.push({ group, ring, blow, column, up: 0 });
      if (i < 2) {
        const root = new THREE.Group();
        root.name = 'guardian-false';
        this.scene.add(root);
        this.falseOnes.push({ root, pairs: [], show: 0 });
      }
    }
  }

  /** The false figures move exactly as the body does; Echo Sight wipes them away. */
  private syncEchoes(g: Guardian, dt: number, elapsed: number, still: boolean, echo: number): void {
    if (this.copied !== this.sculpts.length) { // the body has changed (its sculpt arrived): copy it again
      this.copied = this.sculpts.length;
      for (const f of this.falseOnes) {
        f.root.clear();
        f.pairs = [];
        const twin = this.body.clone();
        const walk = (a: THREE.Object3D, b: THREE.Object3D) => {
          f.pairs.push([a, b]);
          a.children.forEach((c, i) => walk(c, b.children[i]));
        };
        walk(this.body, twin);
        twin.traverse((o) => { o.castShadow = false; }); // the tell: no shadow
        f.root.add(twin);
      }
    }
    const spots = g.def.echoSpots ?? [];
    if (Math.abs(g.x - this.lastX) > 2) {
      this.grown = 0;
      for (const f of this.falseOnes) f.show = 0;
    }
    this.lastX = g.x;
    this.grown = Math.min(1, this.grown + (1 - this.grown) * Math.min(1, dt * 9) + 0.001);
    this.body.scale.set(this.grown, 0.7 + 0.3 * this.grown, this.grown);
    this.falseOnes.forEach((f, i) => {
      const x = g.decoys.find((d) => d === spots.filter((v) => v !== g.x)[i]);
      f.show += ((x !== undefined && echo < 0.35 ? 1 : 0) - f.show) * Math.min(1, dt * 9);
      f.root.visible = f.show > 0.03;
      if (!f.root.visible) return;
      if (x !== undefined) f.root.position.set(x, g.y, 0);
      f.root.scale.set(f.show, 0.7 + 0.3 * f.show, f.show);
      for (const [a, b] of f.pairs) {
        b.position.copy(a.position);
        b.quaternion.copy(a.quaternion);
        b.scale.copy(a.scale);
        b.visible = a.visible;
      }
    });
    const calls = g.attack === 'recall' && (g.state === 'windup' || g.state === 'strike');
    const foreseen = g.state === 'approach' && g.nextAttack === 'recall' && echo > 0.3;
    this.marks.forEach((m, i) => {
      const x = g.fighting ? g.marks[i] : undefined;
      m.group.visible = x !== undefined || m.up > 0.01;
      if (x !== undefined) m.group.position.set(x, g.y + 0.04, 0.35);
      const blow = x !== undefined && calls && g.state === 'strike';
      m.up = blow ? 1 : Math.max(calls && x !== undefined ? 0.14 * g.telegraph : 0, m.up - dt * 2.8);
      const beat = still ? 1 : 0.8 + 0.2 * Math.sin(elapsed * (calls ? 18 : 3));
      m.ring.opacity = x === undefined ? 0 : (calls ? 0.5 + 0.5 * g.telegraph : foreseen ? 0.6 : 0.3) * beat;
      m.ring.color.set('#b49cff').lerp(HOT, calls ? 0.4 + 0.6 * g.telegraph : 0);
      m.column.scale.set(1, Math.max(0.01, (g.def.recall?.height ?? 2.6) * m.up), 1);
      m.blow.opacity = Math.min(1, m.up * 1.2);
      m.blow.color.set('#d9c8ff').lerp(HOT, calls ? 0.35 : 0);
    });
  }

  /** The Warden: its sculpt, the gear at its back, the barred hatch and the grates in the floor. */
  private buildMachine(b: THREE.Group, simple: THREE.Object3D[], def: GuardianDef): void {
    const HATCH = 1.84;
    b.remove(this.halo);
    this.halo = new THREE.Mesh(gearGeometry(), this.bronze);
    this.halo.position.set(0, 2.15, -0.72);
    this.halo.scale.setScalar(1.5);
    b.add(this.halo);
    for (const o of simple) o.scale.multiplyScalar(1.2); // the plain shapes until the sculpt is here
    this.core.position.set(0, HATCH, 0.6);
    this.coreSize = 1.45;
    this.shutterX = [0.15, 0.46];
    for (const m of this.shutters) {
      m.scale.set(1.25, 1.25, 0.8);
      m.position.set(m.position.x, HATCH, 0.74);
    }
    for (const r of [-0.72, 0.72]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.13, 0.09), this.stone);
      bar.rotation.z = r;
      this.bars.add(bar);
      for (const s of [-1, 1]) {
        const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), this.glow);
        bolt.position.set(Math.cos(r) * 0.42 * s, Math.sin(r) * 0.42 * s, 0.06);
        this.bars.add(bolt);
      }
    }
    this.bars.name = 'guardian-bars';
    this.bars.position.set(0, HATCH, 0.84);
    this.bars.visible = false;
    b.add(this.bars);
    withSculpt('warden-body', 'warden-body', 0.3, () => true, (s) => {
      for (const o of simple) o.visible = false;
      b.add(s.mesh);
      this.sculpts.push(s);
    });

    const v = def.vents;
    if (!v) return;
    const iron = new THREE.MeshStandardMaterial({ color: '#2c2622', metalness: 0.5, roughness: 0.6 });
    const frame = new THREE.BoxGeometry(v.halfWidth * 2 + 0.2, 0.06, 1.7);
    const slot = new THREE.PlaneGeometry(0.12, 1.4).rotateX(-Math.PI / 2);
    const cone = steamGeometry(v.halfWidth);
    const cloudy = steamTexture();
    for (const x of v.xs) {
      const g = new THREE.Group();
      g.name = 'steam-grate';
      g.position.set(x, def.arena.groundY + 0.02, 0.1);
      const grate = new THREE.MeshBasicMaterial({ color: '#120d0a' });
      g.add(new THREE.Mesh(frame, iron));
      for (let i = -2; i <= 2; i++) {
        const m = new THREE.Mesh(slot, grate);
        m.position.set(i * 0.26, 0.035, 0);
        g.add(m);
      }
      const mat = new THREE.MeshBasicMaterial({ color: '#f3f0ff', map: cloudy, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      const column = new THREE.Mesh(cone, mat);
      column.visible = false;
      g.add(column);
      this.scene.add(g);
      this.vents.push({ grate, column, mat, steam: 0 });
    }
  }

  /** The grates that are about to blow glow and leak; then the steam stands up from them. */
  private syncVents(g: Guardian, dt: number, elapsed: number, still: boolean, echo: number): void {
    const v = g.def.vents;
    if (!v || !this.vents.length) return;
    const active = g.attack === 'vents' && (g.state === 'windup' || g.state === 'strike');
    const next = g.state === 'approach' && g.nextAttack === 'vents' && echo > 0.3; // Echo Sight sees the next set
    if (!still) steamTexture().offset.y = -(elapsed * 2.4) % 1; // it shoots upwards
    this.vents.forEach((o, i) => {
      const lit = active && i % 2 === g.ventSet;
      const soon = next && i % 2 !== g.ventSet;
      const blow = lit && g.state === 'strike';
      o.steam = blow ? 1 : Math.max(lit ? 0.16 * g.telegraph : 0, o.steam - dt * 2.6);
      const flash = still ? 1 : 0.75 + 0.25 * Math.sin(elapsed * 18);
      o.grate.color.set('#120d0a').lerp(HOT, blow ? 1 : lit ? (0.45 + 0.55 * g.telegraph) * flash : soon ? 0.35 * echo : 0);
      o.column.visible = o.steam > 0.01;
      o.column.scale.set(1 + 0.25 * (1 - o.steam), v.height * Math.min(1, o.steam * 1.4), 1 + 0.25 * (1 - o.steam));
      o.mat.opacity = Math.min(1, o.steam * 1.3);
      o.mat.color.set('#f3f0ff').lerp(HOT, blow || lit ? 0.3 : 0);
    });
  }

  hit(): void { this.hitT = 0.22; }

  /** `echo`: Echo Sight strength; shows the reach of the attack that is still to come. */
  update(g: Guardian, dt: number, elapsed: number, still: boolean, echo: number): void {
    const s = g.state;
    const t = still ? 0 : elapsed;
    this.hitT = Math.max(0, this.hitT - dt);
    const awake = s === 'asleep' || s === 'discover' ? 0 : 1;
    this.wake += (awake - this.wake) * Math.min(1, dt * 2.6);
    this.openK += ((s === 'open' ? 1 : 0) - this.openK) * Math.min(1, dt * 10);
    const w = this.wake;
    const heat = s === 'strike' ? 1 : g.telegraph;

    this.root.visible = s !== 'fallen';
    // asleep it stands back beside the shrine; awake it steps onto the path
    const at = drawnAt(g);
    this.root.position.set(at.x, at.y, lerp(-1.25, 0, w));
    const fall = s === 'falling' ? Math.min(1, g.t / 1.6) : 0;
    const quake = s === 'shift' && !still ? Math.sin(elapsed * 50) * 0.05 : 0;
    this.body.position.set(quake, w * (0.16 + Math.sin(t * 1.5) * 0.05) - fall * 0.7 - this.openK * 0.1, 0);
    this.body.rotation.set(this.openK * 0.12, g.facing * 0.38 * w, fall * 0.35 * -g.facing);

    // fists: at rest beside it; raised and swelling in the wind-up; down on the ground after
    this.fists.forEach((f, i) => {
      const side = i ? 1 : -1;
      const wide = this.machine ? 1.42 : 1;
      let x = side * wide * lerp(0.72, 0.95, w);
      let y = lerp(0.9, 1.2, w) + Math.sin(t * 1.8 + i * 2) * 0.05 * w;
      const slam = g.attack !== 'wave'; // calling the steam looks like a small slam: both fists down
      if (s === 'windup') {
        const k = Math.min(1, g.telegraph * 1.6);
        x = slam ? side * wide * lerp(0.95, 0.7, k) : lerp(x, g.facing * (0.5 + i * 0.35), k);
        y = lerp(y, slam ? 2.75 : 1.9, k);
      } else if (s === 'strike') {
        x = slam ? side * 1.25 * wide : g.facing * (0.9 + i * 0.4);
        y = 0.34;
      } else if (s === 'open') y = lerp(y, 0.45, this.openK);
      f.position.x += (x - f.position.x) * Math.min(1, dt * (s === 'strike' ? 40 : 9));
      f.position.y += (y - f.position.y) * Math.min(1, dt * (s === 'strike' ? 40 : 9));
      f.scale.setScalar((this.machine ? 1.2 : 1) * (1 + 0.25 * heat));
    });
    if (this.machine) {
      // it walks: a heavy step from side to side instead of floating
      const step = s === 'approach' && !still ? Math.sin(elapsed * 5) : 0;
      this.body.position.y = Math.abs(step) * 0.07 - fall * 0.9 - this.openK * 0.06;
      this.body.rotation.z += step * 0.035;
      const shut = g.sealed ? 1 : 0;
      this.bars.visible = shut > 0;
      this.syncVents(g, dt, elapsed, still, echo);
    }
    this.halo.rotation.z = t * (0.15 + heat * 3) * w;
    this.shutters.forEach((m, i) => { m.position.x = (i ? 1 : -1) * lerp(this.shutterX[0], this.shutterX[1], this.openK); });
    this.core.scale.setScalar(this.coreSize * (1 + this.openK * (0.35 + 0.12 * Math.sin(elapsed * 9))));

    const lit = (0.12 + 0.88 * w) * (1 - fall);
    this.tint.copy(this.echoLook ? MEMORY : GLOW).lerp(HOT, heat);
    if (s === 'open') this.tint.lerp(GOLD, this.openK * 0.7);
    this.glow.color.copy(this.tint).multiplyScalar(lit);
    this.coreMat.color.copy(this.hitT > 0 ? new THREE.Color('#ffffff') : GOLD);
    this.coreMat.opacity = this.openK * (1 - fall);
    this.stone.emissive.set(this.hitT > 0 ? '#4c8ba0' : this.machine ? '#1a0f08' : this.echoLook ? '#1c1040' : '#0b1c26').lerp(HOT, heat * 0.1);
    for (const m of this.sculpts) m.set(1 - fall * fall, this.hitT > 0 ? 0.6 : heat * 0.45, this.hitT > 0 ? GLOW : HOT, 0.35 + 0.65 * w);
    this.light.color.copy(this.tint);
    this.light.intensity = (2.5 + 5 * heat + 5 * this.openK) * lit;
    for (const m of [this.stone, this.bronze, this.glow]) m.opacity = 1 - fall * fall;
    this.shadowMat.opacity = 0.45 * (1 - fall);

    // the ward: a sphere in the colour of the age it exists in
    const up = g.phase.ward && g.fighting && !g.wardCracked && s !== 'shift';
    const c = WARD[g.wardEra];
    this.wardMat.color.copy(c);
    this.wardLine.color.copy(c);
    const here = up && g.warded(this.era, false);
    this.wardMat.opacity += ((here ? 0.16 : up ? 0.02 : 0) - this.wardMat.opacity) * Math.min(1, dt * 8);
    this.wardLine.opacity += ((here ? 0.75 : up ? 0.12 : 0) - this.wardLine.opacity) * Math.min(1, dt * 8);
    this.ward.visible = this.wardLine.opacity > 0.01;
    this.ward.rotation.y = t * 0.5;

    // reach on the ground: the coming attack, or (Echo Sight) the one after it
    const foreseen = s === 'approach' && echo > 0.3;
    const a = foreseen ? g.nextAttack : g.attack;
    const strength = s === 'windup' ? 0.3 + 0.6 * g.telegraph : s === 'strike' ? 0.95 : foreseen ? 0.22 * echo : 0;
    const hits = a === 'slam' || a === 'tidebreak';
    this.reachMat.opacity = hits ? strength : 0;
    this.reach.scale.x = g.def.slam.reach * 2;
    this.laneMat.opacity = a === 'wave' || a === 'tidebreak' ? strength * 0.8 : 0;
    this.lanes.forEach((l, i) => { l.visible = a === 'tidebreak' || (i ? 1 : -1) === g.facing; });
    const beat = still ? 1 : 0.75 + 0.25 * Math.sin(t * 14);
    this.song.forEach(({ mesh, mat }, i) => {
      const on = g.attack === 'chorus' && (s === 'windup' || s === 'strike');
      mesh.position.x = g.facing * 10;
      mat.color.set(i === g.quiet ? '#7ee8ff' : '#ff6fd8');
      mat.opacity = on ? (i === g.quiet ? 0.12 : (0.2 + 0.45 * g.telegraph) * beat) : 0;
    });
    if (this.echoLook) this.syncEchoes(g, dt, elapsed, still, echo);
    this.syncWaves(g.waves, t);
  }

  /** The age the player is in, so waves and ward of the other age are only a shimmer. */
  era: 'present' | 'past' = 'present';

  private floor = 0;

  private syncWaves(waves: readonly Wave[], t: number): void {
    while (this.waves.length < waves.length) {
      const mat = new THREE.MeshBasicMaterial({ color: this.machine ? '#dcdcec' : this.echoLook ? '#a98cff' : '#49c8ea', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      const foam = new THREE.MeshBasicMaterial({ color: '#ff8fe6', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const group = new THREE.Group();
      group.name = 'guardian-wave';
      const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), foam);
      crest.rotation.x = Math.PI / 2;
      crest.position.set(0.33, 0.7, 0);
      group.add(new THREE.Mesh(this.waveGeo, mat), crest);
      this.scene.add(group);
      this.waves.push({ group, mat, foam });
    }
    this.waves.forEach((m, i) => {
      const w = waves[i];
      m.group.visible = Boolean(w);
      if (!w) return;
      const wall = w.lane !== undefined;
      m.group.position.set(w.x, this.floor, wall ? LANES[w.lane!] : 0.1);
      m.group.scale.set(w.dir, (wall ? 3.4 : 1) + 0.06 * Math.sin(t * 20), wall ? 0.95 : 1);
      const here = w.era === this.era;
      m.mat.opacity = here ? 0.7 : 0.12;
      m.foam.opacity = here ? 0.95 : 0.12;
    });
  }
}
