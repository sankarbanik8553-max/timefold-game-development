import * as THREE from 'three';
import { CharacterModel } from '../characters/CharacterModel';
import type { SwingPose } from '../characters/WeaponModel';
import { TimeSpearView } from '../bosses/TimeSpearView';
import type { OpenSim } from './OpenSim';

const FLY: SwingPose = { right: -0.45, left: -0.5, bend: 0.15, twist: 0, lead: 0, weight: 0.9 };
const HOVER: SwingPose = { right: 0.55, left: 0.6, bend: 0.3, twist: 0, lead: 0, weight: 0.7 };
const GUARD: SwingPose = { right: 1.75, left: 1.3, bend: 1.15, twist: 0.35, lead: 0.5, weight: 1 };
const DASH: SwingPose = { right: -0.7, left: -0.8, bend: 0.1, twist: 0, lead: 0, weight: 0.8 };
const TRAIL = 14;
interface Rig { poseSwing(p: SwingPose, forward: THREE.Vector3): void; bone(name: string): THREE.Object3D | null }

/**
 * OPEN TEST PLACE. Aaron, free to turn any way. The rig has no clips for flying, guarding or
 * dashing, so the body is tilted as a whole and the arms are aimed in code.
 */
export class HeroFree {
  readonly root = new THREE.Group();
  readonly model = new CharacterModel('aaron');
  private lean = new THREE.Group();
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private spread = 0;
  private fast = 0;
  private fwd = new THREE.Vector3();
  /** The scarf: a ribbon on the ground, two wings in the sky. */
  private wings: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private trail: THREE.Mesh;
  private trailPos: THREE.BufferAttribute;
  private trailCol: THREE.BufferAttribute;
  private past: { p: THREE.Vector3; a: number }[] = [];
  private spear: THREE.Object3D | null = null;
  private bubble: THREE.Mesh;
  private bubbleMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.lean.add(this.model.root);
    this.root.add(this.lean);
    scene.add(this.root);
    // two sheets of 6 by 3 cells, one for each side
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(2 * 7 * 4 * 3), 3);
    for (let s = 0; s < 2; s++) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const a = s * 28 + i * 4 + j; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    g.setAttribute('position', this.pos).setIndex(idx);
    this.wings = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc8232c, emissive: 0x6a0c14, emissiveIntensity: 0.55, roughness: 0.8, side: THREE.DoubleSide }));
    this.wings.frustumCulled = false;
    this.wings.castShadow = true;
    this.lean.add(this.wings);

    const t = new THREE.BufferGeometry(), ti: number[] = [];
    this.trailPos = new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3);
    this.trailCol = new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3);
    for (let i = 0; i < TRAIL - 1; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    t.setAttribute('position', this.trailPos).setAttribute('color', this.trailCol).setIndex(ti);
    this.trail = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);

    this.bubbleMat = new THREE.MeshBasicMaterial({ color: 0x7ee8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 14, -0.95, 1.9, 0.75, 1.5), this.bubbleMat);
    this.bubble.position.y = 0.1;
    this.root.add(this.bubble);
  }

  get parts(): THREE.Object3D[] { return [this.root, this.trail]; }
  forget(): void { this.past.length = 0; }

  /** The second weapon hangs on the same hand as the blade. */
  private hold(sim: OpenSim): void {
    const blade = this.model.root.getObjectByName('weapon:chronoBlade');
    if (!blade) return;
    if (!this.spear) {
      const view = new TimeSpearView(0, 0), s = (view as unknown as { spear: THREE.Group }).spear;
      (view as unknown as { bands: THREE.Mesh[] }).bands.forEach((b) => { b.visible = false; });
      this.spear = new THREE.Group();
      this.spear.name = 'weapon:timeSpear';
      s.removeFromParent();
      s.scale.setScalar(0.72);
      s.position.set(0, -0.75, 0);
      s.rotation.set(0, 0, 0);
      this.spear.add(s);
    }
    if (this.spear.parent !== blade) blade.add(this.spear);
    const spear = sim.weapon === 'spear';
    for (const c of blade.children) c.visible = (c === this.spear) === spear;
  }

  /** `at`: the middle of the body as drawn. */
  update(dt: number, time: number, sim: OpenSim, at: THREE.Vector3): void {
    const fly = sim.mode === 'fly', dash = sim.dashLeft > 0, v = sim.vel, flat = Math.hypot(v.x, v.z);
    const want = Math.atan2(-sim.fz, sim.fx);
    let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const turn = d * Math.min(1, dt * (fly ? 6 : 13));
    this.yaw += turn;
    const k = Math.min(1, dt * 7);
    this.pitch += ((fly ? -Math.min(1.25, flat / 9.5) + Math.max(-0.6, Math.min(0.6, v.y * 0.045)) * Math.min(1, flat / 5) : dash ? -0.55 : 0) - this.pitch) * k;
    this.roll += ((fly ? Math.max(-0.7, Math.min(0.7, (turn / Math.max(dt, 0.001)) * 0.35)) : 0) - this.roll) * k;
    this.root.position.copy(at);
    this.root.rotation.y = this.yaw;
    this.lean.rotation.set(this.roll, 0, this.pitch, 'YZX');
    this.model.freeYaw = 0;
    this.hold(sim);
    const ground = sim.grounded && !dash;
    this.model.animate(dt, { speed: fly ? 0 : flat, grounded: ground || dash, vy: v.y });
    const rig = (this.model as unknown as { sculpt: Rig | null }).sculpt;
    this.fwd.set(sim.fx, 0, sim.fz);
    if (rig) {
      if (sim.guarding) rig.poseSwing(GUARD, this.fwd);
      else if (dash) rig.poseSwing(DASH, this.fwd);
      else if (fly) rig.poseSwing(flat > 3 ? FLY : HOVER, this.fwd);
    }
    this.model.setCorePulse(dash ? 0.9 : sim.fold && sim.fold.k < 1 ? 1 : fly ? 0.25 : 0);
    this.bubbleMat.opacity += ((sim.guarding ? 0.3 + Math.sin(time * 9) * 0.06 : 0) - this.bubbleMat.opacity) * Math.min(1, dt * 16);
    this.bubble.visible = this.bubbleMat.opacity > 0.01;
    this.drawWings(dt, time, fly || (sim.mode === 'walk' && !sim.grounded && v.y < -4.5 && v.y > -5.5), Math.min(1, Math.hypot(flat, v.y * 0.5) / 9));
    this.drawTrail(dt, at, dash || (fly && flat > 12));
  }

  private drawWings(dt: number, time: number, open: boolean, speed: number): void {
    this.spread += ((open ? 1 : 0) - this.spread) * Math.min(1, dt * 5);
    this.fast += (speed - this.fast) * Math.min(1, dt * 6);
    const s = this.spread, f = this.fast, beat = Math.sin(time * (3.2 + f * 2)) * (0.34 - f * 0.18) * s;
    for (let side = 0; side < 2; side++) for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
      const u = i / 6, w = j / 3, z = side ? 1 : -1, wave = Math.sin(time * 7 - u * 4 - w * 2 + side) * 0.05 * (0.3 + w);
      // wing: out to the side, swept back at the tip, cupped, beating slowly
      const chord = 0.85 * (1 - u * 0.72);
      const wx = -0.12 - u * u * 0.75 - w * chord, wy = 0.5 + Math.sin(u * 1.7) * 0.42 + beat * u * u * 1.6 - w * 0.12 + wave, wz = z * (0.1 + u * 1.75);
      // ribbon: both sheets hang from the neck and stream back
      const len = 0.35 + f * 0.75, rx = -0.1 - u * len, ry = 0.58 - u * u * (1 - f) * 0.65 - w * 0.13 + wave * 2, rz = z * (0.03 + u * 0.07) + wave;
      this.pos.setXYZ(side * 28 + i * 4 + j, rx + (wx - rx) * s, ry + (wy - ry) * s, rz + (wz - rz) * s);
    }
    this.wings.visible = f > 0.15 || s > 0.04;
    this.pos.needsUpdate = true;
    this.wings.geometry.computeVertexNormals();
  }

  private drawTrail(dt: number, at: THREE.Vector3, on: boolean): void {
    for (const p of this.past) p.a -= dt * 3.2;
    this.past = this.past.filter((p) => p.a > 0);
    if (on) this.past.unshift({ p: at.clone(), a: 1 });
    if (this.past.length > TRAIL) this.past.length = TRAIL;
    this.trail.visible = this.past.length > 1;
    if (!this.trail.visible) return;
    const last = this.past[this.past.length - 1];
    for (let i = 0; i < TRAIL; i++) {
      const p = this.past[i] ?? last, a = (this.past[i]?.a ?? 0) * 0.7, h = 0.5 * (1 - i / TRAIL) + 0.05;
      this.trailPos.setXYZ(i * 2, p.p.x, p.p.y + h, p.p.z); this.trailPos.setXYZ(i * 2 + 1, p.p.x, p.p.y - h, p.p.z);
      this.trailCol.setXYZ(i * 2, 0.1 * a, 0.75 * a, a); this.trailCol.setXYZ(i * 2 + 1, 0.05 * a, 0.4 * a, 0.7 * a);
    }
    this.trailPos.needsUpdate = this.trailCol.needsUpdate = true;
  }

  /** Crossing a seam moves the hero in one step: the trail must not be drawn across the land. */
  jump(): void { this.past.length = 0; }
}
