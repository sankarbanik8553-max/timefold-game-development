import * as THREE from 'three';
import type { Guide } from './guide';
import { bends, bent } from './foldShader';
import { groundAt, smooth, type V3 } from './land';
import type { OpenSim } from './OpenSim';

const MOTES = 26, REACH = 17, STEP = 0.7;

/** A small soft gem of light: a clear heart, a faint halo. */
function gem(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,214,130,0.55)'); r.addColorStop(0.4, 'rgba(255,190,90,0.16)'); r.addColorStop(1, 'rgba(255,190,90,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  g.beginPath(); g.moveTo(32, 14); g.lineTo(43, 32); g.lineTo(32, 50); g.lineTo(21, 32); g.closePath();
  g.fillStyle = '#ffd98c'; g.fill();
  g.beginPath(); g.moveTo(32, 14); g.lineTo(32, 50); g.lineTo(21, 32); g.closePath(); g.fillStyle = '#fff3d2'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The lights along the way, and the trail that runs over the ground to the next task. */
export class GuideView {
  private sparks: THREE.Points;
  private at: THREE.BufferAttribute;
  private trail: THREE.Points;
  private trailAt: THREE.BufferAttribute;
  private trailMat: THREE.PointsMaterial;
  private left = -1;
  private p = new THREE.Vector3();

  constructor(land: THREE.Object3D, scene: THREE.Object3D, private guide: Guide) {
    const map = gem(), cloud = (n: number, size: number) => {
      const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
      g.setAttribute('position', a);
      const m = new THREE.PointsMaterial({ map, size, transparent: true, depthWrite: false, alphaTest: 0.02 }), p = new THREE.Points(g, m);
      p.frustumCulled = false;
      return { p, a, m };
    };
    const s = cloud(Math.max(1, guide.sparks.length), 0.62), t = cloud(MOTES, 0.42);
    bends(s.m);
    this.sparks = s.p; this.at = s.a; this.trail = t.p; this.trailAt = t.a; this.trailMat = t.m;
    land.add(this.sparks); scene.add(this.trail);
  }

  update(time: number, calm: boolean, sim: OpenSim): void {
    const g = this.guide;
    if (this.left !== g.taken.size) { this.left = g.taken.size; g.sparks.forEach((s, i) => this.at.setXYZ(i, s.x, g.taken.has(i) ? -500 : s.y, s.z)); this.at.needsUpdate = true; }
    this.sparks.position.y = calm ? 0 : Math.sin(time * 2) * 0.07;
    const to = g.goal.at, show = g.trail > 0 && to !== null && g.far! > 4 && sim.mode === 'walk' && !sim.fold;
    const k = show ? smooth(0, 0.8, g.trail) * 0.85 : 0;
    this.trail.visible = k > 0.01;
    if (!this.trail.visible) return;
    this.trailMat.opacity = k;
    this.lay(sim.pos, to!, calm ? 0 : (time * 2.2) % STEP);
  }

  /** From his feet towards the task, over the ground, as far as the ground goes on. */
  private lay(from: V3, to: V3, drift: number): void {
    const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz) || 1, end = Math.min(REACH, far - 1);
    let y = from.y, on = true;
    for (let i = 0; i < MOTES; i++) {
      const d = 1.2 + i * STEP + drift, x = from.x + (dx / far) * d, z = from.z + (dz / far) * d, h = groundAt('aetheria', x, z, y + 1.4);
      if (d > end || Math.abs(h - y) > 1.6) on = false; else y = h;
      this.trailAt.setXYZ(i, ...(on ? bent({ x, y: h + 0.22, z }, this.p) : this.p.set(0, -500, 0)).toArray());
    }
    this.trailAt.needsUpdate = true;
  }
}
