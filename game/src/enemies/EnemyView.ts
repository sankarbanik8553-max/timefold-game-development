import * as THREE from 'three';
import { drawnAt } from '../utils/drawn';
import type { Enemy } from './EnemyAI';
import type { EnemyConfig } from './EnemyConfig';
import { withSculpt, type Sculpt, type SculptId } from './SculptedEnemy';

/**
 * Enemy views. Each builds a procedural body at once and swaps in its sculpted model
 * (SculptedEnemy.ts) when that has loaded; without the file the procedural body stays.
 *
 * `BaseEnemyView` owns what every enemy shares: the ground shadow, the telegraph
 * reach strip (one side for a lunge, both sides for a burst), the health bar, the
 * "noticed you" diamond, and the opacity rules (dormant in the wrong era, flicker when
 * hit, dissolve when defeated, faded for phasing wisps). Subclasses build the body and
 * animate it. Geometry is shared between views; each pooled view owns its materials,
 * because telegraphs and dissolves change them.
 *
 * Telegraph language (the same for every enemy, so it is learned once): the glow
 * turns magenta, the body changes shape, and a strip on the ground shows the reach.
 */
const SHARED = {
  shadow: new THREE.CircleGeometry(0.55, 24),
  reach: new THREE.PlaneGeometry(1, 0.08),
  bar: new THREE.PlaneGeometry(1, 0.08),
  alert: new THREE.OctahedronGeometry(0.11, 0),
};

/** Sculpts face +Z; this turns them towards +x but keeps the face in view. */
const SCULPT_YAW = 0.85;

export interface AnimateState {
  /** Seconds (seeded per view). */
  t: number;
  /** No idle motion (reduced motion, or dormant). */
  still: boolean;
  /** 0..1 wind-up / attack intensity. */
  heat: number;
  /** Body opacity this frame. */
  opacity: number;
  /** Echo Sight strength 0..1. */
  echo: number;
}

export abstract class BaseEnemyView {
  readonly root = new THREE.Group();
  /** Scaled for squash and mirrored for facing. */
  protected bodyGroup = new THREE.Group();
  protected glow = new THREE.Color();
  protected tele = new THREE.Color();
  protected tmp = new THREE.Color();
  protected seed = Math.random() * 10;
  private reachMat: THREE.MeshBasicMaterial;
  private reach: THREE.Mesh;
  private shadow: THREE.Mesh;
  private shadowMat: THREE.MeshBasicMaterial;
  private barBg: THREE.Mesh;
  private barFg: THREE.Mesh;
  private barY = 0;
  private alert: THREE.Mesh;
  /** Bar and "!" together, so that they can be turned to a camera that moves freely. */
  private signs = new THREE.Group();
  private open = false;
  /** The sculpted body once loaded; it replaces the parts listed in `simple`. */
  protected sculpt: Sculpt | null = null;
  protected simple: THREE.Object3D[] = [];
  private disposed = false;
  /** How far the sculpt turns sideways (a runner shows more of its side). */
  protected sculptYaw = SCULPT_YAW;
  private yaw = SCULPT_YAW;
  private lastFacing = 1;
  private at = { x: 0, y: 0, z: 0 };
  /** Towards the hero across the road, in radians. */
  private heading = 0;
  /** Bar shows once the enemy has noticed the player or taken damage. */
  private engaged = false;

  constructor(readonly cfg: EnemyConfig) {
    this.glow.set(cfg.colors.glow);
    this.tele.set(cfg.colors.telegraph);
    this.root.add(this.bodyGroup);

    this.shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false });
    this.shadow = new THREE.Mesh(SHARED.shadow, this.shadowMat);
    this.shadow.name = 'sh-shadow';
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.scale.set(Math.max(1, cfg.halfWidth / 0.4), 0.55, 1);
    this.root.add(this.shadow);

    this.reachMat = new THREE.MeshBasicMaterial({ color: this.tele, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.reach = new THREE.Mesh(SHARED.reach, this.reachMat);
    this.reach.name = 'sh-reach';
    this.reach.rotation.x = -Math.PI / 2;
    this.reach.position.set(0, 0.04, 0.25);
    this.reach.scale.y = 7;
    this.root.add(this.reach);

    const top = (cfg.hover ?? 0) + cfg.height + 0.35;
    this.barY = top;
    this.barBg = new THREE.Mesh(SHARED.bar, new THREE.MeshBasicMaterial({ color: '#050b1a', transparent: true, opacity: 0.8, depthTest: false }));
    this.barFg = new THREE.Mesh(SHARED.bar, new THREE.MeshBasicMaterial({ color: '#7ee8ff', depthTest: false }));
    this.barBg.scale.set(0.8, 1.6, 1);
    this.barBg.position.set(0, top, 0.5);
    this.barFg.position.set(0, top, 0.51);
    this.barBg.renderOrder = 10;
    this.barFg.renderOrder = 11;
    this.signs.add(this.barBg, this.barFg);
    this.root.add(this.signs);

    this.alert = new THREE.Mesh(SHARED.alert, new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
    this.alert.position.set(0, top + 0.25, 0.3);
    this.signs.add(this.alert);
  }

  bind(e: Enemy): void {
    this.engaged = false;
    this.root.visible = true;
    this.place(e);
    this.root.scale.setScalar(1);
  }

  private place(e: Enemy): void {
    const at = drawnAt(e, this.at);
    this.root.position.set(at.x, at.y, at.z);
  }

  /** On the road: turned towards the hero, the bar towards the camera. Call after `update`. */
  face(e: Enemy, hero: THREE.Vector3, camera: THREE.Vector3, dt: number): void {
    this.open = true;
    const p = this.root.position, chase = e.alive && e.state !== 'patrol' && e.state !== 'idle';
    const want = chase ? Math.max(-0.95, Math.min(0.95, Math.atan2(hero.z - p.z, Math.max(0.6, Math.abs(hero.x - p.x))))) * -e.facing : 0;
    if (e.state !== 'attack') this.heading += (want - this.heading) * (1 - Math.exp(-9 * dt));
    this.root.rotation.y = this.heading;
    this.signs.rotation.y = Math.atan2(camera.x - p.x, camera.z - p.z) - this.heading;
  }

  /** Open places: stand here, turned this way, with the bar towards the camera. Call after `update`. */
  stand(at: THREE.Vector3, heading: number, cameraYaw: number): void {
    this.open = true;
    this.root.position.copy(at);
    this.root.rotation.y = heading;
    this.signs.rotation.y = cameraYaw - heading;
  }

  update(e: Enemy, elapsed: number, reduceMotion: boolean, echo = 0): void {
    const c = this.cfg;
    const st = e.state;
    if (st !== 'idle' && st !== 'patrol') this.engaged = true;
    if (e.health.hp < e.health.max) this.engaged = true;
    this.place(e);
    const t = elapsed + this.seed;
    const still = reduceMotion || e.dormant;
    const heat = st === 'attack' ? 1 : e.telegraph;

    // reach strip on the ground: in front for a lunge, both sides for a burst
    // a long pounce shows all the ground it covers
    const r = c.attack.reach + (c.behavior === 'shielder' || c.behavior === 'tracker' ? c.attack.lungeSpeed * c.attack.active : 0);
    if (c.attack.shape === 'burst') {
      this.reach.scale.x = 2 * r;
      this.reach.position.x = 0;
    } else {
      this.reach.scale.x = r;
      this.reach.position.x = e.facing * r / 2;
    }
    this.reachMat.opacity = c.attack.shape === 'bolt' ? 0 : st === 'prepareAttack' ? 0.25 + 0.6 * e.telegraph : st === 'attack' ? 0.9 : 0;

    this.alert.visible = st === 'detect';
    if (this.alert.visible) this.alert.rotation.y = t * 4;

    const f = e.health.fraction;
    const showBar = this.engaged && st !== 'defeated' && !e.dormant && ((!e.phased && !e.decoys.length) || echo > 0.3); // a bar would give a mimic away
    this.barBg.visible = showBar;
    this.barFg.visible = showBar;
    this.barFg.scale.set(Math.max(0.001, 0.78 * f), 1, 1);
    this.barFg.position.x = -0.39 * (1 - f);
    this.barBg.position.y = this.barFg.position.y = this.barY - (c.hover ?? 0) + e.hover; // follows a machine that has dropped
    (this.barFg.material as THREE.MeshBasicMaterial).color.set(f > 0.34 ? '#7ee8ff' : '#d4a640');

    let opacity = e.dormant ? 0.16 : 1;
    if (st === 'stagger' && !e.disabled) opacity = 0.8 + 0.15 * Math.cos(t * 26); // a shiver, not a flicker
    let scale = 1;
    if (st === 'defeated') {
      const k = Math.min(1, e.fsm.elapsed / c.defeatTime);
      opacity = 1 - k;
      scale = 1 - 0.6 * k;
    }
    this.root.scale.setScalar(scale);
    this.shadowMat.opacity = 0.45 * opacity * (e.phased ? 0.2 : 1);
    this.animate(e, { t, still, heat, opacity, echo });
  }

  /** Load the model and put it in `parent` in place of the `simple` parts. */
  protected useSculpt(id: SculptId, name: string, parent: THREE.Object3D, rest?: number): void {
    withSculpt(id, name, rest ?? 0.35, () => !this.disposed, (s) => {
      this.sculpt = s;
      const turn = new THREE.Group();
      turn.name = 'sculpt-turn';
      turn.add(s.mesh);
      parent.add(turn);
      for (const o of this.simple) o.visible = false;
      this.onSculpt();
    });
  }

  /** Called once when the sculpt has replaced the simple body. */
  protected onSculpt(): void {}

  /**
   * Turn the sculpt towards where it is going, a little to the camera so its face shows.
   * The body group is mirrored for facing, so a turn starts from the mirrored angle.
   */
  protected turnSculpt(facing: number, still: boolean): void {
    const turn = this.sculpt?.mesh.parent;
    if (!turn) return;
    if (facing !== this.lastFacing) this.yaw = -this.yaw;
    this.lastFacing = facing;
    const want = this.open ? 0 : this.sculptYaw; // seen from all sides it simply faces where it goes
    this.yaw = still ? want : this.yaw + (want - this.yaw) * 0.18;
    turn.rotation.y = this.yaw;
  }

  /** Build-specific body animation and materials. */
  protected abstract animate(e: Enemy, s: AnimateState): void;

  hide(): void {
    this.root.visible = false;
  }

  dispose(): void {
    this.disposed = true;
    this.sculpt?.dispose();
    this.reachMat.dispose();
    this.shadowMat.dispose();
  }
}

// ---------------------------------------------------------------- Shadowling

/** Flame / teardrop silhouette, 1.06 tall: wide base, pointed tip. */
const PROFILE = [
  [0, 0], [0.26, 0.04], [0.4, 0.18], [0.43, 0.34], [0.39, 0.52], [0.3, 0.7], [0.19, 0.86], [0.09, 0.98], [0.02, 1.05], [0, 1.06],
].map(([r, y]) => new THREE.Vector2(r, y));

const SH_GEO = {
  body: new THREE.LatheGeometry(PROFILE, 26),
  shard: new THREE.OctahedronGeometry(0.1, 0),
  eye: new THREE.SphereGeometry(0.055, 10, 8),
  tendril: new THREE.ConeGeometry(0.075, 0.46, 7),
};

/** Tendrils: low "legs" of smoke at the sides and spines along the back. */
const TENDRILS = [
  { x: -0.34, y: 0.12, rz: 2.2, s: 1.0 }, { x: 0.3, y: 0.1, rz: -2.1, s: 0.9 },
  { x: -0.3, y: 0.56, rz: 1.0, s: 0.8 }, { x: -0.2, y: 0.78, rz: 0.75, s: 0.7 }, { x: -0.36, y: 0.34, rz: 1.35, s: 0.75 },
];
const SH_SCALE = 0.82; // lathe height 1.06 → about the config height (0.85)

/**
 * Shadowling: a small flame of living shadow with a violet aura rim, slit eyes, a
 * shard of Fracture crystal in its chest and smoky tendrils. Wind-up: aura, eyes and
 * shard turn magenta and flare, the body coils down.
 */
export class ShadowlingView extends BaseEnemyView {
  private bodyMat: THREE.MeshStandardMaterial;
  private auraMat: THREE.MeshBasicMaterial;
  private shardMat: THREE.MeshBasicMaterial;
  private eyeMat: THREE.MeshBasicMaterial;
  private wispMat: THREE.MeshStandardMaterial;
  private shard: THREE.Mesh;
  private auraMesh: THREE.Mesh;
  private tendrils: THREE.Mesh[] = [];
  private aura = new THREE.Color('#6a3cff');

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, roughness: 0.45, metalness: 0.15, emissive: new THREE.Color('#1c0f38'), emissiveIntensity: 1, transparent: true });
    this.wispMat = new THREE.MeshStandardMaterial({ color: '#0c0818', roughness: 0.6, emissive: new THREE.Color('#3b1f7a'), emissiveIntensity: 0.8, transparent: true });
    this.auraMat = new THREE.MeshBasicMaterial({ color: this.aura, transparent: true, opacity: 0.45, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.shardMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true });

    const shape = new THREE.Group();
    shape.scale.setScalar(SH_SCALE);
    const body = new THREE.Mesh(SH_GEO.body, this.bodyMat);
    body.name = 'sh-body';
    body.scale.set(1, 1, 0.8);
    body.castShadow = true;
    const aura = new THREE.Mesh(SH_GEO.body, this.auraMat);
    aura.name = 'sh-aura';
    aura.scale.set(1.14, 1.08, 0.95);
    aura.position.y = -0.03;
    this.auraMesh = aura;
    shape.add(body, aura);
    this.shard = new THREE.Mesh(SH_GEO.shard, this.shardMat);
    this.shard.name = 'sh-shard';
    this.shard.position.set(0.12, 0.42, 0.33);
    this.shard.scale.set(0.8, 1.3, 0.8);
    shape.add(this.shard);
    for (const [ex, ey, rz] of [[0.1, 0.68, 0.35], [0.28, 0.63, 0.1]]) {
      const eye = new THREE.Mesh(SH_GEO.eye, this.eyeMat);
      eye.position.set(ex, ey, 0.28);
      eye.scale.set(1.7, 0.55, 0.8); // narrow slits
      eye.rotation.z = rz;
      shape.add(eye);
    }
    for (const t of TENDRILS) {
      const m = new THREE.Mesh(SH_GEO.tendril, this.wispMat);
      m.position.set(t.x, t.y, 0.12);
      m.rotation.z = t.rz;
      m.scale.setScalar(t.s);
      this.tendrils.push(m);
      shape.add(m);
    }
    this.bodyGroup.add(shape);
    this.simple = shape.children.filter((o) => o !== aura);
    this.useSculpt('shadowling', 'sh-sculpt', this.bodyGroup, 0.6);
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat } = s;
    const st = e.state;
    this.tendrils.forEach((m, i) => { m.rotation.z = TENDRILS[i].rz + (still ? 0 : Math.sin(t * 6.5 + i * 1.7) * 0.2); });
    this.bodyGroup.rotation.z = still ? 0 : Math.sin(t * 2.3) * 0.05;
    if (!still) this.shard.rotation.y = t * 2;
    const wob = still ? 0 : Math.sin(t * 6) * 0.035;
    let sy = 1 + wob;
    let sx = 1 - wob * 0.5;

    this.tmp.copy(this.glow).lerp(this.tele, heat);
    this.eyeMat.color.copy(this.tmp);
    this.shardMat.color.copy(this.tmp);
    this.auraMat.color.copy(this.aura).lerp(this.tele, heat);
    const pulse = heat > 0 && !still ? 0.12 * Math.sin(t * 28) : 0;
    let auraOpacity = 0.45 + heat * 0.5 + pulse;
    // the aura flares outward during the wind-up: readable even at a glance
    this.auraMesh.scale.set(1.14 + 0.32 * heat, 1.08 + 0.2 * heat, 0.95 + 0.2 * heat);
    if (st === 'prepareAttack') {
      sy -= 0.18 * e.telegraph;
      sx += 0.14 * e.telegraph;
    } else if (st === 'attack') {
      sx += 0.2;
      sy -= 0.08;
    } else if (st === 'stagger') {
      sx -= 0.1;
      sy += 0.08;
    }
    this.bodyGroup.scale.set(e.facing * sx, sy, 1); // facing mirrors the eyes and shard
    this.turnSculpt(e.facing, still);
    this.sculpt?.set(s.opacity, heat, this.tele);

    const o = s.opacity;
    if (st === 'defeated') auraOpacity = 0.9 * o;
    if (e.dormant) auraOpacity = 0.08;
    this.bodyMat.opacity = o;
    this.wispMat.opacity = o;
    if (this.sculpt) auraOpacity -= 0.45 * o; // the sculpt has its own rim; the aura only flares
    this.auraMat.opacity = Math.max(0, auraOpacity);
    this.shardMat.opacity = o;
    this.eyeMat.opacity = o;
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bodyMat, this.wispMat, this.auraMat, this.shardMat, this.eyeMat]) m.dispose();
  }
}

// ---------------------------------------------------------------- Thorn Crawler

const TC_GEO = {
  body: new THREE.DodecahedronGeometry(0.5, 0),
  thorn: new THREE.ConeGeometry(0.07, 0.42, 6),
  eye: new THREE.SphereGeometry(0.05, 8, 6),
  leaf: new THREE.CircleGeometry(0.16, 6),
};
/** Thorns around the mound: angle (0 = up, ±π/2 = sideways along the path). */
const THORN_ANGLES = [-1.45, -1.15, -0.8, -0.45, -0.15, 0.15, 0.45, 0.8, 1.15, 1.45];

/**
 * Thorn Crawler: a low, wide mound of dark bramble ringed with thorns, two small
 * green eyes at the front and a few leaves. Bristle (wind-up): it shivers, the
 * thorns lengthen and turn magenta. Burst: thorns fully out on both sides. Recovery:
 * thorns droop and its eyes dim — the moment to strike.
 */
export class ThornCrawlerView extends BaseEnemyView {
  private bodyMat: THREE.MeshStandardMaterial;
  private thornMat: THREE.MeshStandardMaterial;
  private eyeMat: THREE.MeshBasicMaterial;
  private leafMat: THREE.MeshStandardMaterial;
  private sag = 0;
  private thorns: THREE.Mesh[] = [];

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, roughness: 0.85, flatShading: true, emissive: new THREE.Color('#0d1a06'), transparent: true });
    this.thornMat = new THREE.MeshStandardMaterial({ color: '#3d2a18', roughness: 0.6, emissive: new THREE.Color('#000000'), transparent: true });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true });
    this.leafMat = new THREE.MeshStandardMaterial({ color: '#4f7a2a', roughness: 0.8, side: THREE.DoubleSide, transparent: true });

    const body = new THREE.Mesh(TC_GEO.body, this.bodyMat);
    body.name = 'tc-body';
    body.scale.set(1.15, 0.72, 0.85);
    body.position.y = 0.34;
    body.castShadow = true;
    this.bodyGroup.add(body);
    for (const a of THORN_ANGLES) {
      const th = new THREE.Mesh(TC_GEO.thorn, this.thornMat);
      th.userData.a = a;
      this.thorns.push(th);
      this.bodyGroup.add(th);
    }
    for (const ex of [0.26, 0.42]) {
      const eye = new THREE.Mesh(TC_GEO.eye, this.eyeMat);
      eye.position.set(ex, 0.4, 0.34);
      this.bodyGroup.add(eye);
    }
    for (const [lx, ly, rz] of [[-0.3, 0.62, 0.6], [0.05, 0.7, -0.2], [-0.5, 0.42, 1.2]]) {
      const leaf = new THREE.Mesh(TC_GEO.leaf, this.leafMat);
      leaf.position.set(lx, ly, 0.2);
      leaf.rotation.set(-0.5, 0, rz);
      leaf.scale.set(1, 0.55, 1);
      this.bodyGroup.add(leaf);
    }
    this.simple = this.bodyGroup.children.filter((o) => !this.thorns.includes(o as THREE.Mesh));
    this.useSculpt('thornCrawler', 'tc-sculpt', this.bodyGroup, 0.5);
    this.placeThorns(0.6, 0);
  }

  /** Thorns radiate from the mound's centre; `len` 0.6 = resting, 1.6 = fully out. */
  private placeThorns(len: number, droop: number): void {
    for (const th of this.thorns) {
      const a = th.userData.a as number + Math.sign(th.userData.a as number) * droop;
      const rad = 0.42 + 0.2 * len * 0.5;
      th.position.set(Math.sin(a) * rad * 1.15, 0.3 + Math.cos(a) * rad * 0.72, 0);
      th.rotation.z = -a;
      th.scale.set(1, len, 1);
    }
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat } = s;
    const st = e.state;
    let len = 0.6;
    let droop = 0;
    let shiver = 0;
    if (st === 'prepareAttack') {
      len = 0.6 + 0.6 * e.telegraph;
      shiver = still ? 0 : 0.04 * Math.sin(t * 60) * e.telegraph;
    } else if (st === 'attack') len = 1.7;
    else if (st === 'recover') {
      len = 0.5;
      droop = 0.35; // limp thorns: open to a strike
    }
    this.placeThorns(len, droop);
    const breathe = still ? 0 : Math.sin(t * 1.8) * 0.025;
    this.bodyGroup.position.x = shiver;
    this.bodyGroup.scale.set(e.facing * (1 + breathe), 1 - breathe, 1);
    if (this.sculpt) {
      // its own thorns are carved; extra ones shoot out only for the burst
      for (const th of this.thorns) th.visible = heat > 0.05;
      this.sag += ((st === 'recover' ? 1 : 0) - this.sag) * (still ? 1 : 0.15);
      this.bodyGroup.scale.y *= 1 - 0.2 * this.sag; // sinks down, spent: open to a strike
      this.turnSculpt(e.facing, still);
      this.sculpt.set(s.opacity, heat, this.tele, st === 'recover' ? 0.3 : 1);
    }

    this.tmp.set('#3d2a18').lerp(this.tele, heat);
    this.thornMat.color.copy(this.tmp);
    this.thornMat.emissive.copy(this.tele).multiplyScalar(heat * 0.8);
    const eyes = st === 'recover' ? 0.35 : 1;
    this.eyeMat.color.copy(this.glow).lerp(this.tele, heat).multiplyScalar(eyes);

    const o = s.opacity;
    for (const m of [this.bodyMat, this.thornMat, this.eyeMat, this.leafMat]) m.opacity = o;
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bodyMat, this.thornMat, this.eyeMat, this.leafMat]) m.dispose();
  }
}

// ---------------------------------------------------------------- Echo Wisp

const EW_GEO = {
  core: new THREE.IcosahedronGeometry(0.2, 1),
  halo: new THREE.SphereGeometry(0.34, 18, 12),
  mote: new THREE.SphereGeometry(0.05, 8, 6),
  ring: new THREE.TorusGeometry(0.42, 0.03, 6, 32),
};

const ECHO_VIOLET = new THREE.Color('#b58cff');

/**
 * Echo Wisp: a pale glowing core in a soft halo with three orbiting motes, bobbing
 * in the air. When it fades, what is left is a faint afterimage, and a shimmering
 * ring marks where it will return (brighter as the return nears). With Echo Sight on,
 * the faded wisp stays clearly visible with a violet outline.
 */
export class EchoWispView extends BaseEnemyView {
  private coreMat: THREE.MeshBasicMaterial;
  private haloMat: THREE.MeshBasicMaterial;
  private moteMat: THREE.MeshBasicMaterial;
  private markMat: THREE.MeshBasicMaterial;
  private float = new THREE.Group();
  private motes: THREE.Mesh[] = [];
  private mark: THREE.Mesh;
  private halo: THREE.Mesh;

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.coreMat = new THREE.MeshBasicMaterial({ color: cfg.colors.body, transparent: true });
    this.haloMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    this.moteMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.markMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

    const core = new THREE.Mesh(EW_GEO.core, this.coreMat);
    core.name = 'ew-core';
    this.halo = new THREE.Mesh(EW_GEO.halo, this.haloMat);
    this.float.add(core, this.halo);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(EW_GEO.mote, this.moteMat);
      this.motes.push(m);
      this.float.add(m);
    }
    this.float.position.y = (cfg.hover ?? 0) + cfg.height / 2;
    this.bodyGroup.add(this.float);
    this.simple = [core];
    this.useSculpt('echoWisp', 'ew-sculpt', this.float, 0.08);

    this.mark = new THREE.Mesh(EW_GEO.ring, this.markMat);
    this.mark.name = 'ew-mark';
    this.mark.position.y = this.float.position.y;
    this.root.add(this.mark);
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat, echo } = s;
    const st = e.state;
    const base = (this.cfg.hover ?? 0) + this.cfg.height / 2;
    this.float.position.y = base + (still ? 0 : Math.sin(t * 2.6) * 0.08);
    this.motes.forEach((m, i) => {
      const a = (still ? 0 : t * 2.4) + (i * Math.PI * 2) / 3;
      m.position.set(Math.cos(a) * 0.38, Math.sin(a * 1.3) * 0.12, Math.sin(a) * 0.38);
    });
    // pulse wind-up: the halo swells and turns magenta
    const swell = st === 'attack' ? 1.9 : 1 + 0.45 * e.telegraph;
    this.halo.scale.setScalar(swell);
    this.tmp.copy(this.glow).lerp(this.tele, heat);
    this.haloMat.color.copy(this.tmp);
    this.moteMat.color.copy(this.tmp);

    let o = s.opacity;
    let haloO = 0.35 + 0.4 * heat;
    if (e.phased) {
      const seen = echo > 0.3;
      o = seen ? 0.6 : 0.07; // an afterimage — or, with Echo Sight, still clearly there
      haloO = seen ? 0.45 : 0.05;
      this.haloMat.color.set(seen ? '#b58cff' : this.cfg.colors.glow);
    }
    if (this.sculpt) haloO *= 0.3 + 0.7 * heat; // keep its face clear until it winds up
    if (st === 'defeated') haloO *= o;
    if (e.dormant) haloO = 0.05;
    this.bodyGroup.scale.x = e.facing;
    this.turnSculpt(e.facing, still);
    const violet = e.phased && echo > 0.3;
    this.sculpt?.set(o, violet ? 0.6 : heat, violet ? ECHO_VIOLET : this.tele);
    this.coreMat.opacity = o;
    this.moteMat.opacity = o;
    this.haloMat.opacity = haloO;

    // where it will reappear
    if (e.phased && e.blinkTo !== null) {
      this.mark.visible = true;
      this.mark.position.x = e.blinkTo - this.root.position.x;
      this.mark.rotation.y = still ? 0 : t * 3;
      this.mark.rotation.x = Math.PI / 2 * 0.3;
      const k = 0.35 + 0.35 * Math.sin(t * 12) * (still ? 0 : 1);
      this.markMat.opacity = Math.max(0.2, k);
      this.mark.scale.setScalar(0.8 + 0.2 * Math.sin(t * 6));
    } else {
      this.mark.visible = false;
      this.markMat.opacity = 0;
    }
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.coreMat, this.haloMat, this.moteMat, this.markMat]) m.dispose();
  }
}

// ---------------------------------------------------------------- Crystal Stalker

const CS_GEO = {
  body: new THREE.DodecahedronGeometry(0.5, 0),
  leg: new THREE.ConeGeometry(0.13, 0.5, 5),
  crystal: new THREE.ConeGeometry(0.17, 1, 5),
  eye: new THREE.SphereGeometry(0.05, 8, 6),
};
/** The shell: crystals standing around it. x, z, lean, height. */
const SHELL = [
  [-1.1, 0.15, 0.4, 1.6], [-0.75, 0.55, 0.28, 1.05], [-0.1, 0.7, 0.05, 0.75], [0.6, 0.6, -0.2, 1.0],
  [1.08, 0.2, -0.4, 1.65], [-0.6, -0.45, 0.25, 1.9], [0.05, -0.5, 0, 2.2], [0.65, -0.42, -0.25, 1.85],
];
/** Pale ice: the scenery's crystals are violet, the shell must stand out from them. */
const ICE = new THREE.Color('#8fd8ff');

/**
 * Crystal Stalker: a prowling animal of dark rock with a ridge of crystal. Shell up:
 * tall pale crystals stand around it. They burst outwards when its pounce breaks them,
 * and it sinks down, dim and open to a strike.
 */
export class CrystalStalkerView extends BaseEnemyView {
  private bodyMat: THREE.MeshStandardMaterial;
  private ridgeMat: THREE.MeshStandardMaterial;
  private eyeMat: THREE.MeshBasicMaterial;
  private shellMat: THREE.MeshStandardMaterial;
  private shell = new THREE.Group();
  /** 0..1 how far the shell has grown. */
  private grown = 0;
  private sag = 0;

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, roughness: 0.8, flatShading: true, transparent: true });
    this.ridgeMat = new THREE.MeshStandardMaterial({ color: '#8a55d8', emissive: this.glow, emissiveIntensity: 0.5, roughness: 0.3, flatShading: true, transparent: true });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: '#7ee8ff', transparent: true });
    this.shellMat = new THREE.MeshStandardMaterial({ color: '#e4f4ff', emissive: ICE, emissiveIntensity: 0.6, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.7, depthWrite: false });
    const body = new THREE.Mesh(CS_GEO.body, this.bodyMat);
    body.name = 'cs-body';
    body.scale.set(1.35, 0.75, 0.75);
    body.position.y = 0.55;
    body.castShadow = true;
    this.bodyGroup.add(body);
    for (const [x, z] of [[-0.45, 0.2], [-0.4, -0.2], [0.45, 0.2], [0.4, -0.2]]) {
      const leg = new THREE.Mesh(CS_GEO.leg, this.bodyMat);
      leg.position.set(x, 0.25, z);
      leg.rotation.x = Math.PI;
      this.bodyGroup.add(leg);
    }
    for (const [x, h] of [[-0.35, 0.4], [-0.05, 0.6], [0.25, 0.45]]) {
      const c = new THREE.Mesh(CS_GEO.crystal, this.ridgeMat);
      c.position.set(x, 0.85, 0);
      c.scale.set(0.8, h, 0.8);
      this.bodyGroup.add(c);
    }
    for (const x of [0.45, 0.6]) {
      const eye = new THREE.Mesh(CS_GEO.eye, this.eyeMat);
      eye.position.set(x, 0.62, 0.3);
      this.bodyGroup.add(eye);
    }
    this.simple = [...this.bodyGroup.children];
    this.useSculpt('crystalStalker', 'cs-sculpt', this.bodyGroup, 0.55);

    this.shell.name = 'cs-shell';
    for (const [x, z, lean, h] of SHELL) {
      const c = new THREE.Mesh(CS_GEO.crystal, this.shellMat);
      c.position.set(x, h / 2 - 0.05, z);
      c.rotation.z = lean;
      c.scale.y = h;
      this.shell.add(c);
    }
    this.shell.visible = false;
    this.root.add(this.shell);
  }

  override bind(e: Enemy): void {
    super.bind(e);
    this.grown = 0;
    this.shell.visible = false;
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat } = s;
    const st = e.state;
    const rate = still ? 1 : 0.2;
    this.grown += ((e.shielded ? 1 : 0) - this.grown) * rate;
    this.sag += ((st === 'recover' ? 1 : 0) - this.sag) * (still ? 1 : 0.15);
    const walk = still || Math.abs(e.vx) < 0.1 ? 0 : Math.sin(t * 9) * 0.03;
    const crouch = st === 'prepareAttack' ? 0.22 * e.telegraph : 0;
    this.bodyGroup.position.y = Math.abs(walk);
    this.bodyGroup.rotation.z = walk + (st === 'attack' ? -0.12 * e.facing : 0);
    this.bodyGroup.scale.set(e.facing * (1 + crouch * 0.5 + (st === 'attack' ? 0.15 : 0)), 1 - crouch - 0.18 * this.sag, 1);
    this.turnSculpt(e.facing, still);
    this.sculpt?.set(s.opacity, heat, this.tele, st === 'recover' ? 0.35 : 1);

    // growing: up from the ground; breaking: outwards and gone
    this.shell.visible = this.grown > 0.03 && st !== 'defeated';
    const breaking = !e.shielded;
    this.shell.scale.set(breaking ? 1.5 - 0.5 * this.grown : 1, breaking ? 1 : Math.max(0.05, this.grown), breaking ? 1.5 - 0.5 * this.grown : 1);
    this.shellMat.opacity = (breaking ? this.grown : 1) * (0.62 + (still ? 0 : 0.08 * Math.sin(t * 4))) * s.opacity;
    this.shellMat.emissive.copy(ICE).lerp(this.tele, heat);
    this.ridgeMat.emissive.copy(this.glow).lerp(this.tele, heat);
    for (const m of [this.bodyMat, this.ridgeMat, this.eyeMat]) m.opacity = s.opacity;
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bodyMat, this.ridgeMat, this.eyeMat, this.shellMat]) m.dispose();
  }
}

// ---------------------------------------------------------------- Chronari Drone

const CD_GEO = {
  body: new THREE.SphereGeometry(0.34, 20, 14),
  ring: new THREE.TorusGeometry(0.42, 0.04, 8, 28),
  lens: new THREE.SphereGeometry(0.14, 14, 10),
  charge: new THREE.SphereGeometry(0.2, 12, 8),
  line: new THREE.PlaneGeometry(1, 0.05),
};

/**
 * Chronari Drone: a round guard machine with a big lens. Aiming: a thin line shows where
 * the bolt will go and light gathers at the lens; the line thickens once the aim is
 * locked. Switched off: it lies tilted on the ground with its lens dark.
 */
export class ChronariDroneView extends BaseEnemyView {
  private bodyMat: THREE.MeshStandardMaterial;
  private ringMat: THREE.MeshStandardMaterial;
  private lensMat: THREE.MeshBasicMaterial;
  private chargeMat: THREE.MeshBasicMaterial;
  private lineMat: THREE.MeshBasicMaterial;
  private float = new THREE.Group();
  private charge: THREE.Mesh;
  private line: THREE.Mesh;
  private tilt = 0;

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, metalness: 0.6, roughness: 0.4, transparent: true });
    this.ringMat = new THREE.MeshStandardMaterial({ color: '#b98a3c', metalness: 0.7, roughness: 0.35, transparent: true });
    this.lensMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true });
    this.chargeMat = new THREE.MeshBasicMaterial({ color: this.tele, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.lineMat = new THREE.MeshBasicMaterial({ color: this.tele, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const body = new THREE.Mesh(CD_GEO.body, this.bodyMat);
    body.name = 'cd-body';
    body.castShadow = true;
    const ring = new THREE.Mesh(CD_GEO.ring, this.ringMat);
    ring.rotation.y = 0.6;
    const lens = new THREE.Mesh(CD_GEO.lens, this.lensMat);
    lens.position.set(0.2, 0, 0.24);
    this.float.add(body, ring, lens);
    this.bodyGroup.add(this.float);
    this.simple = [body, ring, lens];
    this.useSculpt('chronariDrone', 'cd-sculpt', this.float, 0.4);
    this.charge = new THREE.Mesh(CD_GEO.charge, this.chargeMat);
    this.charge.position.set(cfg.halfWidth, -0.08, 0.3);
    this.float.add(this.charge);
    this.line = new THREE.Mesh(CD_GEO.line, this.lineMat);
    this.line.name = 'cd-aim';
    this.root.add(this.line);
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat } = s;
    const h = this.cfg.height;
    this.float.position.y = e.hover + h / 2 + (still || e.disabled ? 0 : Math.sin(t * 2.2) * 0.06);
    this.tilt += ((e.disabled ? 1 : 0) - this.tilt) * (still ? 1 : 0.15);
    this.float.rotation.z = -0.45 * this.tilt + (still ? 0 : Math.sin(t * 1.7) * 0.04 * (1 - this.tilt));
    this.bodyGroup.scale.x = e.facing;
    this.turnSculpt(e.facing, still);
    this.sculpt?.set(s.opacity, heat * 0.7, this.tele, e.disabled ? 0.05 : 1);
    this.lensMat.color.copy(this.glow).lerp(this.tele, heat).multiplyScalar(e.disabled ? 0.12 : 1);
    this.chargeMat.opacity = e.state === 'prepareAttack' ? 0.3 + 0.6 * heat : 0;
    this.charge.scale.setScalar(0.3 + 1.0 * heat);
    for (const m of [this.bodyMat, this.ringMat, this.lensMat]) m.opacity = s.opacity;

    this.line.visible = e.state === 'prepareAttack' && e.aim !== null;
    if (this.line.visible) {
      const a = this.cfg.attack;
      const locked = e.fsm.elapsed >= a.telegraph - (a.bolt?.lock ?? 0);
      const x0 = e.facing * this.cfg.halfWidth;
      const y0 = e.hover + h * 0.4;
      const x1 = e.aim!.x - this.root.position.x;
      const y1 = e.aim!.y - this.root.position.y;
      this.line.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.1);
      this.line.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      this.line.scale.set(Math.hypot(x1 - x0, y1 - y0), locked ? 2.4 : 1, 1);
      this.lineMat.opacity = locked ? 0.9 : 0.35;
    }
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bodyMat, this.ringMat, this.lensMat, this.chargeMat, this.lineMat]) m.dispose();
  }
}

// ---------------------------------------------------------------- Rift Hound

const RH_GEO = {
  body: new THREE.CapsuleGeometry(0.24, 0.85, 4, 10).rotateZ(Math.PI / 2),
  head: new THREE.ConeGeometry(0.17, 0.5, 6).rotateZ(-Math.PI / 2),
  leg: new THREE.ConeGeometry(0.07, 0.62, 5).rotateX(Math.PI),
  spike: new THREE.ConeGeometry(0.07, 0.34, 4),
  ring: new THREE.TorusGeometry(0.2, 0.022, 6, 24),
};

/**
 * Rift Hound: a lean running hunter with a ridge of crystal. It gallops, sinks back on its
 * haunches before the leap, and while a bell has its attention it lowers its head and gold
 * rings of sound spread above it.
 */
export class RiftHoundView extends BaseEnemyView {
  private bodyMat: THREE.MeshStandardMaterial;
  private ridgeMat: THREE.MeshBasicMaterial;
  private rings: THREE.Mesh[] = [];
  private lean = 0;

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.sculptYaw = 1.12;
    this.bodyMat = new THREE.MeshStandardMaterial({ color: cfg.colors.body, roughness: 0.7, flatShading: true, transparent: true });
    this.ridgeMat = new THREE.MeshBasicMaterial({ color: this.glow, transparent: true });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      this.bodyGroup.add(o);
      return o;
    };
    const body = add(RH_GEO.body, this.bodyMat, 0, 0.68);
    body.name = 'rh-body';
    body.castShadow = true;
    add(RH_GEO.head, this.bodyMat, 0.8, 0.82);
    for (const [x, z] of [[-0.45, 0.14], [-0.4, -0.14], [0.42, 0.14], [0.46, -0.14]]) add(RH_GEO.leg, this.bodyMat, x, 0.31, z);
    for (const x of [-0.4, -0.15, 0.1, 0.35]) add(RH_GEO.spike, this.ridgeMat, x, 1.0);
    this.simple = [...this.bodyGroup.children];
    this.useSculpt('riftHound', 'rh-sculpt', this.bodyGroup, 0.6);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(RH_GEO.ring, new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
      ring.name = 'rh-listening';
      ring.visible = false;
      this.rings.push(ring);
      this.root.add(ring);
    }
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat } = s;
    const pace = still ? 0 : Math.min(1, Math.abs(e.vx) / 3);
    const stride = Math.sin(t * (6 + 9 * pace));
    const crouch = e.state === 'prepareAttack' ? e.telegraph : 0;
    const leap = e.state === 'attack' ? 1 : 0;
    this.lean += ((leap ? 0.2 : crouch * -0.16 + (e.distracted ? -0.14 : 0)) - this.lean) * (still ? 1 : 0.25);
    this.bodyGroup.position.set(-e.facing * crouch * 0.22, Math.max(0, stride) * 0.12 * pace + leap * 0.25, 0);
    this.bodyGroup.rotation.z = e.facing * (this.lean + stride * 0.075 * pace);
    this.bodyGroup.scale.set(e.facing * (1 + leap * 0.12 - crouch * 0.06), 1 - crouch * 0.14 + (still ? 0 : Math.sin(t * 3) * 0.012), 1);
    this.turnSculpt(e.facing, still);
    this.sculpt?.set(s.opacity, heat, this.tele, e.distracted ? 0.5 : 1);
    this.ridgeMat.color.copy(this.glow).lerp(this.tele, heat);
    for (const m of [this.bodyMat, this.ridgeMat]) m.opacity = s.opacity;
    this.rings.forEach((r, i) => {
      r.visible = e.distracted;
      const k = still ? 0.4 + i * 0.3 : (t * 0.8 + i * 0.5) % 1;
      r.position.set(e.facing * 0.55, 1.55, 0.3);
      r.scale.setScalar(0.4 + 1.3 * k);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
    });
  }

  override dispose(): void {
    super.dispose();
    for (const m of [this.bodyMat, this.ridgeMat]) m.dispose();
    for (const r of this.rings) (r.material as THREE.Material).dispose();
  }
}

// ---------------------------------------------------------------- Memory Phantom

const MP_GEO = {
  robe: new THREE.ConeGeometry(0.5, 1.5, 12, 1, true).translate(0, 0.75, 0),
  mask: new THREE.SphereGeometry(0.17, 14, 10).translate(0, 1.42, 0.12),
};
const VIOLET = new THREE.Color('#c48bff');

/** A copy of the phantom's body with its own materials: a false echo. */
class PhantomGhost {
  readonly root = new THREE.Group();
  private mats: (THREE.MeshStandardMaterial & { rest?: number })[] = [];

  constructor(source: THREE.Object3D) {
    this.root.name = 'mp-echo';
    const copy = source.clone(true);
    copy.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = false;
      m.material = (m.material as THREE.MeshStandardMaterial).clone();
      this.mats.push(m.material as THREE.MeshStandardMaterial);
    });
    this.root.add(copy);
  }

  /** Follow the real one's glow exactly; Echo Sight thins it out. */
  look(opacity: number, from: THREE.MeshStandardMaterial | undefined): void {
    for (const m of this.mats) {
      m.transparent = true;
      m.opacity = opacity;
      if (!from?.emissive || !m.emissive) continue;
      m.emissive.copy(from.emissive);
      m.emissiveIntensity = from.emissiveIntensity;
      m.color.copy(from.color);
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const m of this.mats) m.dispose();
  }
}

/**
 * Memory Phantom: a floating robe with a white mask. Its echoes look and move exactly like
 * it; only the real one has a shadow and marks the ground. Echo Sight fades the echoes and
 * edges the real one in violet.
 */
export class MemoryPhantomView extends BaseEnemyView {
  private robeMat: THREE.MeshStandardMaterial;
  private maskMat: THREE.MeshStandardMaterial;
  private float = new THREE.Group();
  private ghosts: PhantomGhost[] = [];
  private seen = 1;

  constructor(cfg: EnemyConfig) {
    super(cfg);
    this.sculptYaw = 0.5;
    this.robeMat = new THREE.MeshStandardMaterial({ color: '#3a4066', emissive: '#1a2048', roughness: 0.9, side: THREE.DoubleSide, transparent: true });
    this.maskMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', emissive: '#6d7aa8', transparent: true });
    const robe = new THREE.Mesh(MP_GEO.robe, this.robeMat);
    robe.name = 'mp-body';
    const mask = new THREE.Mesh(MP_GEO.mask, this.maskMat);
    this.float.add(robe, mask);
    this.bodyGroup.add(this.float);
    this.simple = [robe, mask];
    this.useSculpt('memoryPhantom', 'mp-sculpt', this.float, 0.75);
  }

  protected override onSculpt(): void {
    for (const g of this.ghosts) g.dispose(); // copies of the simple body: build them again
    this.ghosts = [];
  }

  protected animate(e: Enemy, s: AnimateState): void {
    const { t, still, heat, echo } = s;
    const goal = e.phased ? (echo > 0.3 ? 0.45 : 0) : 1;
    this.seen += (goal - this.seen) * (still ? 1 : 0.16);
    const opacity = s.opacity * (this.seen > 0.985 ? 1 : this.seen);
    const pose = (o: THREE.Object3D, facing: number, phase: number) => {
      o.position.y = this.cfg.hover! + (still ? 0 : Math.sin(t * 1.9 + phase) * 0.07) + 0.18 * e.telegraph * (e.state === 'prepareAttack' ? 1 : 0) - (e.state === 'attack' ? 0.08 : 0);
      o.rotation.z = still ? 0 : Math.sin(t * 1.3 + phase) * 0.05 - facing * Math.min(0.12, Math.abs(e.vx) * 0.05);
      const wide = e.state === 'attack' ? 1.14 : 1;
      o.scale.set(facing * wide, wide, wide);
    };
    pose(this.bodyGroup, e.facing, 0);
    this.turnSculpt(e.facing, still);
    this.bodyGroup.visible = opacity > 0.02;
    const show = echo * (e.decoys.length || e.phased ? 1 : 0); // Echo Sight marks the real one
    if (heat > 0) this.sculpt?.set(opacity, heat, this.tele);
    else this.sculpt?.set(opacity, 0.75 * show, VIOLET);
    this.robeMat.emissive.set('#1a2048').lerp(this.tele, heat).lerp(VIOLET, 0.6 * show * (1 - heat));
    for (const m of [this.robeMat, this.maskMat]) m.opacity = opacity;

    while (this.ghosts.length < e.decoys.length) {
      const g = new PhantomGhost(this.sculpt ? this.sculpt.mesh.parent! : this.float);
      this.ghosts.push(g);
      this.root.add(g.root);
    }
    this.ghosts.forEach((g, i) => {
      const d = e.decoys[i];
      g.root.visible = Boolean(d) && e.state !== 'defeated';
      if (!d) return;
      g.root.position.x = d.x - this.root.position.x;
      pose(g.root, d.facing, 2 + i * 2);
      g.look((0.995 - 0.82 * echo) * this.seen, heat > 0 || !show ? this.sculpt?.mat : undefined);
    });
  }

  override dispose(): void {
    super.dispose();
    for (const g of this.ghosts) g.dispose();
    this.robeMat.dispose();
    this.maskMat.dispose();
  }
}

/** The view for an enemy kind. */
export function createEnemyView(cfg: EnemyConfig): BaseEnemyView {
  switch (cfg.id) {
    case 'thornCrawler': return new ThornCrawlerView(cfg);
    case 'echoWisp': return new EchoWispView(cfg);
    case 'crystalStalker': return new CrystalStalkerView(cfg);
    case 'chronariDrone': return new ChronariDroneView(cfg);
    case 'riftHound': return new RiftHoundView(cfg);
    case 'memoryPhantom': return new MemoryPhantomView(cfg);
    default: return new ShadowlingView(cfg);
  }
}

/** Pooled views mirroring EnemyManager.active (created at most up to the cap, then reused). */
export class EnemyViews {
  private live = new Map<number, BaseEnemyView>();
  private free = new Map<string, BaseEnemyView[]>();

  constructor(private scene: THREE.Scene) {}

  sync(enemies: readonly Enemy[], elapsed: number, reduceMotion: boolean, echo = 0, eye?: { hero: THREE.Vector3; camera: THREE.Vector3; dt: number }): void {
    const keep = new Set<number>();
    for (const e of enemies) {
      keep.add(e.uid);
      let v = this.live.get(e.uid);
      if (!v) {
        v = this.free.get(e.cfg.id)?.pop() ?? createEnemyView(e.cfg);
        v.bind(e);
        this.scene.add(v.root);
        this.live.set(e.uid, v);
      }
      v.update(e, elapsed, reduceMotion, echo);
      if (eye) v.face(e, eye.hero, eye.camera, eye.dt);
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

  /** Build the bodies a level will need now, so none is built in the middle of a fight. Returns them for the warm-up. */
  prepare(need: ReadonlyMap<EnemyConfig, number>): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const [cfg, n] of need) {
      const list = this.free.get(cfg.id) ?? [];
      while (list.length < n) list.push(createEnemyView(cfg));
      this.free.set(cfg.id, list);
      out.push(list[0].root);
    }
    return out;
  }

  view(uid: number): BaseEnemyView | undefined {
    return this.live.get(uid);
  }

  root(uid: number): THREE.Group | undefined {
    return this.live.get(uid)?.root;
  }

  get count(): number {
    return this.live.size;
  }
}
