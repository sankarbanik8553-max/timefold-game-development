import * as THREE from 'three';
import { crag, earthBank, forestBed, type Lie } from './forestFloor';
import type { BlockDef, DecorDef } from '../levels/LevelData';
import type { Materials } from './materials';
import { LANES, ROAD } from '../config/road';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bakeWorldUVs, canopyGeometry, mergeByMaterial, trunkGeometry } from './realism';
import { scenery, type ScanModel } from './scenery';
import { icicles, snowBedMesh, snowy } from './snowland';
import { card, foliageMaterial, type LeafMaterial } from './foliage';

const S = ROAD.slab, RAIL = S / 2 - 0.12;

/** Deterministic PRNG so environments look identical on every load. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const thin = Math.min(w, h, d);
  // worn edges catch the light; a perfectly sharp corner is what makes stone look like a toy
  const geo = scenery() && thin >= 0.18 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(0.07, thin * 0.16)) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  return mesh;
};

/** A scanned rock, stump or log about `size` metres across, standing on y; null without the scans. */
function scanned(name: ScanModel, size: number | [number, number, number], x: number, y: number, z: number, r: () => number): THREE.Mesh | null {
  const m = scenery()?.model(name);
  if (!m) return null;
  const mesh = new THREE.Mesh(m.geo, m.mat);
  m.geo.computeBoundingBox();
  const b = m.geo.boundingBox!.getSize(new THREE.Vector3());
  if (typeof size === 'number') mesh.scale.setScalar(size / Math.max(b.x, b.z));
  else mesh.scale.set(size[0] / b.x, size[1] / b.y, size[2] / b.z);
  mesh.position.set(x, y, z);
  mesh.rotation.y = r() * Math.PI * 2;
  mesh.userData.keepUV = true;
  mesh.userData.noEcho = true; // thousands of tiny edges: an echo of it is a tangle, not a shape
  return mesh;
}
const ROCKS: ScanModel[] = ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2'];
const anyRock = (r: () => number): ScanModel => ROCKS[Math.floor(r() * ROCKS.length)];

let bough: { mat: LeafMaterial; tex: THREE.Texture } | null = null;
const still = { value: 0 };
/** A crown of photographed leaves around (0, 0, 0): `n` cards, instanced. */
export function leafCrown(n: number, radius: number, size: number, r: () => number, color = new THREE.Color(0xffffff), spread?: (i: number) => THREE.Vector3): THREE.InstancedMesh | null {
  const tex = scenery()?.cards.get('leaves');
  if (!tex) return null;
  if (bough?.tex !== tex) bough = { tex, mat: foliageMaterial({ map: tex, normals: scenery()?.cardNormals.get('leaves'), color: color.clone(), tiles: [2, 2], time: still, sway: 0.05, light: 'round' }) };
  const im = new THREE.InstancedMesh(card(1, 1, true), bough.mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius, s = size * (0.75 + r() * 0.5);
    q.setFromEuler(e.set((r() - 0.5) * 0.7, (r() - 0.5) * 1.1, (r() - 0.5) * 0.9));
    m.compose(spread ? spread(i) : new THREE.Vector3(Math.cos(a) * d * 1.3, Math.sin(a) * d * 0.7, (r() - 0.5) * radius), q, new THREE.Vector3(r() < 0.5 ? -s : s, s, s));
    im.setMatrixAt(i, m);
  }
  im.computeBoundingSphere();
  return im;
}

/**
 * Build the visible mesh for a gameplay block. Returned group is positioned in
 * world space at the block centre.
 */
export function buildBlock(b: BlockDef, M: Materials, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, b.y, 0);
  const r = rng(seed);
  switch (b.style) {
    case 'ground': {
      // Terrain extends deep into the background and slightly toward the camera
      // so ravines read as real 3D gaps. Collider stays the gameplay depth.
      const snow = snowy(M);
      const lie = M.grass.userData.lie as Lie | undefined;
      if (lie) {
        // living ground: worn, uneven, breaking off at the rim, with broken earth below it
        const bed = new THREE.Mesh(forestBed(b.w, -46, 4.5, b.x, lie), M.grass);
        bed.position.y = b.h / 2;
        const bank = new THREE.Mesh(earthBank(b.w, b.h, 46, 4.3, b.x, seed % 97), M.dirt);
        bank.position.y = b.h / 2 - 0.17; // below the turf's rounded rim
        bed.userData.noEcho = bank.userData.noEcho = true;
        g.add(bed, bank);
        for (let x = -b.w / 2 + 0.6; x < b.w / 2 - 0.4; x += 1.4 + r() * 3) {
          const rock = scanned(anyRock(r), 0.25 + r() * 0.7, x, b.h / 2 - 0.55 - r() * Math.min(2.5, b.h * 0.5), 4.25, r);
          if (rock) { rock.rotation.x = r() * 6; g.add(rock); }
        }
        break;
      }
      const back = snow ? 5 : 46, front = 4.5;
      const depth = back + front;
      const zc = (front - back) / 2;
      g.add(snow ? box(b.w, b.h - 0.2, depth, M.dirt, 0, -0.1, zc) : box(b.w, b.h, depth, M.dirt, 0, 0, zc));
      if (snow) {
        g.add(snowBedMesh(b.w + 0.3, depth + 0.4, 0.4, M, b.h / 2, zc, b.x));
        const ice = icicles(-b.w / 2 + 0.2, b.w / 2 - 0.2, b.h / 2 - 0.3, front + 0.06, r);
        if (ice) g.add(ice);
      } else g.add(box(b.w + 0.02, 0.28, depth, M.grass, 0, b.h / 2 - 0.12, zc));
      if (scenery()) {
        // stones washed out of the bank along the front edge
        for (let x = -b.w / 2 + 0.6; x < b.w / 2 - 0.4; x += 0.9 + r() * 1.7) {
          const s = 0.35 + r() * 0.75;
          const rock = scanned(anyRock(r), s, x, b.h / 2 - 0.5 - r() * 0.55, front - 0.05, r);
          if (rock) g.add(rock);
        }
        break;
      }
      // irregular grass lip along the front edge
      for (let x = -b.w / 2 + 0.4; x < b.w / 2; x += 0.7 + r() * 0.6) {
        const lip = box(0.5 + r() * 0.5, 0.22, 0.35, r() > 0.5 ? M.grass : M.grassDark, x, b.h / 2 - 0.24, front - 0.05);
        lip.rotation.z = (r() - 0.5) * 0.3;
        g.add(lip);
      }
      break;
    }
    case 'stone': {
      // Thin boundary walls only need to read as a rock edge; drawn 46 m deep they became a long
      // flat fogged wall in front of the painted backdrop. Colliders keep the gameplay depth.
      if (snowy(M) && b.w <= 1.2 && scenery()?.model('cliff0')) {
        // the end of the land is the mountain itself
        const side = b.x < 20 ? 1 : -1;
        for (const [z, s, n] of [[-3.4, 1, 'cliff0'], [1.6, 0.82, 'cliff0'], [-0.6, 1.5, 'cliff1'], [3.6, 1.2, 'cliff2']] as const) {
          const m = scenery()!.model(n)!, rock = new THREE.Mesh(m.geo, m.mat);
          rock.scale.setScalar(s);
          rock.position.set(-side * (n === 'cliff0' ? 1.6 * s : 0.5), -b.h / 2 - 0.6, z);
          rock.rotation.y = side * (Math.PI / 2 - 0.35);
          rock.userData.keepUV = rock.userData.noEcho = true;
          g.add(rock);
        }
        break;
      }
      if (M.grass.userData.lie) {
        const rock = new THREE.Mesh(crag(b.w, b.h, b.w <= 1.2 ? 11.5 : 50.5, seed % 89, b.w <= 1.2 ? -1.25 : -20.75), M.rock);
        rock.position.z = b.w <= 1.2 ? -1.25 : -20.75;
        rock.userData.noEcho = true;
        g.add(rock);
        break;
      }
      const back = snowy(M) ? 5 : b.w <= 1.2 ? 7 : 46, front = 4.5;
      const zc = (front - back) / 2;
      g.add(snowy(M) ? box(b.w, b.h - 0.2, back + front, M.rock, 0, -0.1, zc) : box(b.w, b.h, back + front, M.rock, 0, 0, zc));
      g.add(snowy(M) ? snowBedMesh(b.w + 0.24, back + front + 0.3, 0.36, M, b.h / 2, zc, b.x) : box(b.w + 0.04, 0.3, back + front, M.moss, 0, b.h / 2 - 0.13, zc));
      if (scenery()) {
        for (let y = -b.h / 2 + 0.3; y < b.h / 2 - 0.5; y += 1.1 + r()) {
          const rock = scanned(anyRock(r), 0.6 + r() * 0.8, (r() - 0.5) * b.w * 0.8, y, front - 0.1, r);
          if (rock) g.add(rock);
        }
        break;
      }
      for (let y = -b.h / 2 + 0.5; y < b.h / 2 - 0.6; y += 0.9 + r() * 0.7) {
        const strata = box(b.w + 0.06, 0.12, 0.2, M.rockDark, 0, y, front + 0.02);
        g.add(strata);
      }
      break;
    }
    case 'ruinStone': {
      g.add(snowy(M) ? box(b.w, b.h - 0.08, S, M.ruin, 0, -0.04, 0) : box(b.w, b.h, S, M.ruin));
      if (snowy(M)) {
        g.add(snowBedMesh(b.w + 0.12, S + 0.14, 0.17, M, b.h / 2, 0, b.x, 0.7));
        const ice = icicles(-b.w / 2 + 0.1, b.w / 2 - 0.1, b.h / 2 - 0.12, S / 2 + 0.05, r);
        if (ice) g.add(ice);
        break;
      }
      g.add(box(b.w * 0.92, 0.12, S * 0.96, M.moss, 0, b.h / 2 - 0.02, 0));
      const glyph = box(b.w * 0.5, 0.08, 0.02, M.rockDark, 0, 0, S / 2 + 0.01);
      g.add(glyph);
      break;
    }
    case 'pane': {
      g.add(box(b.w, b.h, S, M.ruin));
      break;
    }
    case 'snow': {
      g.add(snowy(M) ? snowBedMesh(b.w, S, b.h * 1.1, M, b.h / 2, 0, b.x, 0.7) : box(b.w, b.h, S, M.grass));
      break;
    }
    case 'bridge': {
      const isPast = b.presence === 'past';
      const deck = box(b.w, b.h, S, isPast ? M.ruinPast : M.ruin);
      g.add(deck);
      if (isPast) {
        // railings + Chronari gold trim + under-arches
        for (let x = -b.w / 2 + 0.3; x <= b.w / 2 - 0.2; x += 1.35) {
          g.add(box(0.18, 0.75, 0.18, M.ruinPast, x, 0.55, -RAIL));
        }
        g.add(box(b.w, 0.1, 0.12, M.gold, 0, 0.95, -RAIL));
        g.add(box(b.w, 0.08, S + 0.04, M.gold, 0, -b.h / 2 + 0.04, 0));
        const arch = new THREE.Mesh(new THREE.TorusGeometry(b.w / 2.4, 0.25, 4, 14, Math.PI), M.ruinPast);
        arch.rotation.z = Math.PI;
        arch.position.y = -0.2;
        arch.scale.y = 0.55;
        g.add(arch);
      } else {
        // broken, jagged end
        const side = b.x < 26 ? 1 : -1;
        const chunk = box(0.6, 0.3, 4.4, M.ruin, side * (b.w / 2 + 0.2), -0.15, 0.2);
        chunk.rotation.z = side * -0.5;
        g.add(chunk);
        g.add(box(0.15, 0.4, 0.15, M.ruin, -side * 0.5, 0.4, -RAIL));
      }
      break;
    }
    case 'gate': {
      g.add(box(b.w, b.h, S, M.ruinPast));
      g.add(box(b.w + 0.3, 0.4, S + 0.3, M.gold, 0, b.h / 2 - 0.2, 0));
      g.add(box(b.w + 0.3, 0.3, S + 0.3, M.ruinPast, 0, -b.h / 2 + 0.15, 0));
      // glowing Chronari ring glyph facing camera
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 24), M.chronariGlow);
      ring.position.set(0, 0.6, S / 2 + 0.02);
      g.add(ring);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 3), M.chronariGlow);
      inner.position.set(0, 0.6, S / 2 + 0.03);
      g.add(inner);
      // flanking pylons
      g.add(box(1.6, b.h + 0.6, 0.9, M.ruinPast, 0, 0.3, -S / 2 - 0.4));
      break;
    }
    case 'rubble': {
      if (b.h > 1.5) {
        // a rockfall that seals a passage: a boulder pile filling the whole
        // collider (wide at the foot, narrower at the top) around a stone core,
        // so the blocked space reads as solid rock, never as an invisible wall
        if (M.grass.userData.lie) {
          const core = new THREE.Mesh(crag(b.w * 0.8, b.h * 0.96, S - 0.4, seed % 83), M.rock);
          core.position.y = -b.h * 0.02;
          g.add(core);
        } else g.add(box(b.w * 0.8, b.h * 0.96, S - 0.4, M.rock, 0, -b.h * 0.02, 0));
        const n = Math.round((10 + b.h * 7) * 2.2);
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1); // 0 = foot, 1 = top
          const s = (0.55 - t * 0.25) * (0.8 + r() * 0.5);
          const spread = (b.w + 1.2) * (1 - t * 0.55);
          // scanned rocks are wider than the coded ones: keep them inside the block, or they hide a hero leaning on it
          const size = scenery() ? Math.min(s * 2.2, b.w * 0.95) : s;
          const px = (r() - 0.5) * (scenery() ? Math.max(0, b.w * 1.05 - size) : spread), pz = (r() - 0.5) * S;
          const real = scanned(anyRock(r), size, px, -b.h / 2 + t * (b.h - s * 1.5), pz, r);
          const rock = real ?? new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), r() > 0.35 ? M.rock : M.ruin);
          if (real) {
            real.scale.y *= 1.5;
            real.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5);
          }
          else {
            rock.position.set(px, -b.h / 2 + s * 0.6 + t * (b.h - s * 1.2), pz);
            rock.rotation.set(r() * 3, r() * 3, r() * 3);
          }
          g.add(rock);
        }
        break;
      }
      for (let i = 0; i < 14; i++) {
        const s = 0.25 + r() * 0.35;
        const px = (r() - 0.5) * b.w, pz = (r() - 0.5) * S;
        const real = scanned(anyRock(r), s * 2.2, px, -b.h / 2, pz, r);
        const rock = real ?? new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), r() > 0.4 ? M.ruin : M.rock);
        if (!real) {
          rock.position.set(px, (r() - 0.5) * b.h * 0.5, pz);
          rock.rotation.set(r() * 3, r() * 3, r() * 3);
        }
        g.add(rock);
      }
      // stumps of the ruined gate pylons
      g.add(box(1.4, 0.9 + r() * 0.6, 0.7, M.ruin, 0, 0.2, -S / 2 - 0.3));
      break;
    }
    case 'stairs': {
      g.add(box(b.w, b.h, S, M.ruinPast));
      g.add(box(b.w + 0.04, 0.12, S + 0.04, M.gold, 0, b.h / 2 - 0.06, 0));
      break;
    }
    case 'log': {
      // fallen trunks side by side, as wide as the road
      const n = Math.max(3, Math.round((S - 0.6) / Math.max(1, b.h * 1.2))), gap = (S - 0.6) / n;
      for (let i = 0; i < n; i++) {
        const z = (i - (n - 1) / 2) * gap;
        const fallen = scanned('log', [b.w + r() * 0.7, b.h * 1.15, gap * 1.18], (r() - 0.5) * 0.4, -b.h / 2 - 0.05, z, r);
        if (fallen) {
          fallen.rotation.y = i % 2 ? Math.PI : 0;
          g.add(fallen);
          continue;
        }
        const log = new THREE.Mesh(new THREE.CylinderGeometry(b.h / 2, b.h / 2 + 0.05, b.w, 8), M.bark);
        log.rotation.z = Math.PI / 2;
        log.scale.x = 1;
        log.position.z = z;
        g.add(log);
      }
      break;
    }
    case 'trunk': {
      // an ancient giant tree (Past) — trunk rises past the top of its collider into a canopy
      const h = b.h + 5;
      // it fills the road: one great stem and two that grew into it
      for (const [z, wide, tall] of [[0, 1, 1], [-2.1, 0.86, 0.8], [2.1, 0.9, 0.88]] as const) {
        const trunk = new THREE.Mesh(trunkGeometry(14), M.bark);
        trunk.scale.set(b.w * wide / 1.1, h * tall, Math.max(b.w, 2.5) * wide / 1.1);
        trunk.rotation.y = z;
        trunk.position.set(0, -b.h / 2, z);
        g.add(trunk);
      }
      const crown = leafCrown(26, 3.6, 4.4, r);
      if (crown) {
        crown.position.set(0, -b.h / 2 + h + 0.4, -1.2);
        crown.userData.noEcho = true;
        g.add(crown);
      } else for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(canopyGeometry(2, seed + i), i % 2 ? M.leafLight : M.leaf);
        const sc = 2.6 + r() * 1.4;
        c.scale.set(sc * 1.3, sc, sc);
        c.position.set((r() - 0.5) * 5, -b.h / 2 + h - 0.5 + r() * 1.5, -1.5 + (r() - 0.5) * 2);
        c.userData.noEcho = true; // only the trunk (the part that blocks) gets a temporal echo
        g.add(c);
      }
      // a low branch with hanging moss, so the tree reads as alive and old
      const branch = box(3.2, 0.35, 0.4, M.bark, -1.6, b.h / 2 - 2.2, -0.4);
      const moss = box(0.12, 1.1, 0.12, M.moss, -2.6, b.h / 2 - 2.9, -0.3);
      branch.userData.noEcho = moss.userData.noEcho = true;
      g.add(branch, moss);
      break;
    }
    case 'thorns': {
      // Fracture-twisted brambles: dark woody coils bristling with spines
      const spine = new THREE.ConeGeometry(0.05, 0.32, 4);
      for (let i = 0; i < Math.ceil(b.h * 5.4); i++) {
        const y = -b.h / 2 + (i + r()) * (b.h / Math.ceil(b.h * 5.4));
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35 + r() * 0.35, 0.09 + r() * 0.05, 5, 10, Math.PI * (1.2 + r())), r() > 0.5 ? M.bark : M.woodDark);
        coil.position.set((r() - 0.5) * b.w, y, (r() - 0.5) * (S - 0.4));
        coil.scale.setScalar(1.2);
        coil.rotation.set(r() * 3, r() * 3, r() * 3);
        g.add(coil);
        for (let k = 0; k < 3; k++) {
          const sp = new THREE.Mesh(spine, M.stem);
          sp.position.set(coil.position.x + (r() - 0.5) * 0.7, y + (r() - 0.5) * 0.5, coil.position.z + (r() - 0.5) * 0.7);
          sp.rotation.set(r() * 3, r() * 3, r() * 3);
          g.add(sp);
        }
      }
      g.add(box(b.w * 0.6, b.h, S - 0.6, M.woodDark));
      break;
    }
    case 'crystal': {
      // Fracture crystal: a jagged wall of frozen time, glowing from within
      for (let i = 0; i < 16; i++) {
        const hgt = b.h * (0.55 + r() * 0.5);
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.25 + r() * 0.3, hgt, 5), M.fracture);
        shard.position.set((r() - 0.5) * b.w * 1.4, -b.h / 2 + hgt / 2, (r() - 0.5) * (S - 0.3));
        shard.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.35);
        g.add(shard);
      }
      g.add(box(b.w * 0.7, b.h, S - 0.8, M.fracture));
      break;
    }
    case 'shrine': {
      g.add(box(b.w, b.h, S, M.ruinPast));
      g.add(box(b.w + 0.2, 0.1, S + 0.2, M.gold, 0, b.h / 2, 0));
      break;
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = b.style !== 'ground' && b.style !== 'stone';
      o.receiveShadow = true;
    }
  });
  bakeWorldUVs(g, 2);
  if (scenery()) mergeByMaterial(g);
  return g;
}

/** A closed bud: overlapping scales round a pointed drop, foot at 0, 1 high. */
export function budGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.42, 40, 26).translate(0, 0.5, 0), p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), h = (y - 0.08) / 0.84, a = Math.atan2(p.getZ(i), p.getX(i));
    const row = h * 5, turn = Math.floor(row) % 2 ? Math.PI / 5 : 0;
    const scale = 0.1 * (1 - (row % 1)) * Math.abs(Math.cos((a + turn) * 2.5)) ** 0.6; // each scale lifts at its lower edge
    const f = (1 - 0.45 * h ** 3) * (0.86 + scale);
    p.setXYZ(i, p.getX(i) * f, y + 0.2 * Math.max(0, h) ** 6, p.getZ(i) * f);
  }
  g.computeVertexNormals();
  return g;
}

/** A six-sided crystal with a cut tip, faces flat like the real thing. */
function shardGeometry(radius: number, h: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[radius * 0.8, -h / 2], [radius, h * 0.28], [0, h / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

let gear: THREE.BufferGeometry | null = null;
/** A spoked gear of radius 1, facing +Z. Built once and shared. */
export function gearGeometry(): THREE.BufferGeometry {
  if (gear) return gear;
  const s = new THREE.Shape();
  const teeth = 18;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const w = (Math.PI * 2) / teeth;
    for (const [k, rad] of [[0, 0.86], [0.22, 0.88], [0.32, 1], [0.68, 1], [0.78, 0.88]] as const) {
      const p = [Math.cos(a + w * k) * rad, Math.sin(a + w * k) * rad] as const;
      if (i === 0 && k === 0) s.moveTo(...p); else s.lineTo(...p);
    }
  }
  s.closePath();
  for (let i = 0; i < 6; i++) { // openings between the spokes
    const a0 = (i / 6) * Math.PI * 2 + 0.14, a1 = ((i + 1) / 6) * Math.PI * 2 - 0.14;
    const h = new THREE.Path();
    h.absarc(0, 0, 0.68, a0, a1, false);
    h.absarc(0, 0, 0.3, a1 - 0.12, a0 + 0.12, true);
    h.closePath();
    s.holes.push(h);
  }
  gear = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -0.07);
  return gear;
}

/** A stone pier from the underside of a slab (`half` below its middle) down `drop` to what carries it. */
export function buildPier(w: number, half: number, drop: number, M: Materials, past: boolean): THREE.Group {
  const g = new THREE.Group(), mat = past ? M.ruinPast : M.ruin;
  const len = drop - half + 0.3, legs = w > 4.5 ? [-w * 0.32, w * 0.32] : [0];
  for (const x of legs) {
    const s = Math.min(0.95, Math.max(0.5, w * 0.36));
    // set back, so nobody walking under it runs into it
    g.add(box(s * 1.45, 0.24, 1.15, mat, x, -half - 0.1, 0.55 - S / 2));
    g.add(box(s, len, 0.8, mat, x, -half - len / 2, 0.5 - S / 2));
    g.add(box(s * 1.35, 0.4, 1.1, mat, x, -half - len + 0.35, 0.5 - S / 2));
  }
  bakeWorldUVs(g, 2);
  return g;
}

/** Things to look at stand behind the three paths or in front of them, never on one. */
function besideRoad(d: DecorDef): number {
  const wide = 0.45 * (d.scale ?? 1);
  if (d.kind === 'vines' || d.z <= -3 - wide) return d.z;
  return d.z > 0.6 ? Math.max(d.z, 3.2 + wide) : -3.1 - wide;
}

export function buildDecor(d: DecorDef, M: Materials, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(d.x, d.y, besideRoad(d));
  g.scale.setScalar(d.scale ?? 1);
  const r = rng(seed);
  const past = d.presence === 'past';
  const stoneM = past ? M.ruinPast : M.ruin;
  switch (d.kind) {
    case 'pillar': {
      g.add(box(1, 0.3, 1, stoneM, 0, 0.15, 0));
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 4.2, 18), stoneM);
      shaft.position.y = 2.4;
      g.add(shaft);
      g.add(box(1, 0.35, 1, stoneM, 0, 4.65, 0));
      g.add(box(1.05, 0.08, 1.05, M.gold, 0, 4.4, 0));
      if (!past && !scenery()) g.add(box(0.5, 1.8, 0.06, M.moss, 0.1, 1.6, 0.36));
      break;
    }
    case 'brokenPillar': {
      g.add(box(1, 0.3, 1, M.ruin, 0, 0.15, 0));
      const h = 1.2 + r() * 1.2;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h, 16), M.ruin);
      shaft.position.y = 0.3 + h / 2;
      shaft.rotation.z = (r() - 0.5) * 0.12;
      g.add(shaft);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 7), M.ruin);
      top.position.y = 0.3 + h + 0.1;
      top.rotation.set(0.3, 0, 0.5);
      g.add(top);
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.4, 16), M.ruin);
      fallen.rotation.z = Math.PI / 2;
      fallen.rotation.y = r() * 1.2;
      fallen.position.set(1.0, 0.3, 0.3);
      g.add(fallen);
      if (!scenery()) g.add(box(0.7, 0.1, 0.7, M.moss, 0, 0.3 + h * 0.6, 0.2));
      break;
    }
    case 'arch': {
      for (const x of [-1.6, 1.6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 4, 16), M.ruinPast);
        p.position.set(x, 2, 0);
        g.add(p);
      }
      const lintel = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.3, 5, 14, Math.PI), M.ruinPast);
      lintel.position.y = 4;
      g.add(lintel);
      const glyph = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 20), M.chronariGlow);
      glyph.position.set(0, 4.9, 0.3);
      g.add(glyph);
      break;
    }
    case 'statue': {
      g.add(box(1.2, 0.6, 1.2, M.ruinPast, 0, 0.3, 0));
      g.add(box(1.25, 0.08, 1.25, M.gold, 0, 0.6, 0));
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 7), M.ruinPast);
      robe.position.y = 1.7;
      g.add(robe);
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), M.ruinPast);
      head.position.y = 3;
      g.add(head);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 24), M.chronariGlow);
      halo.position.set(0, 3.05, -0.15);
      g.add(halo);
      break;
    }
    case 'vines': {
      const ivy = leafCrown(9, 0.75, 1.15, r);
      if (ivy) {
        ivy.position.y = -0.7;
        ivy.userData.noEcho = true;
        g.add(ivy);
        break;
      }
      for (let i = 0; i < 6; i++) {
        const len = 0.8 + r() * 1.6;
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 4), M.leaf);
        v.position.set((r() - 0.5) * 1.6, -len / 2, (r() - 0.5) * 0.4);
        g.add(v);
        for (let k = 0; k < 3; k++) {
          const leaf = box(0.16, 0.03, 0.1, M.leafLight, v.position.x + 0.06, -r() * len, v.position.z);
          leaf.rotation.z = r() * 2;
          g.add(leaf);
        }
      }
      break;
    }
    case 'mushrooms': {
      for (let i = 0; i < 4; i++) {
        const s = 0.5 + r() * 0.7;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.06 * s, 0.35 * s, 5), M.stem);
        const x = (r() - 0.5) * 1.2, z = (r() - 0.5) * 0.6;
        stem.position.set(x, 0.17 * s, z);
        g.add(stem);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.mushroomGlow);
        cap.position.set(x, 0.34 * s, z);
        g.add(cap);
      }
      break;
    }
    case 'crystals': {
      for (let i = 0; i < 6; i++) {
        const h = 0.7 + r() * 1.7;
        const s = new THREE.Mesh(scenery() ? shardGeometry(0.1 + r() * 0.13, h) : new THREE.CylinderGeometry(0.05, 0.14 + r() * 0.12, h, 6), M.fracture);
        s.position.set((r() - 0.5) * 1.3, h / 2 - 0.1, (r() - 0.5) * 0.7);
        s.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.8);
        g.add(s);
      }
      break;
    }
    case 'inscription': {
      // a wall of writing: rows of thin glowing runes cut into a leaning slab
      const slab = box(2.4, 2.8, 0.4, M.ruin, 0, 1.35, 0);
      g.add(slab, box(2.6, 0.18, 0.5, M.gold, 0, 2.8, 0));
      const strokes: THREE.BufferGeometry[] = [];
      const line = (x: number, y: number, w: number, h: number, turn = 0) => strokes.push(new THREE.PlaneGeometry(w, h).rotateZ(turn).translate(x, y, 0.21));
      for (let row = 0; row < 7; row++) {
        for (let x = -0.94; x < 0.9; x += 0.2) {
          if (r() < 0.16) continue; // a gap between words, or a letter worn away
          const y = 2.36 - row * 0.33;
          line(x, y, 0.024, 0.2);
          if (r() < 0.7) line(x + 0.05, y + (r() < 0.5 ? 0.08 : -0.02), 0.1, 0.022, (r() - 0.5) * 1.1);
          if (r() < 0.45) line(x + 0.09, y - 0.03, 0.022, 0.11 + r() * 0.06);
        }
      }
      g.add(new THREE.Mesh(mergeGeometries(strokes)!, M.chronariGlow));
      g.rotation.x = -0.06;
      break;
    }
    case 'gateway': {
      // stands across one path: two posts with a beam between them, and a lantern on top
      g.position.z = LANES[d.lane ?? 1];
      for (const z of [-0.98, 0.98]) g.add(box(0.34, 2.5, 0.2, M.ruinPast, 0, 1.25, z));
      g.add(box(0.44, 0.3, 2.2, M.ruinPast, 0, 2.6, 0), box(0.5, 0.08, 2.3, M.gold, 0, 2.78, 0));
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), d.dark ? M.rockDark : M.chronariGlow);
      lamp.position.y = 3.12;
      g.add(lamp);
      break;
    }
    case 'flag': {
      g.position.z = LANES[d.lane ?? 1] - 0.55;
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 - i * 0.025, 0), M.rock);
        s.position.set((i % 2 ? 0.1 : -0.08) * (1 - i / 5), 0.1 + i * 0.13, (i % 3 - 1) * 0.07);
        g.add(s);
      }
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.42, 6, 1), new THREE.MeshStandardMaterial({ color: 0xa8382f, roughness: 0.9, side: THREE.DoubleSide, forceSinglePass: true }));
      const at = cloth.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < at.count; i++) at.setZ(i, Math.sin((at.getX(i) + 0.36) * 7) * 0.05);
      cloth.geometry.computeVertexNormals();
      cloth.position.set(0.4, 1.5, 0);
      g.add(box(0.06, 1.75, 0.06, M.woodDark, 0, 0.87, 0), cloth);
      break;
    }
    case 'tent': {
      const cloth = new THREE.MeshStandardMaterial({ color: d.presence === 'present' ? 0x6d6a62 : 0xa58a62, roughness: 0.95, side: THREE.DoubleSide, forceSinglePass: true });
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.5), cloth);
        wall.position.set(side * 0.78, 1, 0);
        wall.rotation.set(0, Math.PI / 2, 0);
        const lean = new THREE.Group();
        lean.add(wall);
        wall.position.set(0, 0, 0);
        lean.position.set(side * 0.72, 1, 0);
        lean.rotation.z = side * 0.62;
        g.add(lean);
      }
      for (const z of [-1.25, 1.25]) g.add(box(0.09, 2.3, 0.09, M.woodDark, 0, 1.1, z));
      if (d.presence !== 'present') {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M.chronariGlow);
        lamp.position.set(0, 1.55, 1.36);
        g.add(lamp);
      }
      break;
    }
    case 'wheel': {
      // the frame its seats hang on; the seats themselves are moving platforms
      const R = d.scale ?? 5;
      g.scale.setScalar(1);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.12, 6, 64), M.gold);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.07, 6, 48), M.gold);
      const hub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), M.chronariGlow);
      g.add(rim, inner, hub);
      for (let i = 0; i < 8; i++) {
        const spoke = box(R, 0.1, 0.1, M.ruinPast, 0, 0, 0);
        const a = (i / 8) * Math.PI * 2;
        spoke.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0);
        spoke.rotation.z = a;
        g.add(spoke);
      }
      break;
    }
    case 'house': {
      const past = d.presence !== 'present', w = 5, h = 3.4, deep = 3.4;
      const wall = past ? M.ruinPast : M.ruin;
      g.add(box(w, h, 0.3, wall, 0, h / 2, -deep), box(0.3, h, deep, wall, -w / 2, h / 2, -deep / 2));
      if (past) {
        g.add(box(0.3, h, deep, wall, w / 2, h / 2, -deep / 2), box(w, h, 0.3, wall, 0, h / 2, 0));
        for (const s of [-1, 1]) {
          const roof = box(w + 0.9, 0.18, deep * 0.72, M.rockDark, 0, h + 0.78, -deep / 2 + s * deep * 0.3);
          roof.rotation.x = s * 0.72;
          g.add(roof);
        }
        g.add(box(1.1, 2.1, 0.12, M.bark, -1.1, 1.05, 0.16));
        for (const x of [0.6, 1.7]) g.add(box(0.7, 0.8, 0.08, M.gold, x, 1.9, 0.16), box(0.56, 0.66, 0.1, M.chronariGlow, x, 1.9, 0.17));
      } else {
        // only what stone keeps: broken walls, a doorway, rubble
        for (let x = -w / 2; x < w / 2; x += 0.62) {
          if (x > -1.7 && x < -0.5) continue;
          const y = 0.7 + r() * 1.7;
          g.add(box(0.62, y, 0.3, wall, x + 0.31, y / 2, 0));
        }
        g.add(box(1.5, 0.26, 0.4, wall, -1.1, 2.3, 0));
        for (let i = 0; i < 5; i++) g.add(box(0.4 + r() * 0.4, 0.3, 0.4, wall, (r() - 0.5) * w, 0.15, 0.4 + r() * 0.3));
      }
      break;
    }
    case 'songWindow': {
      // a tall window of dark glass in a gold frame: in every column one light burns, high, middle or low
      const notes = d.notes ?? [], w = notes.length * 0.8 + 0.5, h = 3;
      g.add(box(w, h, 0.12, M.rockDark, 0, 2.5, 0));
      for (const y of [1, 4]) g.add(box(w + 0.3, 0.16, 0.34, M.gold, 0, y, 0));
      for (const x of [-w / 2, w / 2]) g.add(box(0.2, 4.1, 0.4, M.ruin, x, 2.05, 0));
      const arch = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.1, 6, 28, Math.PI), M.gold);
      arch.position.y = 4;
      arch.scale.y = 0.45;
      g.add(arch);
      notes.forEach((n, i) => {
        const x = (i - (notes.length - 1) / 2) * 0.8;
        for (let k = 0; k < 3; k++) {
          const pane = new THREE.Mesh(new THREE.OctahedronGeometry(k === n ? 0.27 : 0.11, 0), k === n ? M.chronariGlow : M.fracture);
          pane.position.set(x, 3.4 - k * 0.9, 0.12);
          pane.scale.z = 0.4;
          g.add(pane);
        }
      });
      break;
    }
    case 'stalagmite': {
      for (let i = 0; i < 4; i++) {
        const h = 0.8 + r() * 2.2;
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.28 + r() * 0.25, h, 7, 2), M.rock);
        s.position.set((r() - 0.5) * 1.8, h / 2 - 0.1, (r() - 0.5) * 0.9);
        g.add(s);
      }
      break;
    }
    case 'gear': {
      // half sunk in the ground, leaning a little, with a second one behind it
      const a = new THREE.Mesh(gearGeometry().clone(), M.gold);
      a.scale.setScalar(1.7);
      a.position.set(0, 0.75, 0);
      a.rotation.set(-0.14, 0.2, r() * 3);
      const b = new THREE.Mesh(gearGeometry().clone(), M.gold);
      b.scale.setScalar(0.95);
      b.position.set(1.7, 0.6, -0.35);
      b.rotation.set(0.1, -0.15, r() * 3);
      g.add(a, b);
      if (!past && !scenery()) g.add(box(1.1, 0.14, 0.5, M.moss, -0.2, 0.08, 0.35));
      break;
    }
    case 'machine': {
      // a boiler on a stone plinth: rivet bands, a dial, pipes and a chimney
      g.add(box(2.3, 0.35, 1.2, stoneM, 0, 0.17, 0));
      const iron = M.gold;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.9, 18), iron);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(0, 1, 0);
      g.add(tank);
      for (const x of [-0.95, -0.35, 0.35, 0.95]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 6, 22), stoneM);
        band.rotation.y = Math.PI / 2;
        band.position.set(x, 1, 0);
        g.add(band);
      }
      const dial = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 22), iron);
      dial.position.set(0, 1.12, 0.64);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), past ? M.chronariGlow : M.ruinPast);
      face.position.set(0, 1.12, 0.63);
      g.add(dial, face);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.7, 12), iron);
      stack.position.set(-0.6, 2.35, -0.05);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 6, 16), iron);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(-0.6, 3.2, -0.05);
      const bend = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 14, Math.PI), iron);
      bend.position.set(0.55, 1.55, 0.05);
      g.add(stack, rim, bend);
      if (!past && !scenery()) g.add(box(0.9, 0.12, 0.9, M.moss, 0.35, 1.6, 0));
      break;
    }
    case 'lampPost': {
      const lamp = scanned('lamp', [0.72, 3.9, 0.4], 0, 0, 0, r);
      if (lamp) {
        lamp.rotation.y = 0;
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), M.chronariGlow);
        flame.position.set(0, 3.42, 0);
        g.add(lamp, flame);
        break;
      }
      g.add(box(0.5, 0.25, 0.5, stoneM, 0, 0.12, 0));
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 3, 10), M.gold);
      pole.position.y = 1.7;
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 14, Math.PI), M.gold);
      arm.position.set(0.3, 3.2, 0);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 10), M.gold);
      hood.position.set(0.6, 3.18, 0);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), M.chronariGlow);
      bulb.position.set(0.6, 3.02, 0);
      g.add(pole, arm, hood, bulb);
      break;
    }
    case 'floatingRock': {
      const upper = scanned('rock2', [2.6, 1.1, 1.9], 0, -0.45, 0, r), lower = scanned('rock3', [2, 1.7, 1.5], 0, 0.15, 0, r);
      if (upper && lower) {
        lower.rotation.z = Math.PI;
        lower.position.y = 0.05;
        const gem = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 5), M.fracture);
        gem.position.set(0.3, 0.8, 0);
        g.add(upper, lower, gem);
        break;
      }
      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), M.rock);
      top.scale.set(1.5, 0.6, 1);
      const root = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 6), M.rockDark);
      root.rotation.x = Math.PI;
      root.position.y = -0.8;
      const gem = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.7, 5), M.fracture);
      gem.position.set(0.3, 0.7, 0);
      g.add(top, root, gem);
      break;
    }
    case 'rock': {
      const real = scanned(anyRock(r), 2.2, 0, -0.15, 0, r);
      if (real) {
        g.add(real);
        const mate = scanned(anyRock(r), 0.9, 1.1, -0.1, 0.5, r);
        if (mate) g.add(mate);
        break;
      }
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), M.rock);
      rock.scale.set(1.4, 0.8, 1);
      rock.position.y = 0.4;
      rock.rotation.y = r() * 3;
      g.add(rock);
      if (!scenery()) g.add(box(0.9, 0.1, 0.7, M.moss, 0, 0.98, 0));
      break;
    }
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  bakeWorldUVs(g, 2);
  if (scenery()) mergeByMaterial(g);
  return g;
}
