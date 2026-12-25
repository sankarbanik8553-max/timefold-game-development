import * as THREE from 'three';
import { glowLight } from '../effects/glowLight';
import type { SpearState } from './Guardian';

/**
 * The Time Spear: the same object in every level that has one. A gold Chronari shaft,
 * a long blade of still light and a small clock ring where the two meet. Sealed: dim,
 * bound by three dark bands. Free: the bands are gone, a column of light stands over
 * it. Claimed: it rises and dissolves into light.
 */
const GOLD = '#d4a640';
const CYAN = '#7ee8ff';

export class TimeSpearView {
  readonly root = new THREE.Group();
  private spear = new THREE.Group();
  private bladeMat = new THREE.MeshStandardMaterial({ color: '#c9f6ff', emissive: '#22d3ee', emissiveIntensity: 1, flatShading: true, transparent: true });
  private goldMat = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.75, roughness: 0.3, emissive: '#4a3000', transparent: true });
  private bandMat = new THREE.MeshStandardMaterial({ color: '#1b1630', emissive: '#5b2a86', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.5, transparent: true });
  private beamMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  private ring: THREE.Mesh;
  private bands: THREE.Mesh[] = [];
  private beam: THREE.Mesh;
  private light = glowLight(CYAN, 2, 7, 2);
  private flare = 0;
  private freed = 0;
  private taken = 0;

  constructor(x: number, y: number) {
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, py: number) => {
      const o = new THREE.Mesh(g, m);
      o.position.y = py;
      this.spear.add(o);
      return o;
    };
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 8), this.goldMat, 0.95);
    mesh(new THREE.ConeGeometry(0.07, 0.24, 6), this.goldMat, 0.06).rotation.x = Math.PI; // buried point
    for (const py of [0.55, 0.8, 1.72]) mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 16), this.goldMat, py).rotation.x = Math.PI / 2;
    // blade: a long flattened crystal with two short side blades
    mesh(new THREE.ConeGeometry(0.17, 0.95, 4), this.bladeMat, 2.42).scale.z = 0.4;
    const base = mesh(new THREE.ConeGeometry(0.17, 0.24, 4), this.bladeMat, 1.83);
    base.rotation.x = Math.PI;
    base.scale.z = 0.4;
    for (const s of [-1, 1]) {
      const side = mesh(new THREE.ConeGeometry(0.06, 0.42, 4), this.bladeMat, 1.98);
      side.position.x = s * 0.24;
      side.rotation.z = -s * 0.5;
      side.scale.z = 0.4;
    }
    this.ring = mesh(new THREE.TorusGeometry(0.33, 0.022, 8, 40), this.goldMat, 1.78);
    for (let i = 0; i < 12; i++) { // the hours of the clock ring
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.018, i % 3 ? 0.05 : 0.1, 0.018), this.goldMat);
      const a = (i / 12) * Math.PI * 2;
      tick.position.set(Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0);
      tick.rotation.z = -a;
      this.ring.add(tick);
    }
    [[0.75, 0.42], [1.2, -0.38], [1.65, 0.3]].forEach(([py, tilt]) => {
      const b = mesh(new THREE.TorusGeometry(0.27, 0.045, 6, 28), this.bandMat, py);
      b.rotation.set(Math.PI / 2 + tilt, tilt * 0.6, 0);
      this.bands.push(b);
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.55, 6, 20, 1, true), this.beamMat);
    this.beam.position.y = 3;
    this.light.position.set(0, 1.9, 0.6);
    this.spear.name = 'time-spear';
    this.root.add(this.spear, this.beam, this.light);
    this.root.position.set(x, y, -0.55);
  }

  /** It noticed the player (discovery), or its guardian fell. */
  pulse(): void { this.flare = 1; }

  update(dt: number, elapsed: number, state: SpearState, still: boolean): void {
    this.flare = Math.max(0, this.flare - dt * 0.7);
    this.freed = state === 'sealed' ? 0 : Math.min(1, this.freed + dt * 1.2);
    this.taken = state === 'claimed' ? Math.min(1, this.taken + dt / 1.2) : 0;
    const t = still ? 0 : elapsed;
    const f = this.freed;
    const k = this.taken;
    this.ring.rotation.y = t * (0.3 + f);
    this.spear.position.y = f * 0.18 + Math.sin(t * 1.6) * 0.04 * f + k * 1.4;
    this.spear.rotation.y = still ? 0 : k * 6;
    this.bladeMat.emissiveIntensity = 0.55 + 1.5 * f + 2.5 * this.flare + 3 * k;
    this.goldMat.opacity = 1 - k * k;
    this.bladeMat.opacity = 1 - k * k;
    this.bands.forEach((b, i) => {
      b.visible = f < 1;
      b.scale.setScalar(1 + f * 1.6 + this.flare * 0.12 * Math.sin(elapsed * 20 + i));
    });
    this.bandMat.opacity = 1 - f;
    this.beamMat.opacity = Math.max(0.2 * f, 0.35 * this.flare) * (1 - k * 0.6) + 0.5 * k * (1 - k);
    this.beam.rotation.y = t * 0.6;
    this.light.intensity = 2 + 6 * f + 10 * this.flare + 10 * k * (1 - k);
  }
}
