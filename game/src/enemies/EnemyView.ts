import * as THREE from 'three';
import type { Enemy } from './EnemyAI';
import type { EnemyConfig } from './EnemyConfig';

/**
 * Shadowling look: a small flame of living shadow with a violet aura rim, slit eyes,
 * a shard of Fracture crystal in its chest and smoky tendrils. Built procedurally
 * (no model file exists yet — see ASSET_MANIFEST.md). Geometry is shared by every
 * view; each pooled view owns only its materials, because the telegraph and the
 * dissolve change them.
 *
 * Telegraph (fairness): during the wind-up the aura, eyes and shard turn magenta and
 * brighten, the body coils down, and a strip on the ground shows exactly how far
 * the lunge will reach.
 */

/** Flame / teardrop silhouette, 1.06 tall: wide base, pointed tip. */
const PROFILE = [
  [0, 0], [0.26, 0.04], [0.4, 0.18], [0.43, 0.34], [0.39, 0.52], [0.3, 0.7], [0.19, 0.86], [0.09, 0.98], [0.02, 1.05], [0, 1.06],
].map(([r, y]) => new THREE.Vector2(r, y));

const GEO = {
  body: new THREE.LatheGeometry(PROFILE, 26),
  shard: new THREE.OctahedronGeometry(0.1, 0),
  eye: new THREE.SphereGeometry(0.055, 10, 8),
  tendril: new THREE.ConeGeometry(0.075, 0.46, 7),
  shadow: new THREE.CircleGeometry(0.55, 24),
  reach: new THREE.PlaneGeometry(1, 0.08),
  bar: new THREE.PlaneGeometry(1, 0.08),
  alert: new THREE.OctahedronGeometry(0.11, 0),
};

/** Tendrils: low "legs" of smoke at the sides and spines along the back. */
const TENDRILS = [
  { x: -0.34, y: 0.12, rz: 2.2, s: 1.0 }, { x: 0.3, y: 0.1, rz: -2.1, s: 0.9 },
  { x: -0.3, y: 0.56, rz: 1.0, s: 0.8 }, { x: -0.2, y: 0.78, rz: 0.75, s: 0.7 }, { x: -0.36, y: 0.34, rz: 1.35, s: 0.75 },
];
const SCALE = 0.82; // lathe height 1.06 → about the config height (0.85)

export class EnemyView {
  readonly root = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private bodyMat: THREE.MeshStandardMaterial;
  private auraMat: THREE.MeshBasicMaterial;
  private shardMat: THREE.MeshBasicMaterial;
  private eyeMat: THREE.MeshBasicMaterial;
  private wispMat: THREE.MeshStandardMaterial;
  private reachMat: THREE.MeshBasicMaterial;
  private barBg: THREE.Mesh;
  private barFg: THREE.Mesh;
  private alert: THREE.Mesh;
  private reach: THREE.Mesh;
  private shard: THREE.Mesh;
  private auraMesh: THREE.Mesh;
  private tendrils: THREE.Mesh[] = [];
  private shadow: THREE.Mesh;
  private glow = new THREE.Color();
  private tele = new THREE.Color();
  private aura = new THREE.Color('#6a3cff');
  private tmp = new THREE.Color();
  private seed = Math.random() * 10;
  /** Bar shows once the enemy has noticed the player or taken damage. */
  private engaged = false;

  constructor(readonly cfg: EnemyConfig) {
    this.glow.set(cfg.colors.glow);
    this.tele.set(cfg.colors.telegraph);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, roughness: 0.45, metalness: 0.15, emissive: new THREE.Color('#1c0f38'), emissiveIntensity: 1, transparent: true });
    this.wispMat = new THREE.MeshStandardMaterial({ color: '#0c0818', roughness: 0.6, emissive: new THREE.Color('#3b1f7a'), emissiveIntensity: 0.8, transparent: true });
    this.auraMat = new THREE.MeshBasicMaterial({ color: this.aura, transparent: true, opacity: 0.45, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.shardMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true });
    this.reachMat = new THREE.MeshBasicMaterial({ color: this.tele, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

    const shape = new THREE.Group();
    shape.scale.setScalar(SCALE);
    const body = new THREE.Mesh(GEO.body, this.bodyMat);
    body.name = 'sh-body';
    body.scale.set(1, 1, 0.8);
    body.castShadow = true;
    const aura = new THREE.Mesh(GEO.body, this.auraMat);
    aura.name = 'sh-aura';
    aura.scale.set(1.14, 1.08, 0.95);
    aura.position.y = -0.03;
    this.auraMesh = aura;
    shape.add(body, aura);
    this.shard = new THREE.Mesh(GEO.shard, this.shardMat);
    this.shard.name = 'sh-shard';
    this.shard.position.set(0.12, 0.42, 0.33);
    this.shard.scale.set(0.8, 1.3, 0.8);
    shape.add(this.shard);
    for (const [ex, ey, rz] of [[0.1, 0.68, 0.35], [0.28, 0.63, 0.1]]) {
      const eye = new THREE.Mesh(GEO.eye, this.eyeMat);
      eye.position.set(ex, ey, 0.28);
      eye.scale.set(1.7, 0.55, 0.8); // narrow slits
      eye.rotation.z = rz;
      shape.add(eye);
    }
    for (const t of TENDRILS) {
      const m = new THREE.Mesh(GEO.tendril, this.wispMat);
      m.position.set(t.x, t.y, 0.12);
      m.rotation.z = t.rz;
      m.scale.setScalar(t.s);
      this.tendrils.push(m);
      shape.add(m);
    }
    this.bodyGroup.add(shape);
    this.root.add(this.bodyGroup);

    this.shadow = new THREE.Mesh(GEO.shadow, new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false }));
    this.shadow.name = 'sh-shadow';
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.scale.set(1, 0.55, 1);
    this.root.add(this.shadow);

    this.reach = new THREE.Mesh(GEO.reach, this.reachMat);
    this.reach.name = 'sh-reach';
    this.reach.rotation.x = -Math.PI / 2;
    this.reach.position.set(0, 0.04, 0.25);
    this.reach.scale.y = 7;
    this.root.add(this.reach);

    this.barBg = new THREE.Mesh(GEO.bar, new THREE.MeshBasicMaterial({ color: '#050b1a', transparent: true, opacity: 0.8, depthTest: false }));
    this.barFg = new THREE.Mesh(GEO.bar, new THREE.MeshBasicMaterial({ color: '#7ee8ff', depthTest: false }));
    this.barBg.scale.set(0.8, 1.6, 1);
    this.barBg.position.set(0, 1.2, 0.5);
    this.barFg.position.set(0, 1.2, 0.51);
    this.barBg.renderOrder = 10;
    this.barFg.renderOrder = 11;
    this.root.add(this.barBg, this.barFg);

    this.alert = new THREE.Mesh(GEO.alert, new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
    this.alert.position.set(0, 1.45, 0.3);
    this.root.add(this.alert);
  }

  bind(e: Enemy): void {
    this.engaged = false;
    this.root.visible = true;
    this.root.position.set(e.x, e.y, 0);
    this.root.scale.setScalar(1);
  }

  update(e: Enemy, elapsed: number, reduceMotion: boolean): void {
    const c = this.cfg;
    const st = e.state;
    if (st !== 'idle' && st !== 'patrol') this.engaged = true;
    if (e.health.hp < e.health.max) this.engaged = true;
    this.root.position.set(e.x, e.y, 0);
    const t = elapsed + this.seed;
    const still = reduceMotion || e.dormant;

    // smoke flicker: tendrils sway, the flame tip leans, the shard turns
    this.tendrils.forEach((m, i) => { m.rotation.z = TENDRILS[i].rz + (still ? 0 : Math.sin(t * 6.5 + i * 1.7) * 0.2); });
    this.bodyGroup.rotation.z = still ? 0 : Math.sin(t * 2.3) * 0.05;
    if (!still) this.shard.rotation.y = t * 2;
    const wob = still ? 0 : Math.sin(t * 6) * 0.035;
    let sy = 1 + wob;
    let sx = 1 - wob * 0.5;

    // telegraph: aura, eyes and shard ramp to magenta and brighten; it coils down
    const tg = e.telegraph;
    const attacking = st === 'attack';
    const heat = attacking ? 1 : tg;
    this.tmp.copy(this.glow).lerp(this.tele, heat);
    this.eyeMat.color.copy(this.tmp);
    this.shardMat.color.copy(this.tmp);
    this.auraMat.color.copy(this.aura).lerp(this.tele, heat);
    const pulse = heat > 0 && !reduceMotion ? 0.12 * Math.sin(t * 28) : 0;
    let auraOpacity = 0.45 + heat * 0.5 + pulse;
    // the aura flares outward during the wind-up: readable even at a glance
    this.auraMesh.scale.set(1.14 + 0.32 * heat, 1.08 + 0.2 * heat, 0.95 + 0.2 * heat);
    if (st === 'prepareAttack') {
      sy -= 0.18 * tg;
      sx += 0.14 * tg;
    } else if (attacking) {
      sx += 0.2;
      sy -= 0.08;
    } else if (st === 'stagger') {
      sx -= 0.1;
      sy += 0.08;
    }
    this.bodyGroup.scale.set(e.facing * sx, sy, 1); // facing mirrors the eyes and shard
    const reachLen = c.attack.reach;
    this.reach.scale.x = reachLen;
    this.reach.position.x = e.facing * reachLen / 2;
    this.reachMat.opacity = st === 'prepareAttack' ? 0.25 + 0.6 * tg : attacking ? 0.9 : 0;

    // alert diamond while it notices you
    this.alert.visible = st === 'detect';
    if (this.alert.visible) this.alert.rotation.y = t * 4;

    // health bar
    const f = e.health.fraction;
    const showBar = this.engaged && st !== 'defeated' && !e.dormant;
    this.barBg.visible = showBar;
    this.barFg.visible = showBar;
    this.barFg.scale.set(Math.max(0.001, 0.78 * f), 1, 1);
    this.barFg.position.x = -0.39 * (1 - f);
    (this.barFg.material as THREE.MeshBasicMaterial).color.set(f > 0.34 ? '#7ee8ff' : '#d4a640');

    // dormant (wrong era): a faint, still silhouette; hit: flicker; defeat: dissolve into light
    let opacity = e.dormant ? 0.16 : 1;
    if (st === 'stagger') opacity = Math.floor(t * 30) % 2 ? 0.55 : 1;
    if (st === 'defeated') {
      const k = Math.min(1, e.fsm.elapsed / c.defeatTime);
      opacity = 1 - k;
      auraOpacity = 0.9 * (1 - k);
      this.root.scale.setScalar(1 - 0.6 * k);
    }
    if (e.dormant) auraOpacity = 0.08;
    this.bodyMat.opacity = opacity;
    this.wispMat.opacity = opacity;
    this.auraMat.opacity = Math.max(0, auraOpacity);
    this.shardMat.opacity = opacity;
    this.eyeMat.opacity = opacity;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.45 * opacity;
  }

  hide(): void {
    this.root.visible = false;
  }

  dispose(): void {
    for (const m of [this.bodyMat, this.wispMat, this.auraMat, this.shardMat, this.eyeMat, this.reachMat]) m.dispose();
  }
}

/** Pooled views mirroring EnemyManager.active (created at most up to the cap, then reused). */
export class EnemyViews {
  private live = new Map<number, EnemyView>();
  private free = new Map<string, EnemyView[]>();

  constructor(private scene: THREE.Scene) {}

  sync(enemies: readonly Enemy[], elapsed: number, reduceMotion: boolean): void {
    const keep = new Set<number>();
    for (const e of enemies) {
      keep.add(e.uid);
      let v = this.live.get(e.uid);
      if (!v) {
        v = this.free.get(e.cfg.id)?.pop() ?? new EnemyView(e.cfg);
        v.bind(e);
        this.scene.add(v.root);
        this.live.set(e.uid, v);
      }
      v.update(e, elapsed, reduceMotion);
    }
    for (const [uid, v] of this.live) {
      if (keep.has(uid)) continue;
      v.hide();
      this.scene.remove(v.root);
      this.live.delete(uid);
      const list = this.free.get(v.cfg.id) ?? [];
      list.push(v);
      this.free.set(v.cfg.id, list);
    }
  }

  get count(): number {
    return this.live.size;
  }
}
