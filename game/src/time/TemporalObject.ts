import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { existsIn, type Era, type Presence } from './TimeState';

/**
 * Something that exists in only one era (spec §9.1). Owns:
 *  - the real meshes, faded/scaled in and out during a shift,
 *  - an optional collider, toggled instantly at shift time,
 *  - a "temporal echo": a faint cyan hologram of the object, shown while it is
 *    absent, so players can read what a shift will do (clear puzzle feedback).
 */
export class TemporalObject {
  readonly group = new THREE.Group();
  readonly echo = new THREE.Group();
  private materials: { m: THREE.Material & { opacity: number }; base: number }[] = [];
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
        const c = m.clone() as THREE.Material & { opacity: number };
        c.userData.fades = true;
        this.materials.push({ m: c, base: c.opacity });
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
      if (echoMaterial && !mesh.userData.noEcho) {
        const e = new THREE.Mesh(mesh.geometry, echoMaterial);
        mesh.updateWorldMatrix(true, false);
        e.matrixAutoUpdate = false;
        e.matrix.copy(mesh.matrixWorld);
        this.echo.add(e);
      }
    });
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
    const speed = this.target > this.visibility ? 2.4 : 3.4;
    this.visibility = this.target > this.visibility
      ? Math.min(this.target, this.visibility + dt * speed)
      : Math.max(this.target, this.visibility - dt * speed);
    this.apply();
  }

  private apply(): void {
    const v = this.visibility;
    const fading = v > 0 && v < 1;
    for (const { m, base } of this.materials) {
      m.transparent = fading || base < 1;
      m.opacity = base * v;
      m.depthWrite = !fading;
    }
    this.group.visible = v > 0.001;
    // "materialise" from slightly below/smaller
    const s = 0.9 + 0.1 * easeOut(v);
    this.group.scale.set(1, s, 1);
    this.group.position.y = (1 - easeOut(v)) * -0.25;
    this.echo.visible = v < 0.999;
  }
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}
