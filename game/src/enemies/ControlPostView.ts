import * as THREE from 'three';
import type { ControlPostDef } from '../levels/data/encounters';

/**
 * A Chronari control post: a bronze pillar with a lamp. The lamp is bright when the post
 * can be used and dark while it recharges.
 */
export class ControlPostView {
  readonly root = new THREE.Group();
  private lamp: THREE.MeshBasicMaterial;
  private halo: THREE.MeshBasicMaterial;

  constructor(readonly def: ControlPostDef) {
    const bronze = new THREE.MeshStandardMaterial({ color: '#c9973f', metalness: 0.6, roughness: 0.38, emissive: '#5a3d10', emissiveIntensity: 0.5 });
    const navy = new THREE.MeshStandardMaterial({ color: '#1d2b4a', metalness: 0.4, roughness: 0.5 });
    this.lamp = new THREE.MeshBasicMaterial({ color: '#7ee8ff' });
    this.halo = new THREE.MeshBasicMaterial({ color: '#7ee8ff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      this.root.add(m);
      return m;
    };
    add(new THREE.CylinderGeometry(0.34, 0.42, 0.18, 8), navy, 0.09);
    add(new THREE.CylinderGeometry(0.15, 0.22, 1.05, 8), bronze, 0.7).castShadow = true;
    add(new THREE.TorusGeometry(0.24, 0.05, 8, 20), bronze, 1.42);
    add(new THREE.SphereGeometry(0.15, 14, 10), this.lamp, 1.42);
    add(new THREE.SphereGeometry(0.34, 14, 10), this.halo, 1.42);
    this.root.name = 'control-post';
    this.root.position.set(def.x, def.y, -0.75); // behind the path: the player walks past it
  }

  update(elapsed: number, ready: boolean, calm: boolean): void {
    this.lamp.color.set(ready ? '#7ee8ff' : '#24344a');
    this.halo.opacity = ready ? 0.25 + (calm ? 0 : 0.1 * Math.sin(elapsed * 3)) : 0;
  }
}
