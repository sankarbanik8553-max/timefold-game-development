import * as THREE from 'three';
import type { BlockDef, DecorDef } from '../levels/LevelData';
import type { Materials } from './materials';
import { bakeWorldUVs, canopyGeometry, trunkGeometry } from './realism';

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
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};

/**
 * Build the visible mesh for a gameplay block. Returned group is positioned in
 * world space at the block centre.
 */
export function buildBlock(b: BlockDef, M: Materials, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(b.x, b.y, 0);
  const d = b.d ?? 4;
  const r = rng(seed);
  switch (b.style) {
    case 'ground': {
      // Terrain extends deep into the background and slightly toward the camera
      // so ravines read as real 3D gaps. Collider stays the gameplay depth.
      const back = 46, front = 4.5;
      const depth = back + front;
      const zc = (front - back) / 2;
      g.add(box(b.w, b.h, depth, M.dirt, 0, 0, zc));
      g.add(box(b.w + 0.02, 0.28, depth, M.grass, 0, b.h / 2 - 0.12, zc));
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
      const back = b.w <= 1.2 ? 7 : 46, front = 4.5;
      const zc = (front - back) / 2;
      g.add(box(b.w, b.h, back + front, M.rock, 0, 0, zc));
      g.add(box(b.w + 0.04, 0.3, back + front, M.moss, 0, b.h / 2 - 0.13, zc));
      for (let y = -b.h / 2 + 0.5; y < b.h / 2 - 0.6; y += 0.9 + r() * 0.7) {
        const strata = box(b.w + 0.06, 0.12, 0.2, M.rockDark, 0, y, front + 0.02);
        g.add(strata);
      }
      break;
    }
    case 'ruinStone': {
      g.add(box(b.w, b.h, Math.min(d, 2.4), M.ruin));
      g.add(box(b.w * 0.92, 0.12, 2.5, M.moss, 0, b.h / 2 + 0.02, 0));
      const glyph = box(b.w * 0.5, 0.08, 0.02, M.rockDark, 0, 0, 1.21);
      g.add(glyph);
      break;
    }
    case 'bridge': {
      const isPast = b.presence === 'past';
      const deck = box(b.w, b.h, 2.2, isPast ? M.ruinPast : M.ruin);
      g.add(deck);
      if (isPast) {
        // railings + Chronari gold trim + under-arches
        for (let x = -b.w / 2 + 0.3; x <= b.w / 2 - 0.2; x += 1.35) {
          g.add(box(0.18, 0.75, 0.18, M.ruinPast, x, 0.55, -1));
          g.add(box(0.18, 0.75, 0.18, M.ruinPast, x, 0.55, 1));
        }
        g.add(box(b.w, 0.1, 0.12, M.gold, 0, 0.95, -1));
        g.add(box(b.w, 0.1, 0.12, M.gold, 0, 0.95, 1));
        g.add(box(b.w, 0.08, 2.24, M.gold, 0, -b.h / 2 + 0.04, 0));
        const arch = new THREE.Mesh(new THREE.TorusGeometry(b.w / 2.4, 0.25, 4, 14, Math.PI), M.ruinPast);
        arch.rotation.z = Math.PI;
        arch.position.y = -0.2;
        arch.scale.y = 0.55;
        g.add(arch);
      } else {
        // broken, jagged end
        const side = b.x < 26 ? 1 : -1;
        const chunk = box(0.6, 0.3, 1.6, M.ruin, side * (b.w / 2 + 0.2), -0.15, 0.2);
        chunk.rotation.z = side * -0.5;
        g.add(chunk);
        g.add(box(0.15, 0.4, 0.15, M.ruin, -side * 0.5, 0.4, -1));
      }
      break;
    }
    case 'gate': {
      g.add(box(b.w, b.h, 2.6, M.ruinPast));
      g.add(box(b.w + 0.3, 0.4, 2.9, M.gold, 0, b.h / 2 - 0.2, 0));
      g.add(box(b.w + 0.3, 0.3, 2.9, M.ruinPast, 0, -b.h / 2 + 0.15, 0));
      // glowing Chronari ring glyph facing camera
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 24), M.chronariGlow);
      ring.position.set(0, 0.6, 1.32);
      g.add(ring);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 3), M.chronariGlow);
      inner.position.set(0, 0.6, 1.33);
      g.add(inner);
      // flanking pylons
      for (const z of [-1.7, 1.7]) g.add(box(1.6, b.h + 0.6, 0.8, M.ruinPast, 0, 0.3, z));
      break;
    }
    case 'rubble': {
      if (b.h > 1.5) {
        // a rockfall that seals a passage: a boulder pile filling the whole
        // collider (wide at the foot, narrower at the top) around a stone core,
        // so the blocked space reads as solid rock, never as an invisible wall
        g.add(box(b.w * 0.8, b.h * 0.96, 1.1, M.rock, 0, -b.h * 0.02, 0));
        const n = Math.round(10 + b.h * 7);
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1); // 0 = foot, 1 = top
          const s = (0.55 - t * 0.25) * (0.8 + r() * 0.5);
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), r() > 0.35 ? M.rock : M.ruin);
          const spread = (b.w + 1.2) * (1 - t * 0.55);
          rock.position.set((r() - 0.5) * spread, -b.h / 2 + s * 0.6 + t * (b.h - s * 1.2), (r() - 0.5) * 2.6);
          rock.rotation.set(r() * 3, r() * 3, r() * 3);
          g.add(rock);
        }
        break;
      }
      for (let i = 0; i < 6; i++) {
        const s = 0.25 + r() * 0.35;
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), r() > 0.4 ? M.ruin : M.rock);
        rock.position.set((r() - 0.5) * b.w, (r() - 0.5) * b.h * 0.5, (r() - 0.5) * 2.4);
        rock.rotation.set(r() * 3, r() * 3, r() * 3);
        g.add(rock);
      }
      // stumps of the ruined gate pylons
      for (const z of [-1.7, 1.7]) g.add(box(1.4, 0.9 + r() * 0.6, 0.7, M.ruin, 0, 0.2, z));
      break;
    }
    case 'stairs': {
      g.add(box(b.w, b.h, 2.4, M.ruinPast));
      g.add(box(b.w + 0.04, 0.12, 2.44, M.gold, 0, b.h / 2 - 0.06, 0));
      break;
    }
    case 'log': {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(b.h / 2, b.h / 2 + 0.05, b.w, 8), M.bark);
      log.rotation.z = Math.PI / 2 + 0.08;
      g.add(log);
      g.add(box(b.w * 0.7, 0.12, 0.5, M.moss, -0.2, b.h / 2 - 0.02, 0));
      break;
    }
    case 'trunk': {
      // an ancient giant tree (Past) — trunk rises past the top of its collider into a canopy
      const h = b.h + 5;
      const trunk = new THREE.Mesh(trunkGeometry(14), M.bark);
      trunk.scale.set(b.w / 1.1, h, b.w / 1.1);
      trunk.position.y = -b.h / 2;
      g.add(trunk);
      for (let i = 0; i < 4; i++) {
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
      for (let i = 0; i < Math.ceil(b.h * 2.4); i++) {
        const y = -b.h / 2 + (i + r()) * (b.h / Math.ceil(b.h * 2.4));
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35 + r() * 0.35, 0.09 + r() * 0.05, 5, 10, Math.PI * (1.2 + r())), r() > 0.5 ? M.bark : M.woodDark);
        coil.position.set((r() - 0.5) * b.w, y, (r() - 0.5) * 2.2);
        coil.rotation.set(r() * 3, r() * 3, r() * 3);
        g.add(coil);
        for (let k = 0; k < 3; k++) {
          const sp = new THREE.Mesh(spine, M.stem);
          sp.position.set(coil.position.x + (r() - 0.5) * 0.7, y + (r() - 0.5) * 0.5, coil.position.z + (r() - 0.5) * 0.7);
          sp.rotation.set(r() * 3, r() * 3, r() * 3);
          g.add(sp);
        }
      }
      g.add(box(b.w * 0.6, b.h, 1.6, M.woodDark));
      break;
    }
    case 'crystal': {
      // Fracture crystal: a jagged wall of frozen time, glowing from within
      for (let i = 0; i < 7; i++) {
        const hgt = b.h * (0.55 + r() * 0.5);
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.25 + r() * 0.3, hgt, 5), M.fracture);
        shard.position.set((r() - 0.5) * b.w * 1.4, -b.h / 2 + hgt / 2, (r() - 0.5) * 2.4);
        shard.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.35);
        g.add(shard);
      }
      g.add(box(b.w * 0.7, b.h, 1.2, M.fracture));
      break;
    }
    case 'shrine': {
      g.add(box(b.w, b.h, 3, M.ruinPast));
      g.add(box(b.w + 0.2, 0.1, 3.2, M.gold, 0, b.h / 2, 0));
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

export function buildDecor(d: DecorDef, M: Materials, seed: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(d.x, d.y, d.z);
  g.scale.setScalar(d.scale ?? 1);
  const r = rng(seed);
  const past = d.presence === 'past';
  const stoneM = past ? M.ruinPast : M.ruin;
  switch (d.kind) {
    case 'pillar': {
      g.add(box(1, 0.3, 1, stoneM, 0, 0.15, 0));
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 4.2, 8), stoneM);
      shaft.position.y = 2.4;
      g.add(shaft);
      g.add(box(1, 0.35, 1, stoneM, 0, 4.65, 0));
      g.add(box(1.05, 0.08, 1.05, M.gold, 0, 4.4, 0));
      if (!past) g.add(box(0.5, 1.8, 0.06, M.moss, 0.1, 1.6, 0.36));
      break;
    }
    case 'brokenPillar': {
      g.add(box(1, 0.3, 1, M.ruin, 0, 0.15, 0));
      const h = 1.2 + r() * 1.2;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h, 7), M.ruin);
      shaft.position.y = 0.3 + h / 2;
      shaft.rotation.z = (r() - 0.5) * 0.12;
      g.add(shaft);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 7), M.ruin);
      top.position.y = 0.3 + h + 0.1;
      top.rotation.set(0.3, 0, 0.5);
      g.add(top);
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.4, 7), M.ruin);
      fallen.rotation.z = Math.PI / 2;
      fallen.rotation.y = r() * 1.2;
      fallen.position.set(1.0, 0.3, 0.3);
      g.add(fallen);
      g.add(box(0.7, 0.1, 0.7, M.moss, 0, 0.3 + h * 0.6, 0.2));
      break;
    }
    case 'arch': {
      for (const x of [-1.6, 1.6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 4, 8), M.ruinPast);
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
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), M.mushroomGlow);
        cap.position.set(x, 0.34 * s, z);
        g.add(cap);
      }
      break;
    }
    case 'crystals': {
      for (let i = 0; i < 6; i++) {
        const h = 0.7 + r() * 1.7;
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14 + r() * 0.12, h, 6), M.fracture);
        s.position.set((r() - 0.5) * 1.3, h / 2 - 0.1, (r() - 0.5) * 0.7);
        s.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.8);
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
      if (!past) g.add(box(1.1, 0.14, 0.5, M.moss, -0.2, 0.08, 0.35));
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
      if (!past) g.add(box(0.9, 0.12, 0.9, M.moss, 0.35, 1.6, 0));
      break;
    }
    case 'lampPost': {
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
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), M.rock);
      rock.scale.set(1.4, 0.8, 1);
      rock.position.y = 0.4;
      rock.rotation.y = r() * 3;
      g.add(rock);
      g.add(box(0.9, 0.1, 0.7, M.moss, 0, 0.98, 0));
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
  return g;
}
