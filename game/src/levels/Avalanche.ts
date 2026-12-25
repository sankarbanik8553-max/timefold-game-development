import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { radialTexture, type Materials } from '../environments/materials';
import type { Era } from '../time/TimeState';
import { rng } from '../environments/props';
import type { AvalancheDef } from './LevelData';

const RUN = 6.2;
/** Farther behind him than this, it hurries, so it never drops out of sight. */
const NEAR = 6.5;
/** Nearer than this it loses pace, so one stumble is not the end. */
const CLOSE = 4;
/** Seconds from the crack to the moment it moves. */
const DROP = 0.9;

/** The avalanche of Level 21: where its front is, and the rolling snow to look at. */
export class Avalanche {
  readonly root = new THREE.Group();
  state: 'hanging' | 'falling' | 'spent' = 'hanging';
  front: number;
  private t = 0;
  private lumps: THREE.InstancedMesh;
  private at: { x: number; y: number; z: number; s: number; spin: number }[] = [];
  private dust: THREE.InstancedMesh;
  private dustMat: THREE.MeshBasicMaterial;
  private turn = 0;

  constructor(readonly def: AvalancheDef, M: Materials) {
    this.front = def.from;
    const r = rng(77);
    for (let i = 0; i < 150; i++) {
      const back = r() ** 1.3 * 19, tall = Math.min(7.5, 0.6 + back * 0.8);
      const s = 0.45 + r() * 1.1;
      this.at.push({ x: -back - s * 0.6, y: r() * tall, z: -9 + r() * 12.6, s, spin: (r() - 0.3) * 4 });
    }
    const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('normal').deleteAttribute('uv')), p = geo.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const f = 1 + 0.16 * Math.sin(p.getX(i) * 5 + p.getY(i) * 3) + 0.12 * Math.sin(p.getZ(i) * 7);
      uv.set([p.getX(i) * 0.5 + p.getZ(i) * 0.3, p.getY(i) * 0.5], i * 2);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    this.lumps = new THREE.InstancedMesh(geo, M.grass, this.at.length);
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xe6eef5, transparent: true, opacity: 0.34, depthWrite: false, map: typeof document === 'undefined' ? null : radialTexture() });
    this.dust = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.dustMat, 26);
    this.lumps.frustumCulled = this.dust.frustumCulled = false;
    this.dust.renderOrder = 6;
    this.root.add(this.lumps, this.dust);
    this.draw(0);
  }

  reset(): void {
    this.state = 'hanging';
    this.front = this.def.from;
    this.t = 0;
  }

  setEra(era: Era): void {
    this.root.visible = era === 'present';
  }

  /** One fixed step. 'woke' once, 'caught' when it has him, 'spent' when it lies still again. */
  step(dt: number, x: number, era: Era): 'woke' | 'caught' | 'spent' | null {
    const d = this.def;
    if (this.state === 'hanging') {
      if (era !== 'present' || x < d.wake || x > d.to) return null;
      this.state = 'falling';
      this.t = 0;
      return 'woke';
    }
    if (this.state === 'spent') return null;
    this.t += dt;
    if (this.t < DROP) return null;
    const gap = x - this.front;
    this.front += dt * (gap > NEAR ? RUN + 5 : gap > CLOSE ? d.speed : d.speed * 0.6);
    if (era === 'present' && x < this.front + 0.3) return 'caught';
    if (this.front < d.to) return null;
    this.front = d.to;
    this.state = 'spent';
    return 'spent';
  }

  /** How near it is to him, 0 to 1 (for the sound). */
  near(x: number): number { return this.state === 'falling' ? Math.max(0, 1 - (x - this.front) / 16) : 0; }

  update(dt: number): void {
    if (this.root.visible) this.draw(dt);
  }

  private draw(dt: number): void {
    const moving = this.state === 'falling';
    if (moving) this.turn += dt;
    const drop = this.state === 'hanging' ? 0 : Math.min(1, this.t / DROP);
    const lift = this.def.hang * (1 - drop * drop);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3();
    this.at.forEach((o, i) => {
      const hop = moving ? Math.abs(Math.sin(this.turn * 5 + i)) * 0.45 : 0;
      q.setFromEuler(e.set(i, 0, -this.turn * (3 + o.spin) - i * 0.7));
      this.lumps.setMatrixAt(i, m.compose(v.set(this.front + o.x, o.y + lift + hop, o.z), q, k.setScalar(o.s)));
    });
    this.lumps.instanceMatrix.needsUpdate = true;
    q.identity();
    for (let i = 0; i < this.dust.count; i++) {
      const o = this.at[i * 5], s = 2.6 + (i % 5) * 0.7 + Math.sin(this.turn * 3 + i) * 0.4;
      this.dust.setMatrixAt(i, m.compose(v.set(this.front + o.x * 0.55 + 0.4, o.y * 0.8 + lift + 0.7, 2.4 - (i % 6) * 1.4), q, k.setScalar(s)));
    }
    this.dust.instanceMatrix.needsUpdate = true;
    this.dustMat.opacity = moving ? 0.34 : 0.16;
  }
}
