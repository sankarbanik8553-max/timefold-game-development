import * as THREE from 'three';

interface Burst {
  points: THREE.Points;
  vel: Float32Array;
  life: number;
  max: number;
}

const burstMaterial = (color: number, size: number) =>
  new THREE.PointsMaterial({ color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

/**
 * In-world visuals for the companions' abilities (spec §7 colour identities):
 *  - Kael's temporal field: a slowly turning purple bubble that follows him,
 *  - bursts: leaves (Aerin growing vines), sparks (Nyra repairing machines),
 *    and a character-coloured swirl when switching at a waystone.
 * Cheap: one sphere, one ring and short-lived point bursts.
 */
export class AbilityEffects {
  readonly root = new THREE.Group();
  private fieldMat: THREE.MeshBasicMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private field: THREE.Mesh;
  private ring: THREE.Mesh;
  private bursts: Burst[] = [];
  /** Where across the road the next burst is. */
  z = 0;

  constructor(scene: THREE.Scene, radius: number) {
    this.fieldMat = new THREE.MeshBasicMaterial({
      color: 0xb07bff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    });
    this.field = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), this.fieldMat);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xd9c2ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.06, 6, 96), this.ringMat);
    this.root.add(this.field, this.ring);
    // One burst that is never shown: its program is built behind the loading screen and stays built
    // (each real burst throws its material away, and the program would go with the last of them).
    const spare = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), burstMaterial(0xffffff, 0.1));
    spare.visible = false;
    this.root.add(spare);
    this.root.visible = true;
    scene.add(this.root);
  }

  /** strength 0..1 (eased by the ability state machine); centre = Kael. */
  update(dt: number, time: number, centre: THREE.Vector3, fieldStrength: number): void {
    const s = fieldStrength;
    this.field.visible = this.ring.visible = s > 0.01;
    this.field.position.copy(centre);
    this.ring.position.set(centre.x, centre.y, centre.z);
    this.fieldMat.opacity = 0.07 * s;
    this.ringMat.opacity = 0.55 * s;
    this.field.rotation.y = time * 0.3;
    this.ring.rotation.z = time * 0.5;
    this.ring.scale.setScalar(0.92 + 0.08 * Math.sin(time * 2.2));
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      const pos = b.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        b.vel[k * 3 + 1] -= 3.5 * dt;
        pos.setXYZ(k, pos.getX(k) + b.vel[k * 3] * dt, pos.getY(k) + b.vel[k * 3 + 1] * dt, pos.getZ(k) + b.vel[k * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - b.life / b.max);
      if (b.life >= b.max) {
        this.root.remove(b.points);
        b.points.geometry.dispose();
        (b.points.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }
  }

  /** A burst of particles at (x, y). */
  burst(x: number, y: number, color: number, count = 28, speed = 3, size = 0.14, life = 1.1): void {
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    const v = new Float32Array(count * 3);
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = speed * (0.5 + Math.random() * 0.7);
      p.set([x, y, this.z], k * 3);
      v.set([Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp + 1, (Math.random() - 0.5) * sp * 1.6], k * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const mat = burstMaterial(color, size);
    const points = new THREE.Points(geo, mat);
    this.root.add(points);
    this.bursts.push({ points, vel: v, life: 0, max: life });
  }
}
