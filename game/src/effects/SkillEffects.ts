import * as THREE from 'three';
import { drawnAt } from '../utils/drawn';
import type { SkillSystem } from '../combat/SkillSystem';
import type { CombatSkill } from '../combat/CombatSkills';
import type { Enemy } from '../enemies/EnemyAI';

/**
 * The look of combat skills. A fixed set of meshes, made once per level and reused: a ring that
 * spreads (pulses, bursts), a guard bubble, a slow field, a flying cut, a turret and its beam, a
 * barrier and the vines of a snare. All in the character's own colour; magenta stays the enemies'.
 */
const light = (opacity: number, side: THREE.Side = THREE.DoubleSide) =>
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side });
const MAX_SNARES = 3;
const RING_LIFE = 0.45;
const BEAM_LIFE = 0.14;

export class SkillEffects {
  readonly root = new THREE.Group();
  /** Where across the road he is, and where the standing skills were cast. */
  z = 0;
  private castZ = 0;
  private ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 40), light(0));
  private disc = new THREE.Mesh(new THREE.CircleGeometry(1, 32), light(0));
  private ringT = RING_LIFE;
  private ringSize = 1;
  private slash = new THREE.Mesh(new THREE.TorusGeometry(1, 0.11, 6, 30, Math.PI * 0.8), light(0));
  private slashT = RING_LIFE;
  private guard = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 2), light(0.2));
  private guardRim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.03, 6, 40), light(0.8));
  private field = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), light(0.12, THREE.BackSide));
  private fieldRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 56), light(0.6));
  private cut = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.09, 6, 24, Math.PI * 0.9), light(0.9));
  private wall = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.3, 1, 1), light(0.34));
  private wallEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.9, 2.3)), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.95 }));
  private beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateZ(Math.PI / 2), light(0));
  private beamT = BEAM_LIFE;
  private turret = new THREE.Group();
  private turretHead = new THREE.Group();
  private snares: THREE.Group[] = [];
  private held = new Set<Enemy>();
  private color = new THREE.Color('#7ee8ff');

  constructor(scene: THREE.Scene) {
    const steel = new THREE.MeshStandardMaterial({ color: '#5b4632', metalness: 0.7, roughness: 0.35 });
    const amber = new THREE.MeshBasicMaterial({ color: '#ffa53a' });
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.55, 6), steel);
      leg.position.set(Math.cos(i * 2.1) * 0.15, 0.25, Math.sin(i * 2.1) * 0.15);
      leg.rotation.set(Math.sin(i * 2.1) * 0.45, 0, -Math.cos(i * 2.1) * 0.45);
      this.turret.add(leg);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.4, 8).rotateZ(-Math.PI / 2), steel);
    barrel.position.x = 0.25;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), amber);
    eye.position.x = 0.45;
    this.turretHead.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), steel), barrel, eye);
    this.turretHead.position.y = 0.72;
    this.turret.add(this.turretHead);
    this.turret.name = 'turret';
    this.disc.rotation.x = -Math.PI / 2;
    this.wall.rotation.y = this.wallEdge.rotation.y = Math.PI / 2; // straight across the road
    this.wall.name = 'barrier';
    this.field.name = 'slow-field';
    this.guard.name = 'guard';
    this.root.add(this.ring, this.disc, this.slash, this.guard, this.guardRim, this.field, this.fieldRim, this.cut, this.wall, this.wallEdge, this.beam, this.turret);
    for (const o of this.root.children) o.visible = false;
    scene.add(this.root);
  }

  private tint(m: THREE.Mesh | THREE.LineSegments, opacity: number): void {
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.color.copy(this.color);
    mat.opacity = opacity;
  }

  /** The moment a skill is used. */
  cast(k: CombatSkill, x: number, y: number, facing: number, range: number, color: string): void {
    this.castZ = this.z;
    this.color.set(color);
    if (k.id === 'timePulse' || k.id === 'shockPulse' || k.id === 'thornBurst') {
      this.ringT = 0;
      this.ringSize = range;
      this.ring.position.set(x, y - 0.5, this.z);
      this.disc.position.set(x, y - 0.78, this.z);
    } else if (k.id === 'timeStrike') {
      this.slashT = 0;
      this.slash.scale.set(range * 0.62, 1.15, 1);
      this.slash.position.set(x + facing * 0.5, y + 0.1, this.z);
      this.slash.rotation.set(0, facing > 0 ? 0 : Math.PI, -Math.PI * 0.4);
    }
  }

  /** A guard stopped a hit: the bubble or wall flares. */
  flare(): void {
    this.ringT = 0;
    this.ringSize = 1.5;
    this.ring.position.copy(this.guard.visible ? this.guard.position : this.wall.position);
    this.disc.position.set(this.ring.position.x, this.ring.position.y - 0.78, this.ring.position.z);
  }

  shot(x: number, y: number, tx: number, ty: number): void {
    this.beamT = 0;
    this.beam.position.set((x + tx) / 2, (y + ty) / 2, this.z);
    this.beam.scale.set(Math.hypot(tx - x, ty - y), 1, 1);
    this.beam.rotation.z = Math.atan2(ty - y, tx - x);
    (this.beam.material as THREE.MeshBasicMaterial).color.set('#ffc777');
  }

  /** Follow what the skill system has running. `p` is where the player is drawn. */
  update(dt: number, t: number, sk: SkillSystem, p: THREE.Vector3, color: string, enemies: readonly Enemy[], calm: boolean): void {
    if (this.ringT < RING_LIFE) {
      this.ringT += dt;
      const k = Math.min(1, this.ringT / RING_LIFE);
      const s = this.ringSize * (1 - (1 - k) ** 3);
      this.ring.scale.set(s, s, 1);
      this.disc.scale.setScalar(s);
      this.tint(this.ring, 0.95 * (1 - k));
      this.tint(this.disc, 0.3 * (1 - k));
    }
    this.ring.visible = this.disc.visible = this.ringT < RING_LIFE;
    if (this.slashT < RING_LIFE) {
      this.slashT += dt;
      const k = this.slashT / RING_LIFE;
      this.slash.rotation.z -= dt * 5;
      this.tint(this.slash, 0.95 * Math.max(0, 1 - k));
    }
    this.slash.visible = this.slashT < RING_LIFE;
    this.beamT += dt;
    this.beam.visible = this.beamT < BEAM_LIFE;
    if (this.beam.visible) (this.beam.material as THREE.MeshBasicMaterial).opacity = 1 - this.beamT / BEAM_LIFE;

    this.color.set(color);
    const g = sk.guard;
    this.guard.visible = this.guardRim.visible = g !== null;
    if (g) {
      const pulse = calm ? 1 : 1 + 0.02 * Math.sin(t * 9);
      const fade = Math.min(1, g.left / 0.25); // thins just before it ends
      this.guard.position.set(p.x, p.y + 0.05, p.z);
      this.guardRim.position.copy(this.guard.position);
      this.guard.scale.setScalar(pulse);
      this.guardRim.scale.setScalar(pulse);
      this.guard.rotation.y = calm ? 0 : t * 0.8;
      this.tint(this.guard, 0.16 * fade);
      this.tint(this.guardRim, 0.85 * fade);
    }
    const f = sk.field;
    this.field.visible = this.fieldRim.visible = f !== null;
    if (f) {
      this.field.position.set(f.x, f.y, this.castZ);
      this.fieldRim.position.copy(this.field.position);
      this.field.scale.setScalar(f.radius);
      this.fieldRim.scale.setScalar(f.radius);
      this.color.set('#b07bff');
      this.tint(this.field, 0.13 * Math.min(1, f.left));
      this.tint(this.fieldRim, 0.6 * Math.min(1, f.left));
    }
    const c = sk.cut;
    this.cut.visible = c !== null;
    if (c) {
      this.cut.position.set(c.x, c.y, this.castZ);
      this.cut.rotation.set(0, c.dir > 0 ? 0 : Math.PI, -Math.PI * 0.45);
      this.color.set('#c79bff');
      this.tint(this.cut, 0.95);
    }
    const w = sk.barrier;
    this.wall.visible = this.wallEdge.visible = w !== null;
    if (w) {
      this.wall.position.set(w.x, w.y + 0.3, 0);
      this.wallEdge.position.copy(this.wall.position);
      this.color.set('#ffa53a');
      const fade = Math.min(1, w.left / 0.4);
      this.tint(this.wall, 0.32 * fade);
      this.tint(this.wallEdge, 0.95 * fade);
    }
    const u = sk.turret;
    this.turret.visible = u !== null;
    if (u) {
      this.turret.position.set(u.x, u.y, this.castZ);
      this.turret.scale.setScalar(Math.min(1, u.left * 3, 1));
      this.turretHead.rotation.y = u.facing > 0 ? 0 : Math.PI;
    }
    this.showSnares(enemies);
  }

  private showSnares(enemies: readonly Enemy[]): void {
    this.held.clear();
    for (const e of enemies) if (e.alive && e.snaredFor > 0 && this.held.size < MAX_SNARES) this.held.add(e);
    while (this.snares.length < this.held.size) {
      const g = new THREE.Group();
      const vine = new THREE.MeshStandardMaterial({ color: '#3f8f3a', emissive: '#2f8a35', emissiveIntensity: 0.6, roughness: 0.7 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const at = (r: number, y: number, turn: number) => new THREE.Vector3(Math.cos(a + turn) * r, y, Math.sin(a + turn) * r);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(1.15, 0, 0), at(1, 0.3, 0.4), at(0.75, 0.65, 1), at(0.4, 0.95, 1.8)]), 14, 0.045, 5), vine));
      }
      g.name = 'snare';
      this.root.add(g);
      this.snares.push(g);
    }
    let i = 0;
    for (const e of this.held) {
      const g = this.snares[i++];
      const at = drawnAt(e);
      g.position.set(at.x, at.y, at.z ?? 0);
      g.scale.set(e.cfg.halfWidth * 1.6, Math.min(1, e.fsm.elapsed * 6) * Math.max(0.7, e.cfg.height + e.hover), e.cfg.halfWidth * 1.6);
    }
    this.snares.forEach((g, n) => { g.visible = n < i; });
  }
}
