import * as THREE from 'three';
import { ROAD } from '../config/road';
import { Boom, freeLength } from './Boom';

/** Is there something solid here? */
export type SolidAt = (x: number, y: number, z: number) => boolean;

const LENGTH = 5.6, PITCH = -0.24, TOP = 0.35, LOW = -1.15;
/** Steeper looks tried when a wall stands close behind him. */
const LIFTS = [0, 0.22, 0.45, 0.7] as const;

/**
 * Behind the hero, turned freely with a thumb or the mouse. It never turns by itself: only the player turns it.
 * A wall behind him lifts the camera over it before it comes closer.
 */
export class RoadCamera {
  readonly camera: THREE.PerspectiveCamera;
  /** 0 looks along the road; more is to the right. */
  yaw = 0;
  private pitch = PITCH;
  private lift = 0;
  private boom = new Boom(LENGTH);
  private at = new THREE.Vector3();
  private look = new THREE.Vector3();
  private shake = 0;
  private shakeT = 0;
  sensitivity = 1;

  constructor(aspect: number, private solid: SolidAt) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 600);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 74 : aspect < 1.5 ? 64 : 58;
    this.camera.updateProjectionMatrix();
  }

  /** The player looks around (radians). */
  turn(dx: number, dy: number): void {
    this.yaw += dx * this.sensitivity;
    this.pitch = Math.min(TOP, Math.max(LOW, this.pitch - dy * this.sensitivity));
  }

  /** At once, looking along the road: he is somewhere new. */
  snap(target: THREE.Vector3): void {
    this.yaw = 0;
    this.pitch = PITCH;
    this.lift = 0;
    this.at.copy(target);
    this.boom.set(LENGTH);
    this.place(0, true);
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.3, Math.max(this.shake, amount));
  }

  /** Where the stick points, on the ground: `x` to the right, `y` forward. */
  walk(x: number, y: number): { x: number; z: number } {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { x: y * c - x * s, z: y * s + x * c };
  }

  update(dt: number, target: THREE.Vector3, grounded: boolean): void {
    // sideways and forward it is with him; up and down it follows softly, so a jump does not rock the picture
    this.at.x = target.x;
    this.at.z = target.z;
    const dy = target.y - this.at.y, rate = grounded || Math.abs(dy) > 2.2 ? 9 : 3.5;
    this.at.y += dy * (1 - Math.exp(-rate * dt));
    this.place(dt, false);
  }

  private dir(pitch: number, out: THREE.Vector3): THREE.Vector3 {
    const c = Math.cos(pitch);
    return out.set(Math.cos(this.yaw) * c, Math.sin(pitch), Math.sin(this.yaw) * c);
  }

  private free(pitch: number): number {
    const d = this.dir(pitch, this.look), sx = -Math.sin(this.yaw), sz = Math.cos(this.yaw);
    const { x, y, z } = this.at;
    return freeLength(LENGTH, (r, side) => {
      const pz = z - d.z * r + sz * side;
      return Math.abs(pz) > ROAD.camera || this.solid(x - d.x * r + sx * side, y + 0.75 - d.y * r, pz);
    });
  }

  private place(dt: number, now: boolean): void {
    let best = 0, room = -1;
    for (const l of LIFTS) {
      const f = this.free(Math.max(-1.35, this.pitch - l));
      if (f > room + 0.6) { best = l; room = f; }
      if (f > LENGTH * 0.62) break;
    }
    this.lift = now ? best : this.lift + (best - this.lift) * (1 - Math.exp(-3.2 * dt));
    const pitch = Math.max(-1.35, this.pitch - this.lift);
    const want = this.free(pitch);
    if (now) this.boom.set(want); else this.boom.update(dt, want);
    const d = this.dir(pitch, this.look), r = this.boom.length, c = this.camera;
    c.position.set(this.at.x - d.x * r, this.at.y + 0.75 - d.y * r, this.at.z - d.z * r);
    if (this.shake > 0.002) {
      this.shakeT += dt;
      c.position.y -= Math.sin(this.shakeT * 34) * this.shake * 0.3;
      this.shake *= Math.exp(-6 * dt);
    }
    this.look.copy(d).multiplyScalar(10).add(c.position);
    c.lookAt(this.look);
  }
}
