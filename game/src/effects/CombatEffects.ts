import * as THREE from 'three';

/**
 * Stylised combat light (no blood, no gore):
 *  - the swing arc: a crescent of the weapon's colour in front of the character,
 *  - spawn warnings: a column of temporal light where an enemy is about to appear,
 *    with its dark silhouette condensing inside (WARNING_TIME in EnemySpawner).
 * A handful of meshes, created once and reused.
 */
const ARC_LIFE = 0.2;

interface Warning { group: THREE.Group; column: THREE.Mesh; shade: THREE.Mesh; t: number; life: number; active: boolean }

export class CombatEffects {
  private arc: THREE.Mesh;
  private arcMat: THREE.MeshBasicMaterial;
  private arcT = ARC_LIFE;
  private warnings: Warning[] = [];
  private colGeo = new THREE.CylinderGeometry(0.5, 0.7, 3.2, 20, 1, true);
  private shadeGeo = new THREE.SphereGeometry(0.4, 16, 12);

  constructor(private scene: THREE.Scene) {
    this.arcMat = new THREE.MeshBasicMaterial({ color: '#7ee8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.arc = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 6, 28, Math.PI * 0.95), this.arcMat);
    this.arc.visible = false;
    scene.add(this.arc);
  }

  /** The swing arc of a basic attack. */
  swing(x: number, y: number, facing: number, range: number, color: string): void {
    this.arcMat.color.set(color);
    this.arc.visible = true;
    this.arcT = 0;
    const r = Math.max(0.6, range * 0.62);
    this.arc.scale.set(r / 0.95, r / 0.95, 1);
    this.arc.position.set(x + facing * 0.25, y + 0.05, 0.35);
    // a crescent opening forward: from above the head down to the feet
    this.arc.rotation.set(0, facing > 0 ? 0 : Math.PI, -Math.PI * 0.47);
  }

  /** A warning column at (x, ground y) for `life` seconds. */
  warn(x: number, y: number, life: number, color = '#7ee8ff'): void {
    let w = this.warnings.find((v) => !v.active);
    if (!w) {
      const group = new THREE.Group();
      const column = new THREE.Mesh(this.colGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      column.position.y = 1.6;
      const shade = new THREE.Mesh(this.shadeGeo, new THREE.MeshBasicMaterial({ color: '#0a0614', transparent: true, opacity: 0 }));
      shade.position.y = 0.4;
      group.add(column, shade);
      this.scene.add(group);
      w = { group, column, shade, t: 0, life, active: false };
      this.warnings.push(w);
    }
    (w.column.material as THREE.MeshBasicMaterial).color.set(color);
    w.group.position.set(x, y, 0);
    w.group.visible = true;
    w.t = 0;
    w.life = life;
    w.active = true;
  }

  clearWarnings(): void {
    for (const w of this.warnings) {
      w.active = false;
      w.group.visible = false;
    }
  }

  update(dt: number, elapsed: number): void {
    if (this.arc.visible) {
      this.arcT += dt;
      const k = this.arcT / ARC_LIFE;
      this.arcMat.opacity = Math.max(0, 0.95 * (1 - k));
      this.arc.rotation.z -= dt * 9;
      if (k >= 1) this.arc.visible = false;
    }
    for (const w of this.warnings) {
      if (!w.active) continue;
      w.t += dt;
      const k = Math.min(1, w.t / w.life);
      const flicker = 0.75 + 0.25 * Math.sin(elapsed * 18 + w.group.position.x);
      (w.column.material as THREE.MeshBasicMaterial).opacity = 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.1)) * flicker;
      w.column.rotation.y = elapsed * 1.5;
      const sm = w.shade.material as THREE.MeshBasicMaterial;
      sm.opacity = 0.75 * k;
      w.shade.scale.setScalar(0.25 + 0.75 * k);
      if (k >= 1) {
        w.active = false;
        w.group.visible = false;
      }
    }
  }
}
