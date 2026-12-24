import * as THREE from 'three';
import { CharacterModel } from '../characters/CharacterModel';
import type { SwingPose } from '../characters/WeaponModel';
import type { Body, Mode } from './moves';

const REACH: SwingPose = { right: 2.95, left: 2.95, bend: 0.15, twist: 0, lead: 0, weight: 1 };
const CLIMB: SwingPose = { right: 1.3, left: 1.3, bend: 0.8, twist: 0, lead: 0, weight: 0.9 };
const DASH: SwingPose = { right: -0.7, left: -0.8, bend: 0.1, twist: 0, lead: 0, weight: 0.8 };
const GLIDE: SwingPose = { right: 2.2, left: 2.1, bend: 0.25, twist: 0, lead: 0, weight: 1 };
const POSE: Partial<Record<Mode, SwingPose>> = { hang: REACH, climb: CLIMB, dash: DASH, glide: GLIDE };
const TRAIL = 16;

interface Rig { poseSwing(p: SwingPose, forward: THREE.Vector3): void }

/**
 * TEST ROOM ONLY. Aaron with the new moves. The rig has no clips for them, so the body is tilted
 * as a whole and the arms are aimed in code over the clips that exist. Proper clips would be a
 * paid asset and need the owner's yes.
 */
export class HeroView {
  readonly root = new THREE.Group();
  readonly model = new CharacterModel('aaron');
  private tilt = new THREE.Vector2();
  private fwd = new THREE.Vector3();
  /** The red scarf: a ribbon in the wind, spread wide as a wing while gliding. */
  private scarf: THREE.Mesh;
  private scarfPos: THREE.BufferAttribute;
  private spread = 0;
  private fast = 0;
  /** The short cyan trail of the air dash. */
  private trail: THREE.Mesh;
  private trailPos: THREE.BufferAttribute;
  private trailCol: THREE.BufferAttribute;
  private past: { x: number; y: number; z: number; a: number }[] = [];

  constructor(scene: THREE.Scene) {
    this.root.add(this.model.root);
    scene.add(this.root);
    const cols = 7, rows = 2;
    const g = new THREE.PlaneGeometry(1, 1, cols, rows);
    this.scarfPos = g.getAttribute('position') as THREE.BufferAttribute;
    this.scarf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc8232c, emissive: 0x5a0a10, emissiveIntensity: 0.5, roughness: 0.85, side: THREE.DoubleSide }));
    this.scarf.frustumCulled = false;
    this.scarf.castShadow = true;
    scene.add(this.scarf);

    const t = new THREE.BufferGeometry();
    this.trailPos = new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3);
    this.trailCol = new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3);
    t.setAttribute('position', this.trailPos).setAttribute('color', this.trailCol);
    const idx: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    t.setIndex(idx);
    this.trail = new THREE.Mesh(t, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);
  }

  get parts(): THREE.Object3D[] { return [this.root, this.scarf, this.trail]; }

  forget(): void { this.past.length = 0; }

  update(dt: number, time: number, b: Body, at: THREE.Vector3, bright: boolean): void {
    const mode = b.mode;
    const run = mode === 'up' || mode === 'side' || (b.move.grounded && Math.abs(b.move.vx) > 0.2);
    const speed = mode === 'up' ? 6 : Math.abs(b.move.vx);
    this.model.setFacing(b.facing);
    // the body leans with the move: flat to a wall it runs up, out from the wall it runs along
    const wantZ = mode === 'up' ? b.facing * 1.05 : mode === 'slide' ? b.facing * 0.18 : mode === 'dash' ? -b.facing * 1.05 : mode === 'glide' ? -b.facing * 0.5 : mode === 'climb' ? -b.facing * 0.35 : 0;
    const wantX = mode === 'side' ? 0.62 : 0;
    const k = Math.min(1, dt * 16);
    this.tilt.x += (wantX - this.tilt.x) * k;
    this.tilt.y += (wantZ - this.tilt.y) * k;
    this.root.position.copy(at);
    if (mode === 'side') this.root.position.z -= 0.75 * Math.min(1, this.tilt.x / 0.62);
    if (mode === 'up') this.root.position.x += b.facing * 0.12;
    this.root.rotation.set(this.tilt.x, 0, this.tilt.y);
    this.model.animate(dt, { speed: run || mode === 'dash' ? speed : mode === 'free' ? speed : 0, grounded: run || b.move.grounded || mode === 'hang' || mode === 'climb', vy: b.move.vy });
    const pose = POSE[mode];
    if (pose) {
      const rig = (this.model as unknown as { sculpt: Rig | null }).sculpt;
      rig?.poseSwing(pose, this.fwd.set(b.facing * 0.96, 0, 0.28).normalize());
    }
    this.model.setCorePulse(mode === 'dash' ? 0.9 : mode === 'glide' ? 0.25 : 0);
    this.drawScarf(dt, time, b, at, mode);
    this.drawTrail(dt, at, mode === 'dash', bright);
  }

  private drawScarf(dt: number, time: number, b: Body, at: THREE.Vector3, mode: Mode): void {
    const glide = mode === 'glide';
    this.spread += ((glide ? 1 : 0) - this.spread) * Math.min(1, dt * 9);
    this.fast += (Math.min(1, Math.hypot(b.move.vx, b.move.vy * 0.6) / 7) - this.fast) * Math.min(1, dt * 6);
    const s = this.spread, f = b.facing;
    // a ribbon from the neck, longer the faster he goes; gliding it opens over his raised hands
    const len = 0.35 + this.fast * 0.65 + s * 0.55;
    const width = 0.13 + s * 1.75;
    const nx = at.x - f * 0.1 + s * f * 0.55 - Math.sin(this.tilt.y) * 0.62, ny = at.y + 0.58 + s * 0.72, nz = at.z + 0.05;
    const drop = (1 - this.fast) * 0.75 * (1 - s);
    const cols = 8;
    for (let i = 0; i < this.scarfPos.count; i++) {
      const c = (i % cols) / (cols - 1), r = Math.floor(i / cols) / 2 - 0.5;
      const wave = Math.sin(time * (glide ? 9 : 7) - c * 5) * 0.09 * c * (0.4 + this.fast);
      const arch = s * (0.32 - r * r * 1.5) * (1 - c * 0.35);
      // as a ribbon it shows its face to the camera, as a wing it lies flat on the air
      this.scarfPos.setXYZ(i, nx - f * c * len, ny - c * c * drop + wave + arch + r * width * (1 - s) * 0.85, nz + r * width * (0.5 + s * (0.5 - c * 0.35)) + wave * 0.5);
    }
    this.scarf.visible = this.fast > 0.12 || s > 0.05; // standing still, the scarf of the model itself is enough
    this.scarfPos.needsUpdate = true;
    this.scarf.geometry.computeVertexNormals();
  }

  private drawTrail(dt: number, at: THREE.Vector3, on: boolean, bright: boolean): void {
    for (const p of this.past) p.a -= dt * 3.4;
    this.past = this.past.filter((p) => p.a > 0);
    if (on) this.past.unshift({ x: at.x, y: at.y, z: at.z, a: 1 });
    if (this.past.length > TRAIL) this.past.length = TRAIL;
    this.trail.visible = this.past.length > 1;
    if (!this.trail.visible) return;
    const last = this.past[this.past.length - 1];
    const g = bright ? 0.55 : 1; // over the pale Underfold less light is enough
    for (let i = 0; i < TRAIL; i++) {
      const p = this.past[i] ?? last, a = (this.past[i]?.a ?? 0) * g;
      const h = 0.62 * (1 - i / TRAIL) + 0.08;
      this.trailPos.setXYZ(i * 2, p.x, p.y + h, p.z - 0.1);
      this.trailPos.setXYZ(i * 2 + 1, p.x, p.y - h, p.z - 0.1);
      this.trailCol.setXYZ(i * 2, 0.1 * a, 0.75 * a, 1 * a);
      this.trailCol.setXYZ(i * 2 + 1, 0.05 * a, 0.4 * a, 0.7 * a);
    }
    this.trailPos.needsUpdate = this.trailCol.needsUpdate = true;
  }
}
