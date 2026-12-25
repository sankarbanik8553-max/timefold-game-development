import * as THREE from 'three';
import { LANES, laneOf } from '../config/road';
import { existsIn, type Era } from '../time/TimeState';
import type { SeekDef } from './LevelData';

/** The echo of a child playing hide and seek (see SeekDef): one small figure that peeks out of its hiding place. */
export class HidingChild {
  readonly group = new THREE.Group();
  /** Which hiding place it is in now; past the last one it is found for good. */
  at = 0;
  private body: THREE.MeshBasicMaterial;
  private spark: THREE.MeshBasicMaterial;
  private figure = new THREE.Group();
  private t = 0;

  constructor(readonly def: SeekDef) {
    const glow = (color: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.body = glow(0xffd9a0);
    this.spark = glow(0xfff0c8);
    const coat = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.72, 12, 1, true), this.body);
    coat.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), this.body);
    head.position.y = 0.92;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.26, 10, 1, true), this.body);
    hood.position.set(-0.04, 1.08, 0);
    hood.rotation.z = 0.35;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), this.body);
    hand.name = 'hand';
    this.figure.add(coat, head, hood, hand);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), this.spark);
    spark.position.y = 1.35;
    this.group.add(this.figure, spark);
    this.group.renderOrder = 5;
    this.settle();
  }

  key(k: number): string { return `${this.def.id}:${k}`; }

  restore(used: ReadonlySet<string>): void {
    this.at = this.def.hides.findIndex((_, k) => !used.has(this.key(k)));
    if (this.at < 0) this.at = this.def.hides.length;
    this.settle();
  }

  near(px: number, py: number, pz: number, era: Era): boolean {
    const h = this.def.hides[this.at];
    return (!h.era || existsIn(h.era, era)) && laneOf(pz) === h.lane && Math.abs(px - h.x) < 0.9 && Math.abs(py - 0.82 - h.y) < 1.2;
  }

  private settle(): void {
    const h = this.def.hides[this.at];
    this.group.visible = !!h;
    if (h) this.group.position.set(h.x, h.y, LANES[h.lane]);
  }

  update(dt: number, echo: number, era: Era): void {
    this.settle();
    const h = this.def.hides[this.at];
    if (!h) return;
    this.t += dt;
    const here = !h.era || existsIn(h.era, era);
    this.body.opacity = here ? 0.62 * echo : 0;
    // without Echo Sight only a spark that comes and goes: something is here
    this.spark.opacity = here ? Math.max(0, Math.sin(this.t * 1.7)) ** 6 * 0.8 : 0;
    // it peeks out, ducks, and waves
    this.figure.position.y = -0.18 + 0.18 * Math.max(0, Math.sin(this.t * 2.1));
    this.figure.rotation.y = Math.sin(this.t * 1.1) * 0.5;
    this.figure.getObjectByName('hand')!.position.set(0.3, 0.72 + 0.12 * Math.sin(this.t * 9), 0.08);
  }
}
