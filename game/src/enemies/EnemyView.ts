import * as THREE from 'three';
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
  private alert: THREE.Mesh;
  /** The sculpted body once loaded; it replaces the parts listed in `simple`. */
  protected sculpt: Sculpt | null = null;
  protected simple: THREE.Object3D[] = [];
  private disposed = false;
  private yaw = SCULPT_YAW;
  private lastFacing = 1;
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
    this.barBg = new THREE.Mesh(SHARED.bar, new THREE.MeshBasicMaterial({ color: '#050b1a', transparent: true, opacity: 0.8, depthTest: false }));
    this.barFg = new THREE.Mesh(SHARED.bar, new THREE.MeshBasicMaterial({ color: '#7ee8ff', depthTest: false }));
    this.barBg.scale.set(0.8, 1.6, 1);
    this.barBg.position.set(0, top, 0.5);
    this.barFg.position.set(0, top, 0.51);
    this.barBg.renderOrder = 10;
    this.barFg.renderOrder = 11;
    this.root.add(this.barBg, this.barFg);

    this.alert = new THREE.Mesh(SHARED.alert, new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, depthWrite: false }));
    this.alert.position.set(0, top + 0.25, 0.3);
    this.root.add(this.alert);
  }

  bind(e: Enemy): void {
    this.engaged = false;
    this.root.visible = true;
    this.root.position.set(e.x, e.y, 0);
    this.root.scale.setScalar(1);
  }

  update(e: Enemy, elapsed: number, reduceMotion: boolean, echo = 0): void {
    const c = this.cfg;
    const st = e.state;
    if (st !== 'idle' && st !== 'patrol') this.engaged = true;
    if (e.health.hp < e.health.max) this.engaged = true;
    this.root.position.set(e.x, e.y, 0);
    const t = elapsed + this.seed;
    const still = reduceMotion || e.dormant;
    const heat = st === 'attack' ? 1 : e.telegraph;

    // reach strip on the ground: in front for a lunge, both sides for a burst
    const r = c.attack.reach;
    if (c.attack.shape === 'burst') {
      this.reach.scale.x = 2 * r;
      this.reach.position.x = 0;
    } else {
      this.reach.scale.x = r;
      this.reach.position.x = e.facing * r / 2;
    }
    this.reachMat.opacity = st === 'prepareAttack' ? 0.25 + 0.6 * e.telegraph : st === 'attack' ? 0.9 : 0;

    this.alert.visible = st === 'detect';
    if (this.alert.visible) this.alert.rotation.y = t * 4;

    const f = e.health.fraction;
    const showBar = this.engaged && st !== 'defeated' && !e.dormant && (!e.phased || echo > 0.3);
    this.barBg.visible = showBar;
    this.barFg.visible = showBar;
    this.barFg.scale.set(Math.max(0.001, 0.78 * f), 1, 1);
    this.barFg.position.x = -0.39 * (1 - f);
    (this.barFg.material as THREE.MeshBasicMaterial).color.set(f > 0.34 ? '#7ee8ff' : '#d4a640');

    let opacity = e.dormant ? 0.16 : 1;
    if (st === 'stagger') opacity = Math.floor(t * 30) % 2 ? 0.55 : 1;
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
    this.yaw = still ? SCULPT_YAW : this.yaw + (SCULPT_YAW - this.yaw) * 0.18;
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
      this.mark.position.x = e.blinkTo - e.x;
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

/** The view for an enemy kind. */
export function createEnemyView(cfg: EnemyConfig): BaseEnemyView {
  switch (cfg.id) {
    case 'thornCrawler': return new ThornCrawlerView(cfg);
    case 'echoWisp': return new EchoWispView(cfg);
    default: return new ShadowlingView(cfg);
  }
}

/** Pooled views mirroring EnemyManager.active (created at most up to the cap, then reused). */
export class EnemyViews {
  private live = new Map<number, BaseEnemyView>();
  private free = new Map<string, BaseEnemyView[]>();

  constructor(private scene: THREE.Scene) {}

  sync(enemies: readonly Enemy[], elapsed: number, reduceMotion: boolean, echo = 0): void {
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
