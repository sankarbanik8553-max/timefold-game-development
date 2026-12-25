import * as THREE from 'three';
import type { ControlPostDef } from '../levels/data/encounters';

/**
 * Something in an arena anyone can use. A control post: a bronze pillar with a lamp, bright
 * when the post can be used, gold when a boss stands within its reach, dark while it recharges.
 * A street bell: a bronze bell on a bracket, which swings when it is rung.
 */
export class ControlPostView {
  readonly root = new THREE.Group();
  private lamp: THREE.MeshBasicMaterial;
  private halo: THREE.MeshBasicMaterial;
  private bell: THREE.Group | null = null;
  private rungAt = -99;

  constructor(readonly def: ControlPostDef) {
    const bronze = new THREE.MeshStandardMaterial({ color: '#c9973f', metalness: 0.6, roughness: 0.38, emissive: '#5a3d10', emissiveIntensity: 0.5, side: THREE.DoubleSide, forceSinglePass: true });
    const navy = new THREE.MeshStandardMaterial({ color: '#1d2b4a', metalness: 0.4, roughness: 0.5 });
    this.lamp = new THREE.MeshBasicMaterial({ color: '#7ee8ff' });
    this.halo = new THREE.MeshBasicMaterial({ color: '#7ee8ff', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, x = 0, parent: THREE.Object3D = this.root): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, 0);
      parent.add(m);
      return m;
    };
    add(new THREE.CylinderGeometry(0.34, 0.42, 0.18, 8), navy, 0.09);
    if (def.kind === 'bell') {
      add(new THREE.CylinderGeometry(0.07, 0.11, 2.5, 8), bronze, 1.4).castShadow = true;
      add(new THREE.BoxGeometry(0.95, 0.08, 0.1), bronze, 2.6, 0.4);
      add(new THREE.SphereGeometry(0.1, 10, 8), this.lamp, 2.74);
      add(new THREE.SphereGeometry(0.24, 12, 8), this.halo, 2.74);
      const cup = [[0, 0], [0.1, -0.01], [0.16, -0.1], [0.19, -0.3], [0.27, -0.46], [0.31, -0.5]].map(([r, y]) => new THREE.Vector2(r, y));
      this.bell = new THREE.Group();
      this.bell.name = 'street-bell';
      this.bell.position.set(0.72, 2.55, 0);
      add(new THREE.LatheGeometry(cup, 20), bronze, 0, 0, this.bell).castShadow = true;
      add(new THREE.SphereGeometry(0.075, 10, 8), navy, -0.48, 0, this.bell);
      this.root.add(this.bell);
    } else {
      add(new THREE.CylinderGeometry(0.15, 0.22, 1.05, 8), bronze, 0.7).castShadow = true;
      add(new THREE.TorusGeometry(0.24, 0.05, 8, 20), bronze, 1.42);
      add(new THREE.SphereGeometry(0.15, 14, 10), this.lamp, 1.42);
      add(new THREE.SphereGeometry(0.34, 14, 10), this.halo, 1.42);
    }
    this.root.name = 'control-post';
    this.root.position.set(def.x, def.y, -0.75); // behind the path: the player walks past it
  }

  ring(elapsed: number): void { this.rungAt = elapsed; }

  /** `now`: it would work on the boss at this moment. */
  update(elapsed: number, ready: boolean, calm: boolean, now = false): void {
    const color = !ready ? '#24344a' : now ? '#ffd27a' : '#7ee8ff';
    this.lamp.color.set(color);
    this.halo.color.set(color);
    this.halo.opacity = ready ? (now ? 0.5 : 0.25) + (calm ? 0 : 0.1 * Math.sin(elapsed * (now ? 9 : 3))) : 0;
    if (this.bell) {
      const t = elapsed - this.rungAt;
      this.bell.rotation.z = calm || t > 5 ? 0 : Math.sin(t * 7) * 0.7 * Math.exp(-t * 0.55);
    }
  }
}
