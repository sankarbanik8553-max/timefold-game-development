import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { dissolves } from './dissolve';
import { existsIn, type Era, type Presence } from './TimeState';

/**
 * Something that exists in only one era (spec §9.1). Owns:
 *  - the real meshes, dissolved in and out during a shift,
 *  - an optional collider, toggled instantly at shift time,
 *  - a "temporal echo": a faint cyan hologram of the object, shown while it is
 *    absent, so players can read what a shift will do (clear puzzle feedback).
 */
export class TemporalObject {
  readonly group = new THREE.Group();
  readonly echo = new THREE.Group();
  private here = { value: 1 };
  private casters: THREE.Mesh[] = [];
  private echoes: { m: THREE.Material; base: number }[] = [];
  private visibility = 1; // eased 0..1
  private target = 1;

  constructor(
    readonly presence: Presence,
    readonly collider: RAPIER.Collider | null,
    readonly bounds: { x: number; y: number; w: number; h: number; lanes?: readonly number[] } | null,
    content: THREE.Object3D,
    echoMaterial: THREE.Material | null,
  ) {
    this.group.add(content);
    content.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // clone materials so fading one object never affects shared materials
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const cloned = mats.map((m) => {
        const c = m.clone();
        dissolves(c, m, this.here);
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
      if (mesh.castShadow) this.casters.push(mesh);
      if (echoMaterial && !mesh.userData.noEcho) {
        const e = new THREE.LineSegments(outline(mesh.geometry), echoMaterial);
        mesh.updateWorldMatrix(true, false);
        e.matrixAutoUpdate = false;
        e.matrix.copy(mesh.matrixWorld);
        this.echo.add(e);
      }
    });
    if (echoMaterial && this.echo.children.length) {
      // its own copy, so the outline can come softly while the thing itself goes
      const own = echoMaterial.clone();
      this.echoes.push({ m: own, base: own.opacity });
      for (const e of this.echo.children) (e as THREE.LineSegments).material = own;
    }
  }

  /** Apply an era immediately (collider + target visibility). */
  setEra(era: Era, instant = false): void {
    const on = existsIn(this.presence, era);
    this.target = on ? 1 : 0;
    this.collider?.setEnabled(on);
    if (instant) this.visibility = this.target;
    this.apply();
  }

  update(dt: number): void {
    if (this.visibility === this.target) return;
    const speed = this.target > this.visibility ? 1.9 : 2.2;
    this.visibility = this.target > this.visibility
      ? Math.min(this.target, this.visibility + dt * speed)
      : Math.max(this.target, this.visibility - dt * speed);
    this.apply();
  }

  private apply(): void {
    const v = this.visibility;
    this.here.value = v * v * (3 - 2 * v);
    this.group.visible = v > 0.001;
    for (const c of this.casters) c.castShadow = v > 0.5;
    for (const { m, base } of this.echoes) m.opacity = base * (1 - v);
    this.echo.visible = v < 0.999;
  }
}

const outlines = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
/** The edges of a thing, without the many fine lines inside its faces (they flickered as he ran past). */
function outline(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let o = outlines.get(g);
  if (!o) outlines.set(g, o = new THREE.EdgesGeometry(g, 32));
  return o;
}
