import * as THREE from 'three';
import type { LevelDef } from '../levels/LevelData';
import type { GraphicsPreset } from '../config/graphics';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { card, foliageMaterial, instanced, type LeafMaterial } from './foliage';
import { landAt, RAVINE } from './footing';
import { litterAt, pathAt, riseAt } from './forestFloor';
import { rng } from './props';
import type { ScanModel, Scenery } from './scenery';
import CROWNS from './crowns.json';

/**
 * The wood itself, built the way a real one is layered: scanned trees with their roots in the
 * ground, brush and ferns under them, grass where the path and the dead leaves leave room,
 * fallen branches and bark, and whole photographed trees closing the view.
 */
export interface RealForest {
  meshes: THREE.Mesh[];
  leaves: LeafMaterial[];
  turf: LeafMaterial[];
  /** Boughs over the road that are never seen, only the sunlight falling between their leaves. */
  shade: THREE.InstancedMesh | null;
}

type Kind = 'oak' | 'old' | 'bent';
/** Size range against the scan, and which leaf pictures belong to it. */
const KINDS: Record<Kind, { size: [number, number]; only: [number, number]; leaf: number }> = {
  oak: { size: [2.1, 3], only: [2, 2], leaf: 2.6 },
  old: { size: [1.9, 2.7], only: [0, 2], leaf: 2.5 },
  bent: { size: [2.2, 2.9], only: [0, 2], leaf: 2.9 },
};

/** A tuft: four slips of the photographed row, turned every way, so no straight row ever shows. */
export function tuft(): THREE.BufferGeometry {
  return mergeGeometries([0, 1, 2, 3].map((i) => {
    const g = card(0.36, 0.3), uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, (i + 0.08 + uv.getX(n) * 0.84) / 4, 0.09 + uv.getY(n) * 0.91); // without the dark roots
    const a = i * 2.4 + 0.3;
    return g.rotateY([0.35, -0.7, 0.95, -0.2][i]).translate(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.17);
  }))!;
}

export function buildRealForest(level: LevelDef, kit: Scenery, preset: GraphicsPreset, time: { value: number }, minX: number, maxX: number): RealForest {
  const out: RealForest = { meshes: [], leaves: [], turf: [], shade: null };
  const r = rng(2024), k = Math.max(0.55, preset.foliageDensity), full = preset.foliageDensity >= 0.8;
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), tint = new THREE.Color();
  const mat4 = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  const vary = (lo: number, hi: number, hue = 0.13, sat = 0.1) => () => tint.setHSL(hue + (r() - 0.5) * 0.05, sat, lo + r() * (hi - lo));
  const add = (m: THREE.InstancedMesh, casts = false) => { m.receiveShadow = true; m.castShadow = casts && preset.shadows; out.meshes.push(m); return m; };
  const sheet = (name: string, o: { tiles: [number, number]; only?: [number, number]; sway: number; light: 'round' | 'turf' | 'flat'; rootShade?: number; soft?: number }) =>
    foliageMaterial({ map: kit.cards.get(name)!, normals: kit.cardNormals.get(name), color: new THREE.Color(1, 1, 1), time, ...o });

  // ---- trees
  const kinds = Object.keys(KINDS) as Kind[];
  const stands = Object.fromEntries(kinds.map((n) => [n, { wood: [] as THREE.Matrix4[], leaf: [] as THREE.Matrix4[] }])) as Record<Kind, { wood: THREE.Matrix4[]; leaf: THREE.Matrix4[] }>;
  const plant = (x: number, z: number, big: number) => {
    const kind = kinds[Math.floor(r() * 3)], K = KINDS[kind];
    const s = (K.size[0] + r() * (K.size[1] - K.size[0])) * big;
    const land = landAt(level, x, 0.75 * s);
    if (land === null) return;
    const y = land === RAVINE ? RAVINE : land + riseAt(x, z);
    // in a chasm the tree has to be far taller to be seen at all
    const S = land === RAVINE ? s * 1.5 : s;
    q.setFromEuler(e.set((r() - 0.5) * 0.08, r() * Math.PI * 2, (r() - 0.5) * 0.1));
    const wood = mat4(x, y - 0.06 * S, z, S, S * (0.92 + r() * 0.24), S);
    stands[kind].wood.push(wood);
    for (const [cx, cy, cz, cr] of CROWNS[kind] as [number, number, number, number][]) {
      for (let i = 0; i < (full ? 2 : 1); i++) {
        v.set(cx, cy, cz).applyMatrix4(wood);
        const size = (0.55 + cr) * K.leaf * (S / 2.4) * (0.85 + r() * 0.4) * (full ? 1 : 1.25);
        q.setFromEuler(e.set((r() - 0.5) * 0.7, (r() - 0.5) * 1.5, (r() - 0.5) * 1.1));
        stands[kind].leaf.push(mat4(v.x + (r() - 0.5) * size * 0.4, v.y + (r() - 0.35) * size * 0.35, v.z + (r() - 0.5) * size * 0.4, r() < 0.5 ? -size : size, size, size));
      }
    }
  };
  for (let x = minX; x < maxX; x += (4.4 + r() * 4.6) / k) plant(x, -5.4 - r() * 3.2, 1);
  for (let x = minX - 6; x < maxX + 6; x += (4.2 + r() * 4) / k) plant(x, -10 - r() * 5, 1.12);
  for (const n of kinds) {
    const { wood, leaf } = stands[n];
    if (!wood.length) continue;
    for (const part of ['Trunk', 'Limbs'] as const) {
      const m = kit.model(`${n}${part}` as ScanModel);
      if (m) add(instanced(m.geo, m.mat, wood, vary(0.62, 0.86)), part === 'Trunk');
    }
    const mat = sheet('leaves', { tiles: [2, 2], only: KINDS[n].only, sway: 0.07, light: 'round', soft: 0.8 });
    out.leaves.push(mat);
    add(instanced(card(1, 1, true), mat, leaf, vary(0.5, 0.72, 0.25, 0.1)));
  }

  // ---- whole photographed trees further in
  if (kit.cards.has('trees')) {
    const far: THREE.Matrix4[] = [];
    for (const [z0, z1, gap] of [[-15, -21, 3.4], [-23, -31, 3.6], [-33, -43, 3.8]] as const) {
      for (let x = minX - 26; x < maxX + 26; x += gap * (0.55 + r() * 0.9) / k) {
        const z = z0 + (z1 - z0) * r(), s = 9 + r() * 7, land = landAt(level, x, 1.5);
        if (land === null) continue;
        q.setFromEuler(e.set(0, (r() - 0.5) * 0.5, 0));
        far.push(mat4(x, (land === RAVINE ? RAVINE : land + riseAt(x, z)) - 0.25, z, r() < 0.5 ? -s : s, s * (0.95 + r() * 0.3), s));
      }
    }
    const mat = sheet('trees', { tiles: [4, 1], sway: 0.02, light: 'flat', soft: 1.4 });
    out.leaves.push(mat);
    add(instanced(card(1, 2), mat, far, vary(0.55, 0.92, 0.2, 0.12)));
  }

  // ---- everything on the ground
  const grounds = level.blocks.filter((b) => b.style === 'ground' && !b.presence && b.w > 1.4);
  const each = (perM: number, spot: (x: number, top: number, b: (typeof grounds)[number]) => void) => {
    for (const b of grounds) {
      const n = Math.floor(b.w * perM);
      for (let i = 0; i < n; i++) spot(b.x - b.w / 2 + 0.15 + r() * (b.w - 0.3), b.y + b.h / 2, b);
    }
  };
  /** Nothing tall may hide the three paths from the camera. */
  const clear = (z: number) => z > -3.3 && z < 3;

  const lawn: THREE.Matrix4[] = [];
  each(15 * preset.grassPerM2, (x, top) => {
    const z = 4.3 - Math.pow(r(), 0.8) * 15;
    const room = (1 - pathAt(x, z)) * (1 - litterAt(x, z) * 0.82);
    if (r() > room * (clear(z) ? 0.55 : 1.1)) return;
    const tall = clear(z) ? 0.35 + room * 0.3 : 0.85 + r() * 0.75;
    const s = 0.7 + r() * 0.5;
    // where people walk the grass lies over, and from above one sees along its blades
    q.setFromEuler(e.set(clear(z) ? -0.35 - r() * 0.5 : (r() - 0.5) * 0.25, (r() - 0.5) * 1.5, 0));
    lawn.push(mat4(x, top + riseAt(x, z) - 0.035, z, r() < 0.5 ? -s : s, s * tall, s));
  });
  const grassMat = sheet('grass-cards', { tiles: [1, 4], sway: 0.035, light: 'turf', rootShade: 0.12 });
  out.turf.push(grassMat);
  add(instanced(tuft(), grassMat, lawn, vary(0.66, 1, 0.19, 0.14)));

  if (kit.cards.has('brush')) {
    const brush: THREE.Matrix4[] = [];
    const clump = (x: number, y: number, z: number, s: number) => {
      for (let i = 0; i < 2; i++) {
        q.setFromEuler(e.set((r() - 0.5) * 0.2, (i ? 0.6 : -0.6) + (r() - 0.5) * 0.6, 0));
        brush.push(mat4(x + (r() - 0.5) * 0.3, y - 0.05 * s, z + i * 0.12, r() < 0.5 ? -s : s, s * (0.8 + r() * 0.35), s));
      }
    };
    each(3.2 * k, (x, top) => {
      const z = -4.6 - r() * 9.5;
      clump(x, top + riseAt(x, z), z, 0.75 + r() * 0.85);
    });
    // the wooded slope further in: bigger clumps, fewer of them
    each(2.6 * k, (x, top) => {
      const z = -13 - r() * 21;
      clump(x, top + riseAt(x, z), z, 1.7 + r() * 1.8);
    });
    // low plants along the front rim, never tall enough to hide his feet
    each(1.5 * k, (x, top) => {
      // …and what hangs over the edge
      const s = 0.45 + r() * 0.4;
      q.setFromEuler(e.set(1.1 + r() * 0.7, (r() - 0.5) * 0.4, (r() - 0.5) * 0.5));
      brush.push(mat4(x, top - 0.12, 4.38, r() < 0.5 ? -s : s, s, s));
    });
    each(0.35 * k, (x, top) => clump(x, top, 3.5 + r() * 0.8, 0.4 + r() * 0.3));
    const mat = sheet('brush', { tiles: [2, 2], sway: 0.03, light: 'turf', rootShade: 0.4, soft: 0.6 });
    out.turf.push(mat);
    add(instanced(card(1.1, 1.1), mat, brush, vary(0.45, 0.68, 0.24, 0.1)));
  }

  const scatter = (names: ScanModel[], perM: number, size: [number, number], where: () => number, sink: number, o: { shadow?: boolean; tilt?: number; want?: (x: number, z: number) => number; green?: boolean } = {}) => {
    const lists = names.map(() => [] as THREE.Matrix4[]);
    each(perM * k, (x, top) => {
      const z = where();
      if (o.want && r() > o.want(x, z)) return;
      const s = size[0] + r() * (size[1] - size[0]);
      q.setFromEuler(e.set((r() - 0.5) * (o.tilt ?? 0.12), r() * Math.PI * 2, (r() - 0.5) * (o.tilt ?? 0.12)));
      lists[Math.floor(r() * names.length)].push(mat4(x, top + riseAt(x, z) - sink * s, z, s, s, s));
    });
    names.forEach((n, i) => {
      const m = kit.model(n);
      if (!m || !lists[i].length) return;
      add(instanced(m.geo, m.mat, lists[i], o.green ? vary(0.5, 0.85, 0.2, 0.12) : vary(0.6, 0.95)), o.shadow);
      if (o.green && !out.turf.includes(m.mat)) out.turf.push(m.mat);
    });
  };
  const behind = () => -3 - r() * 6.5, anywhere = () => -3.2 - r() * 7, front = () => 3 + r() * 1.2;
  scatter(['fern0', 'fern1', 'fern2'], 0.5, [1.2, 2.3], behind, 0.02, { green: true });
  scatter(['fern0', 'fern1', 'fern2'], 0.05, [0.7, 1], front, 0.02, { green: true });
  scatter(['bark0', 'bark1'], 0.35, [0.6, 1.3], anywhere, 0.01, { want: (x, z) => 0.25 + litterAt(x, z) });
  scatter(['branch0', 'branch1', 'branch2'], 0.18, [0.5, 1], anywhere, 0.01, { shadow: true, want: (x, z) => 0.3 + litterAt(x, z) });
  scatter(['stone0', 'stone1', 'stone2'], 0.25, [0.06, 0.24], anywhere, 0.14, { want: (x, z) => 0.25 + pathAt(x, z) });
  scatter(['rock0', 'rock1', 'rock2', 'rock3'], 0.12, [0.4, 1.3], () => -3.4 - r() * 7, 0.24, { shadow: true });
  scatter(['stump', 'stump2'], 0.035, [0.8, 1.2], () => -3.6 - r() * 2.5, 0.04, { shadow: true });
  scatter(['log', 'log2'], 0.03, [0.8, 1.1], () => -4 - r() * 3, 0.05, { shadow: true, tilt: 0.05 });

  // ---- sunlight through the leaves above the road
  if (preset.shadows) {
    const roof: THREE.Matrix4[] = [];
    for (let x = minX; x < maxX; x += 3.4 + r() * 4) {
      const land = landAt(level, x, 0) ?? 0, t = 0.5 + r() * 0.16, z = -3.4 + r() * 7.4, s = 2.6 + r() * 2;
      if (land === RAVINE) continue;
      q.setFromEuler(e.set(-1.0 + r() * 0.5, (r() - 0.5) * 0.8, r() * 6.28));
      roof.push(mat4(x - 10 * t, land + 15 * t, z + 7 * t, s, s, s));
    }
    out.shade = instanced(card(1, 1, true), new THREE.MeshBasicMaterial({ map: kit.cards.get('leaves')!, alphaTest: 0.3, side: THREE.DoubleSide, forceSinglePass: true }), roof);
    out.shade.name = 'roof';
  }
  return out;
}

/** Let a batch count for the shadows only. */
export function shadowOnly(m: THREE.InstancedMesh): void {
  const n = m.count;
  m.castShadow = true;
  m.receiveShadow = false;
  m.onBeforeShadow = () => { m.count = n; };
  m.onAfterShadow = () => { m.count = 0; };
  m.count = 0;
}
