import * as THREE from 'three';
import { glowLight } from '../effects/glowLight';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CharacterId } from '../config/characters';
import { WEAPONS } from '../combat/WeaponManager';
import { SculptedModel } from './SculptedModel';
import { buildWeapon, lightOf, swingPose, SWING_SHOWN, type Held } from './WeaponModel';

/** How a gripped weapon leans in the sculpted hand, radians about the hand's own side axis. */
const GRIP = 1.35;
const FORWARD = new THREE.Vector3();

export type CharacterStyle = 'classic' | 'sculpted';

/**
 * Procedural placeholder models for the four playable characters (spec §7).
 * All share one skeleton and animation set so movement reads identically;
 * silhouette, colour identity and accessories make each one recognisable:
 *  - Aaron: teal explorer jacket, red scarf, messy dark hair, cyan Time Core.
 *  - Aerin: green, organic — leaf circlet, long hair, moss cloak, leaf gem.
 *  - Kael:  purple long coat, silver hair, gold Chronari pauldron and wrist rings.
 *  - Nyra:  orange/gold engineer — goggles, bun, tool belt, backpack, power gauntlet.
 * Settings → Characters → "Sculpted" swaps in the rigged Meshy GLBs
 * (`SculptedModel`) behind the same public API; "Classic box" (default) is this
 * procedural model, which is also the fallback while/if a GLB fails to load.
 *
 * Local origin = capsule centre. Feet sit at y = -0.8.
 */
export interface CharacterAnimState {
  speed: number; // horizontal speed (m/s)
  grounded: boolean;
  vy: number;
}

interface Look {
  skin: number;
  hair: number;
  top: number;
  topDark: number;
  under: number;
  pants: number;
  boots: number;
  strap: number;
  trail: number;
  /** Wrist gem / Time Core colour. */
  gem: number;
}

export const LOOKS: Record<CharacterId, Look> = {
  aaron: { skin: 0xe2a882, hair: 0x15161c, top: 0x1f7f86, topDark: 0x155a61, under: 0x2b3440, pants: 0x2c3a4f, boots: 0x4a3324, strap: 0x6b4a2b, trail: 0xc8232c, gem: 0x22d3ee },
  aerin: { skin: 0xd9a27a, hair: 0x7a3e1c, top: 0x3f8f45, topDark: 0x2c6a32, under: 0xc9b27a, pants: 0x4c5a32, boots: 0x5a3e22, strap: 0x8a6a3a, trail: 0x2f6b34, gem: 0x7dff8a },
  kael: { skin: 0xe8c3a8, hair: 0xd8dde8, top: 0x5a2fb0, topDark: 0x3d1f7c, under: 0x1d1a2c, pants: 0x24203a, boots: 0x1c1a24, strap: 0xc9a227, trail: 0x4a2690, gem: 0xb07bff },
  nyra: { skin: 0x8a5a3c, hair: 0x1e1410, top: 0xe08a1e, topDark: 0xa8611a, under: 0x3a3430, pants: 0x3c3a36, boots: 0x2e2620, strap: 0x5a4632, trail: 0x1e1410, gem: 0xffa53a },
};

const mat = (color: number, opts: Partial<THREE.MeshPhysicalMaterialParameters> = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, metalness: 0, ...opts });

/** Softened box: rounded edges catch highlights like real cloth/leather seams. */
const rbox = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.28);

/** Visual-only size boost (feet stay planted; physics capsule unchanged). */
export const VISUAL_SCALE = 1.2;

export class CharacterModel {
  private static styleNow: CharacterStyle = 'sculpted';
  private static live = new Set<CharacterModel>();

  static get style(): CharacterStyle {
    return CharacterModel.styleNow;
  }

  /** Switch every live character (player, recruits) between the box and sculpted models. */
  static setStyle(style: CharacterStyle): void {
    if (style === CharacterModel.styleNow) return;
    CharacterModel.styleNow = style;
    for (const m of CharacterModel.live) m.applyStyle();
  }

  readonly root = new THREE.Group();
  readonly coreGlow: THREE.Mesh;
  readonly coreLight: THREE.PointLight;
  private body = new THREE.Group();
  private hips = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private forearmL = new THREE.Group();
  private forearmR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private shinL = new THREE.Group();
  private shinR = new THREE.Group();
  /** Scarf, cloak, coat tail or ponytail — swings with motion. */
  private trail = new THREE.Group();
  private trailRest = 1.25;
  private trailSwing = 1.1;
  private phase = 0;
  private facing = 1;
  private facingCurrent = 1;
  private coreMat: THREE.MeshPhysicalMaterial;
  private baseGlow = 2.2;
  private sculpt: SculptedModel | null = null;
  /** How far the figure turns toward the camera (radians). */
  private quarter = 0.55;
  private sculptLoading = false;
  private weapon: Held | null = null;
  private armed = false;
  /** Seconds since the last swing began. */
  private swingT = Infinity;
  private swingTime = SWING_SHOWN;
  /** The weapon's own turn in the sculpted hand at rest. */
  private grip = new THREE.Quaternion();
  private disposed = false;

  constructor(readonly id: CharacterId = 'aaron') {
    const L = LOOKS[id];
    // Physically based response per material type: cloth sheen, leather gloss, skin softness.
    const skin = mat(L.skin, { roughness: 0.55, sheen: 0.35, sheenRoughness: 0.6, sheenColor: 0xff9f80 });
    const top = mat(L.top, { roughness: 0.82, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(L.top).lerp(new THREE.Color(0xffffff), 0.4) });
    const topDark = mat(L.topDark, { roughness: 0.85, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(L.topDark).lerp(new THREE.Color(0xffffff), 0.35) });
    const under = mat(L.under, { roughness: 0.9, sheen: 0.4, sheenColor: 0x8090a0 });
    const pants = mat(L.pants, { roughness: 0.88, sheen: 0.45, sheenColor: 0x6a80a0 });
    const boots = mat(L.boots, { roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.5 });
    const hair = mat(L.hair, { roughness: 0.5, sheen: 0.8, sheenRoughness: 0.3, sheenColor: new THREE.Color(L.hair).lerp(new THREE.Color(0x8aa0c0), 0.5) });
    const trailMat = mat(L.trail, { roughness: 0.9, sheen: 0.9, sheenRoughness: 0.45, sheenColor: new THREE.Color(L.trail).lerp(new THREE.Color(0xffffff), 0.4) });
    const strap = mat(L.strap, id === 'kael' ? { metalness: 0.9, roughness: 0.3 } : { roughness: 0.5, clearcoat: 0.2 });
    this.coreMat = mat(L.gem, { emissive: L.gem, emissiveIntensity: 3.2, roughness: 0.15, metalness: 0.2, clearcoat: 1 });

    this.root.add(this.body);
    this.body.position.y = -0.8; // feet at origin of body
    this.body.scale.setScalar(VISUAL_SCALE);
    this.body.add(this.hips);
    this.hips.position.y = 0.78;

    // --- Legs (thigh pivot at hip, shin pivot at knee)
    const makeLeg = (leg: THREE.Group, shin: THREE.Group, side: number) => {
      leg.position.set(0, -0.02, side * 0.12);
      this.hips.add(leg);
      const thigh = new THREE.Mesh(rbox(0.17, 0.38, 0.17), pants);
      thigh.position.y = -0.19;
      leg.add(thigh);
      shin.position.y = -0.38;
      leg.add(shin);
      const shinMesh = new THREE.Mesh(rbox(0.15, 0.32, 0.15), pants);
      shinMesh.position.y = -0.16;
      shin.add(shinMesh);
      const boot = new THREE.Mesh(rbox(0.26, id === 'aerin' ? 0.2 : 0.12, 0.17), boots);
      boot.position.set(0.05, id === 'aerin' ? -0.31 : -0.35, 0);
      shin.add(boot);
    };
    makeLeg(this.legL, this.shinL, 1);
    makeLeg(this.legR, this.shinR, -1);

    // --- Torso
    this.hips.add(this.torso);
    const belt = new THREE.Mesh(rbox(0.36, 0.08, 0.3), strap);
    this.torso.add(belt);
    const chest = new THREE.Mesh(rbox(id === 'aerin' ? 0.38 : 0.42, 0.5, id === 'aerin' ? 0.27 : 0.3), top);
    chest.position.y = 0.3;
    this.torso.add(chest);
    const front = new THREE.Mesh(rbox(0.06, 0.4, 0.14), under);
    front.position.set(0.19, 0.3, 0);
    this.torso.add(front);
    const tailLen = id === 'kael' ? 0.62 : 0.26; // Kael's long coat
    const coatTail = new THREE.Mesh(rbox(0.4, tailLen, 0.31), topDark);
    coatTail.position.set(-0.02, -0.12 - (tailLen - 0.26) / 2, 0);
    this.torso.add(coatTail);

    // --- Head
    this.head.position.y = 0.72;
    this.torso.add(this.head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 6), skin);
    neck.position.y = -0.06;
    this.head.add(neck);
    const face = new THREE.Mesh(rbox(0.3, 0.32, 0.28), skin);
    face.position.y = 0.14;
    this.head.add(face);
    const eyeMat = mat(id === 'kael' ? 0x5a3a9a : 0x1a2a33, { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
    for (const z of [0.07, -0.07]) {
      const eye = new THREE.Mesh(rbox(0.02, 0.06, 0.045), eyeMat);
      eye.position.set(0.152, 0.16, z);
      this.head.add(eye);
    }
    const cap = new THREE.Mesh(rbox(0.34, 0.14, 0.32), hair);
    cap.position.set(-0.02, 0.3, 0);
    this.head.add(cap);

    // --- Arms (shoulder pivot, elbow pivot)
    const makeArm = (arm: THREE.Group, fore: THREE.Group, side: number) => {
      arm.position.set(0, 0.5, side * 0.26);
      this.torso.add(arm);
      const upper = new THREE.Mesh(rbox(0.14, 0.3, 0.14), top);
      upper.position.y = -0.14;
      arm.add(upper);
      fore.position.y = -0.3;
      arm.add(fore);
      const lower = new THREE.Mesh(rbox(0.13, 0.26, 0.13), id === 'aerin' ? skin : top);
      lower.position.y = -0.12;
      fore.add(lower);
      const hand = new THREE.Mesh(rbox(0.1, 0.1, 0.1), id === 'nyra' ? mat(0x4a3a2a, { roughness: 0.5 }) : skin);
      hand.position.y = -0.29;
      fore.add(hand);
    };
    makeArm(this.armL, this.forearmL, 1);
    makeArm(this.armR, this.forearmR, -1);

    this.torso.add(this.trail);
    this.buildIdentity(id, { hair, trailMat, strap, skin, top, topDark });

    // --- Wrist gem / Time Core facing the camera (spec §9: Aaron's is cyan)
    const bandMat = id === 'kael' ? strap : mat(id === 'nyra' ? 0x6a5a40 : 0x3a4450, { metalness: 0.95, roughness: 0.3 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(id === 'nyra' ? 0.11 : 0.095, 0.095, id === 'nyra' ? 0.14 : 0.08, 10), bandMat);
    band.position.y = -0.2;
    this.forearmL.add(band);
    const gemGeo = id === 'aerin' ? new THREE.OctahedronGeometry(0.07) : new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16);
    this.coreGlow = new THREE.Mesh(gemGeo, this.coreMat);
    if (id !== 'aerin') this.coreGlow.rotation.x = Math.PI / 2;
    this.coreGlow.position.set(0, -0.2, 0.09);
    this.forearmL.add(this.coreGlow);
    if (id === 'kael') {
      // Chronari rings orbiting the wrist
      for (const r of [0.13, 0.16]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 24), this.coreMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.2 + (r - 0.13) * 2;
        this.forearmL.add(ring);
      }
    }
    this.coreLight = glowLight(L.gem, 0.5, 1.6, 2);
    this.coreLight.position.set(0, -0.2, 0.25);
    this.forearmL.add(this.coreLight);
    if (id !== 'aaron') this.baseGlow = 1.6;

    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
  }

  /** Hair, trailing cloth and accessories that give each character a distinct silhouette. */
  private buildIdentity(
    id: CharacterId,
    m: { hair: THREE.Material; trailMat: THREE.Material; strap: THREE.Material; skin: THREE.Material; top: THREE.Material; topDark: THREE.Material },
  ): void {
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, rz);
      parent.add(mesh);
      return mesh;
    };
    switch (id) {
      case 'aaron': {
        add(this.head, rbox(0.12, 0.28, 0.32), m.hair, -0.14, 0.16, 0);
        const tuft = new THREE.ConeGeometry(0.07, 0.2, 4);
        const tufts: [number, number, number, number, number][] = [
          [0.12, 0.36, 0.08, -0.9, 0.2], [0.13, 0.34, -0.06, -1.1, -0.3], [0.02, 0.42, 0.1, -0.5, 0.5],
          [-0.06, 0.42, -0.1, 0.3, -0.5], [-0.15, 0.36, 0.05, 0.9, 0.3], [0.04, 0.44, -0.02, -0.2, 0],
          [-0.12, 0.3, -0.14, 1.2, -0.8], [0.15, 0.26, 0.14, -1.4, 0.6],
        ];
        for (const [x, y, z, rz, rx] of tufts) add(this.head, tuft, m.hair, x, y, z, rx, 0, rz);
        // bag strap across the chest + red scarf
        add(this.torso, rbox(0.44, 0.05, 0.32), m.strap, 0, 0.32, 0, 0.7);
        add(this.torso, new THREE.TorusGeometry(0.17, 0.07, 6, 10), m.trailMat, 0, 0.58, 0, Math.PI / 2);
        this.trail.position.set(-0.15, 0.58, 0.06);
        add(this.trail, rbox(0.34, 0.1, 0.03), m.trailMat, -0.17, 0, 0);
        add(this.trail, rbox(0.22, 0.08, 0.03), m.trailMat, -0.4, -0.03, 0.02, 0, 0, -0.25);
        break;
      }
      case 'aerin': {
        // long hair down the back, leaf circlet, moss cloak
        add(this.head, rbox(0.14, 0.5, 0.3), m.hair, -0.15, 0.06, 0);
        add(this.head, rbox(0.08, 0.22, 0.08), m.hair, 0.12, 0.12, 0.15);
        add(this.head, rbox(0.08, 0.22, 0.08), m.hair, 0.12, 0.12, -0.15);
        const leafMat = mat(0x5fd06a, { emissive: 0x1a5a20, emissiveIntensity: 0.6, roughness: 0.6, sheen: 0.5, sheenColor: 0xb0ffb0 });
        const leaf = new THREE.ConeGeometry(0.05, 0.16, 4);
        for (let i = 0; i < 7; i++) {
          const a = (i / 6) * Math.PI - Math.PI / 2;
          add(this.head, leaf, leafMat, Math.cos(a) * 0.16, 0.36 + Math.cos(a) * 0.02, Math.sin(a) * 0.17, 0, 0, -0.3 - Math.cos(a) * 0.5);
        }
        add(this.torso, new THREE.TorusGeometry(0.16, 0.05, 6, 10), m.trailMat, 0, 0.58, 0, Math.PI / 2);
        add(this.torso, rbox(0.06, 0.34, 0.06), m.strap, 0.18, 0.3, 0.1, 0, 0, 0.3); // vine sash
        this.trail.position.set(-0.17, 0.58, 0);
        this.trailRest = 1.45;
        this.trailSwing = 0.7;
        add(this.trail, rbox(0.62, 0.06, 0.4), m.trailMat, -0.31, 0, 0);
        add(this.trail, new THREE.ConeGeometry(0.06, 0.18, 4), leafMat, -0.64, 0, 0.12, 0, 0, Math.PI / 2);
        add(this.trail, new THREE.ConeGeometry(0.06, 0.18, 4), leafMat, -0.64, 0, -0.12, 0, 0, Math.PI / 2);
        break;
      }
      case 'kael': {
        // swept silver hair, high collar, gold Chronari pauldron
        add(this.head, rbox(0.16, 0.24, 0.32), m.hair, -0.13, 0.2, 0);
        const sweep = new THREE.ConeGeometry(0.08, 0.32, 4);
        for (const z of [0.09, -0.02, -0.11]) add(this.head, sweep, m.hair, -0.12, 0.36, z, 0, 0, 1.25);
        add(this.torso, rbox(0.3, 0.16, 0.34), m.topDark, -0.02, 0.6, 0);
        add(this.armL, rbox(0.22, 0.08, 0.2), m.strap, 0, 0.02, 0.02, 0, 0, -0.2);
        add(this.torso, rbox(0.05, 0.44, 0.05), m.strap, 0.2, 0.28, 0.08); // gold placket
        this.trail.position.set(-0.2, -0.2, 0);
        this.trailRest = 1.45;
        this.trailSwing = 0.5;
        add(this.trail, rbox(0.5, 0.05, 0.36), m.topDark, -0.25, 0, 0);
        break;
      }
      case 'nyra': {
        // hair bun + ponytail, goggles, tool belt, backpack
        add(this.head, rbox(0.12, 0.24, 0.3), m.hair, -0.14, 0.18, 0);
        add(this.head, new THREE.SphereGeometry(0.1, 10, 8), m.hair, -0.12, 0.38, 0);
        const rim = mat(0xc9a227, { metalness: 0.9, roughness: 0.3 });
        const lens = mat(0xffb04a, { emissive: 0xff8a1a, emissiveIntensity: 0.8, roughness: 0.1, clearcoat: 1 });
        add(this.head, rbox(0.06, 0.06, 0.34), m.strap, 0.04, 0.3, 0);
        for (const z of [0.075, -0.075]) {
          add(this.head, new THREE.TorusGeometry(0.055, 0.016, 6, 14), rim, 0.15, 0.3, z, 0, Math.PI / 2, 0);
          add(this.head, new THREE.CircleGeometry(0.05, 12), lens, 0.152, 0.3, z, 0, Math.PI / 2, 0);
        }
        const pouch = rbox(0.1, 0.1, 0.08);
        for (const [x, z] of [[0.1, 0.16], [-0.08, 0.17], [0.12, -0.16]]) add(this.torso, pouch, m.strap, x, -0.02, z);
        add(this.torso, rbox(0.2, 0.36, 0.28), mat(0x6a5236, { roughness: 0.6 }), -0.28, 0.3, 0);
        add(this.torso, new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), rim, -0.3, 0.32, 0.16);
        this.trail.position.set(-0.18, 0.88, 0);
        this.trailRest = 1.9;
        this.trailSwing = 0.9;
        add(this.trail, rbox(0.3, 0.07, 0.07), m.trailMat, -0.15, 0, 0);
        break;
      }
    }
    CharacterModel.live.add(this);
    if (CharacterModel.styleNow === 'sculpted') this.applyStyle();
  }

  /** Show the sculpted GLB when that style is on (loading it on first use), else the box model. */
  private applyStyle(): void {
    if (this.disposed) return;
    const want = CharacterModel.styleNow === 'sculpted';
    if (want && !this.sculpt) {
      // Headless (tests, no DOM): there is nothing to draw, so never fetch the GLBs.
      if (this.sculptLoading || typeof document === 'undefined') return;
      this.sculptLoading = true;
      SculptedModel.create(this.id)
        .then((sm) => {
          this.sculptLoading = false;
          if (this.disposed) return sm.dispose();
          this.sculpt = sm;
          sm.root.position.y = -0.8; // feet at the capsule bottom, like the box body
          sm.root.scale.multiplyScalar(VISUAL_SCALE);
          sm.root.rotation.y = Math.PI / 2; // GLB faces +Z; the box model's front is +X
          this.applyStyle();
        })
        .catch((e) => {
          this.sculptLoading = false;
          console.warn(`[TIMEFOLD] sculpted ${this.id} failed to load; keeping the box model`, e);
        });
      return;
    }
    const on = want && this.sculpt !== null;
    this.body.visible = !on;
    if (on && this.sculpt) {
      this.root.add(this.sculpt.root);
      this.attachCore(this.sculpt.wrist);
      this.attachWeapon();
    } else {
      this.sculpt?.root.removeFromParent();
      this.attachCore(null);
      this.attachWeapon();
    }
  }

  /** Move the wrist gem / Time Core onto the sculpted hand bone, or back to the box forearm. */
  private attachCore(bone: THREE.Object3D | null): void {
    const parent = bone ?? this.forearmL;
    if (this.coreGlow.parent === parent) return;
    parent.add(this.coreGlow, this.coreLight);
    if (bone) {
      bone.updateWorldMatrix(true, false);
      const k = 1 / new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x; // bone space is centimetres
      this.coreGlow.position.set(0, 0, 0);
      this.coreGlow.scale.setScalar(k * 0.8);
      this.coreLight.position.set(0, 0, 0.12 * k);
    } else {
      this.coreGlow.position.set(0, -0.2, 0.09);
      this.coreGlow.scale.setScalar(1);
      this.coreLight.position.set(0, -0.2, 0.25);
    }
  }

  /** Speed across the road (towards the camera is more than 0). */
  across = 0;
  private aside = 0;

  setFacing(dir: number): void {
    if (dir !== 0) this.facing = Math.sign(dir);
  }

  /**
   * Show or hide the Time Core on the wrist (Aaron before the altar in Level 1
   * wears only the empty band). Other characters' wrist gems are their own.
   */
  setCoreVisible(v: boolean): void {
    this.coreGlow.visible = v;
    this.coreLight.visible = v;
  }

  /** Hold the weapon (levels with fights) or put it away. */
  setArmed(on: boolean): void {
    if (on && this.weapon && this.weapon.light !== lightOf(this.id)) { // a new light was earned since it was made
      for (const w of [this.weapon.right, this.weapon.left]) w?.removeFromParent();
      this.weapon = null;
      this.armed = false;
    }
    if (on && !this.weapon) this.weapon = buildWeapon(this.id);
    if (on !== this.armed) {
      this.armed = on;
      if (on) this.attachWeapon();
      else this.sculpt?.closeHands([], 0);
    }
    for (const w of [this.weapon?.right, this.weapon?.left]) if (w) w.visible = on;
  }

  /** Play the weapon's swing. `slow` stretches it (power skills). */
  swing(slow = 1): void {
    this.swingT = 0;
    this.swingTime = SWING_SHOWN * slow;
  }

  /** Use the hero's power: their signature move and its effects (`effects` off: the move alone). The box model has no such move. */
  cast(effects = true): void {
    if (this.sculpt && !this.body.visible) this.sculpt.cast(effects ? LOOKS[this.id].gem : undefined);
  }

  /** The signature move is being shown. */
  get casting(): boolean { return !!this.sculpt?.casting; }

  /** Hang the weapon on the hands of whichever body is shown. */
  private attachWeapon(): void {
    if (!this.weapon || !this.armed) return;
    const sculpt = this.sculpt && !this.body.visible ? this.sculpt : null;
    this.root.updateWorldMatrix(true, true);
    const held = sculpt?.closeHands(this.weapon.left ? ['Right', 'Left'] : ['Right'], this.weapon.handle) ?? {};
    for (const [side, w] of [['Right', this.weapon.right], ['Left', this.weapon.left]] as const) {
      if (!w) continue;
      const bone = sculpt?.bone(`${side}Hand`) ?? null;
      const hand = bone ?? (side === 'Right' ? this.forearmR : this.forearmL);
      hand.add(w);
      if (bone) {
        const k = 1 / new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x; // bone space is centimetres
        w.scale.setScalar(k);
        // a gauntlet covers the fist; anything else runs through the middle of it
        if (this.fist || !held[side]) w.position.set(0, 0.06 * k, 0.01 * k);
        else w.position.copy(held[side]);
        w.rotation.set(this.fist ? 0 : GRIP, 0, 0);
        this.grip.copy(w.quaternion);
      } else {
        w.scale.setScalar(1);
        w.position.set(0, -0.29, 0.02);
        w.rotation.set(0, Math.PI / 2, this.fist ? Math.PI : -1.9);
      }
    }
  }

  /** Gauntlets sit on the fist; everything else is gripped. */
  private get fist(): boolean {
    return this.id === 'nyra';
  }

  /** Just hit (`left`: seconds of mercy still to run). */
  setHurt(left: number, time: number): void {
    this.sculpt?.setHurt(left, time);
  }

  /** Pulse the wrist gem / Time Core (e.g. during a shift or ability). 0 = rest, 1 = flare. */
  setCorePulse(p: number): void {
    this.coreMat.emissiveIntensity = this.baseGlow + p * 6;
    this.coreLight.intensity = 0.3 + p * 2.5;
  }

  animate(dt: number, s: CharacterAnimState): void {
    // Facing: turn smoothly; keep a 3/4 angle toward the camera so the face reads.
    this.facingCurrent += (this.facing - this.facingCurrent) * Math.min(1, dt * 14);
    // Running, the sculpted hero turns further into the direction of travel, so the stride does not look sideways.
    const goal = this.sculpt && this.body.visible === false ? 0.55 - 0.27 * Math.min(1, s.speed / 5) : 0.55;
    this.quarter += (goal - this.quarter) * Math.min(1, dt * 8);
    this.root.rotation.y = lerpAngle(-this.quarter, -Math.PI + this.quarter, (1 - this.facingCurrent) / 2);
    // stepping to the path behind or in front he turns that way
    const aside = -Math.sign(this.facing) * Math.sign(this.across) * Math.min(1.15, Math.abs(this.across) * 0.16);
    this.aside += (aside - this.aside) * Math.min(1, dt * 14);
    this.root.rotation.y += this.aside;
    if (this.sculpt && this.body.visible === false) {
      const y0 = this.root.rotation.y;
      this.sculpt.update(dt, s.speed, s.grounded, s.vy);
      this.sculpt.poseJump(FORWARD.set(Math.cos(y0), 0, -Math.sin(y0)));
      if (this.swingT < this.swingTime) {
        this.swingT += dt;
        const y = this.root.rotation.y;
        const p = swingPose(WEAPONS[this.id].attackAnimation, this.swingT / this.swingTime);
        this.sculpt.poseSwing(p, FORWARD.set(Math.cos(y), 0, -Math.sin(y)));
        if (this.weapon && !this.fist) {
          const past = p.bend * 0.65 + p.lead;
          this.sculpt.aimWeapon(this.weapon.right, this.grip, p.right + past, p.weight, FORWARD);
          if (this.weapon.left) this.sculpt.aimWeapon(this.weapon.left, this.grip, p.left + past, p.weight, FORWARD);
        }
      }
      return;
    }

    const run = Math.min(1, s.speed / 6);
    this.phase += dt * (4 + s.speed * 1.6);
    const sw = Math.sin(this.phase);
    const t = performance.now() / 1000;

    if (!s.grounded) {
      const rising = s.vy > 0;
      this.legL.rotation.z = rising ? 0.9 : 0.4;
      this.shinL.rotation.z = rising ? -1.3 : -0.5;
      this.legR.rotation.z = rising ? -0.3 : -0.5;
      this.shinR.rotation.z = rising ? -0.6 : -0.2;
      this.armL.rotation.z = rising ? 2.3 : 1.5;
      this.armR.rotation.z = rising ? -0.7 : -1.3;
      this.forearmL.rotation.z = 0.4;
      this.forearmR.rotation.z = 0.3;
      this.torso.rotation.z = -0.12;
      this.hips.position.y = 0.78;
    } else {
      this.legL.rotation.z = sw * 0.85 * run;
      this.legR.rotation.z = -sw * 0.85 * run;
      this.shinL.rotation.z = -Math.max(0, -Math.cos(this.phase)) * 1.3 * run - 0.05;
      this.shinR.rotation.z = -Math.max(0, Math.cos(this.phase)) * 1.3 * run - 0.05;
      this.armL.rotation.z = -sw * 0.9 * run + (1 - run) * Math.sin(t * 1.6) * 0.03;
      this.armR.rotation.z = sw * 0.9 * run - (1 - run) * Math.sin(t * 1.6) * 0.03;
      this.forearmL.rotation.z = 0.25 + run * 0.9;
      this.forearmR.rotation.z = 0.25 + run * 0.9;
      this.torso.rotation.z = -0.18 * run;
      const bob = Math.abs(Math.cos(this.phase)) * 0.06 * run;
      this.hips.position.y = 0.76 + bob + (1 - run) * Math.sin(t * 2) * 0.008;
    }
    if (this.swingT < this.swingTime) {
      this.swingT += dt;
      const p = swingPose(WEAPONS[this.id].attackAnimation, this.swingT / this.swingTime);
      const mix = (o: THREE.Object3D, to: number) => { o.rotation.z += (to - o.rotation.z) * p.weight; };
      mix(this.armR, p.right);
      mix(this.forearmR, p.bend);
      if (p.left > 0) { mix(this.armL, p.left); mix(this.forearmL, p.bend); }
    }
    this.head.rotation.z = 0.1 * run;
    // scarf / cloak / coat tail / ponytail trails behind proportional to speed, with a flutter
    this.trail.rotation.z = this.trailRest - run * this.trailSwing + Math.sin(t * 9) * 0.12 * run + (s.grounded ? 0 : Math.sign(s.vy) * 0.35);
    this.trail.rotation.y = Math.sin(t * 5) * 0.2 * run;
  }

  dispose(): void {
    this.disposed = true;
    CharacterModel.live.delete(this);
    this.sculpt?.dispose();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
