import * as THREE from 'three';
import { WEAPONS, type WeaponConfig } from '../combat/WeaponManager';
import type { CharacterId } from '../config/characters';

/**
 * The weapon a character holds, built in code from a few low-poly parts (no model files), and
 * the pose of the arm that swings it. Everything is in metres with the grip at the origin and
 * the business end pointing up (+Y); CharacterModel hangs it on the hand.
 */
export interface Held { right: THREE.Object3D; left: THREE.Object3D | null; /** Radius of the handle, metres. */ handle: number; light: string }

const metal = (color: string) => new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.32 });
const glow = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, ...(opacity < 1 ? { blending: THREE.AdditiveBlending, depthWrite: false } : {}) });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};

/** A flat, pointed blade of `len` with a bevel. */
function bladeShape(len: number, wide: number, curve = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-wide / 2, 0);
  s.quadraticCurveTo(-wide / 2 + curve, len * 0.55, curve * 1.6, len);
  s.quadraticCurveTo(wide / 2 + curve * 1.2, len * 0.6, wide / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -0.006);
  return g;
}

function chronoBlade(c: string): THREE.Object3D {
  const g = new THREE.Group();
  g.add(
    mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 8), metal('#2a3550'), 0, -0.02),
    mesh(new THREE.TorusGeometry(0.075, 0.014, 6, 18), metal('#d9b25a'), 0, 0.12), // a clock ring for a guard
    mesh(new THREE.SphereGeometry(0.03, 8, 6), glow(c), 0, 0.12),
    mesh(bladeShape(0.78, 0.085), metal('#c9dcec'), 0, 0.17),
    mesh(bladeShape(0.7, 0.024), glow(c), 0, 0.19, 0.016),
    mesh(bladeShape(0.82, 0.15), glow(c, 0.22), 0, 0.16),
  );
  return g;
}

function vineStaff(c: string): THREE.Object3D {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.85 });
  const leaf = new THREE.MeshStandardMaterial({ color: '#4fae4a', roughness: 0.6, side: THREE.DoubleSide, forceSinglePass: true });
  const line = new THREE.CatmullRomCurve3([[0, -0.62, 0], [0.02, -0.2, 0.01], [-0.015, 0.25, 0], [0.02, 0.6, 0], [0.1, 0.76, 0], [0.09, 0.9, 0], [0, 0.9, 0], [-0.02, 0.81, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  g.add(mesh(new THREE.TubeGeometry(line, 28, 0.024, 6), wood));
  const vine = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(Math.cos(i * 1.3) * 0.035, -0.5 + i * 0.1, Math.sin(i * 1.3) * 0.035)));
  g.add(mesh(new THREE.TubeGeometry(vine, 40, 0.009, 4), glow(c)));
  g.add(mesh(new THREE.IcosahedronGeometry(0.05, 0), glow(c), 0.035, 0.83));
  g.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), glow(c, 0.25), 0.035, 0.83));
  const leafGeo = bladeShape(0.13, 0.06, 0.015);
  for (const [x, y, r] of [[0.02, 0.62, -0.9], [-0.01, 0.5, 0.9], [0.01, 0.36, -1.1]] as const) {
    const l = mesh(leafGeo, leaf, x, y);
    l.rotation.z = r;
    g.add(l);
  }
  return g;
}

function twinBlade(c: string): THREE.Object3D {
  const g = new THREE.Group();
  g.add(
    mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.15, 8), metal('#2b2140')),
    mesh(new THREE.BoxGeometry(0.11, 0.02, 0.035), metal('#a78bd6'), 0, 0.085),
    mesh(bladeShape(0.46, 0.07, 0.05), metal('#b9a9dd'), 0, 0.1),
    mesh(bladeShape(0.42, 0.02, 0.05), glow(c), 0, 0.11, 0.016),
    mesh(bladeShape(0.49, 0.13, 0.05), glow(c, 0.22), 0, 0.09),
  );
  return g;
}

function gauntlet(c: string): THREE.Object3D {
  const g = new THREE.Group();
  const body = metal('#5b4632');
  g.add(
    mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.2, 8), body, 0, -0.08),
    mesh(new THREE.BoxGeometry(0.13, 0.13, 0.12), body, 0, 0.06),
    mesh(new THREE.TorusGeometry(0.078, 0.013, 6, 16).rotateX(Math.PI / 2), metal('#e0a64a'), 0, -0.02),
    mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), glow(c), 0, 0.135),
    mesh(new THREE.SphereGeometry(0.11, 10, 8), glow(c, 0.22), 0, 0.08),
  );
  return g;
}

/** The light earned with Time Shards (progression/levelRewards.ts); null: each weapon's own. */
let earned: string | null = null;
export const setBladeLight = (color: string | null): void => { earned = color; };
export const lightOf = (id: CharacterId): string => earned ?? WEAPONS[id].color;

export function buildWeapon(id: CharacterId): Held {
  const w: WeaponConfig = WEAPONS[id];
  const light = lightOf(id);
  const make = { blade: chronoBlade, staff: vineStaff, twinBlades: twinBlade, gauntlets: gauntlet }[w.model];
  const pair = w.model === 'twinBlades' || w.model === 'gauntlets';
  const held = { right: make(light), left: pair ? make(light) : null, handle: w.model === 'twinBlades' ? 0.02 : 0.025, light };
  held.right.name = `weapon:${w.id}`;
  if (held.left) held.left.name = `weapon:${w.id}:left`;
  return held;
}

/**
 * How the arms and body turn, in radians: `right`/`left` lift an arm forward and up (0 hangs down,
 * π/2 points ahead, π is overhead), `bend` folds the elbow, `twist` turns the chest, `lead` is how
 * far the weapon points past the forearm.
 */
export interface SwingPose { right: number; left: number; bend: number; twist: number; lead: number; weight: number }

/** Keyframes [progress, right, left, bend, twist, lead] of each swing. */
type Key = [number, number, number, number, number, number];
const SWINGS: Record<WeaponConfig['attackAnimation'], Key[]> = {
  slash: [[0, 0.6, 0, 0.7, 0.2, 1.4], [0.18, 2.6, 0.4, 0.9, 0.4, 0.6], [0.42, 1.25, -0.3, 0.1, -0.4, -0.05], [0.65, 0.9, -0.2, 0.1, -0.35, -0.1], [1, 0.4, 0, 0.5, 0, 0.9]],
  sweep: [[0, 0.8, 0.6, 0.6, 0.3, 1], [0.2, 1.9, 1.2, 0.9, 0.5, 0.9], [0.45, 1.4, 1.2, 0.1, -0.45, -0.1], [0.65, 1.1, 1, 0.1, -0.4, -0.15], [1, 0.5, 0.2, 0.5, 0, 0.9]],
  twinSlash: [[0, 0.8, 0.8, 0.8, 0, 1], [0.18, 2.4, 0.8, 0.7, 0.4, 0.7], [0.4, 1.2, 2.3, 0.2, -0.4, 0.1], [0.64, 1.1, 1.2, 0.1, 0.3, -0.05], [1, 0.4, 0.4, 0.5, 0, 0.9]],
  punch: [[0, 0.7, 0.9, 1.7, 0.4, 0], [0.16, 0.9, 1.1, 2.1, 0.6, 0], [0.36, 1.55, 1, 0, -0.5, 0], [0.6, 1.5, 1, 0.2, -0.4, 0], [1, 0.7, 0.8, 1.2, 0, 0]],
};
/** Seconds one swing is shown for: a little longer than the strike itself, so it reads. */
export const SWING_SHOWN = 0.4;

const smooth = (t: number) => t * t * (3 - 2 * t);
export function swingPose(kind: WeaponConfig['attackAnimation'], t: number): SwingPose {
  const keys = SWINGS[kind];
  const k = Math.min(1, Math.max(0, t));
  const i = Math.max(0, keys.findIndex((_, n) => n < keys.length - 1 && k <= keys[n + 1][0]));
  const [a, b] = [keys[i], keys[i + 1]];
  const f = smooth((k - a[0]) / (b[0] - a[0]));
  const at = (n: number) => a[n] + (b[n] - a[n]) * f;
  // eases in from whatever the body was doing and back out to it
  const weight = Math.min(1, k / 0.12, (1 - k) / 0.3);
  return { right: at(1), left: at(2), bend: at(3), twist: at(4), lead: at(5), weight: smooth(Math.max(0, weight)) };
}
