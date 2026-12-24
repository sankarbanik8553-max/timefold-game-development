import * as THREE from 'three';
import { CharacterModel } from '../../characters/CharacterModel';
import type { OpenSim } from '../OpenSim';
import type { OpenView } from '../OpenView';
import { groundAt, terrain } from '../land';
import type { StoryFrame } from '../story';

/** Shared by Levels 3 and 4: roots, sleeping seeds, and Aerin walking along. */

export const LEAF = 0x8fe08a;

/** A root, branch or trunk from one point to another. */
export function bough(g: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number, mat: THREE.Material): THREE.Mesh {
  const d = to.clone().sub(from), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 9, 6), mat);
  m.position.copy(from).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}

/** Seeds only Aerin can wake. Each is named after the flag it sets. */
export function seedPods<F extends string>(v: OpenView, list: readonly (readonly [F, { x: number; z: number }])[]) {
  const pods = list.map(([k, { x, z }]) => {
    const y = terrain(x, z), mat = new THREE.MeshStandardMaterial({ color: 0x6d8f4e, emissive: LEAF, emissiveIntensity: 0.2, roughness: 0.6 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05; bough(v.still, new THREE.Vector3(x, y + 0.1, z), new THREE.Vector3(x + Math.cos(a) * 1.1, y - 0.1, z + Math.sin(a) * 1.1), 0.16, 0.05, v.env.M.bark); }
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14).scale(1, 1.25, 1), mat);
    m.position.set(x, y + 0.6, z); m.castShadow = true;
    v.land.aetheria.add(m);
    return { k, m, mat };
  });
  return (sim: { has(f: F): boolean }, ready: boolean, beat: number): void => {
    for (const p of pods) { const done = sim.has(p.k); p.mat.emissiveIntensity = done ? 0.75 : ready ? 0.25 + beat * 0.35 : 0.08; p.m.scale.set(1, done ? 0.7 : 1, 1); }
  };
}

/** Aerin a few steps behind Aaron. With `waits` she stands there (in the Present) until she has joined. */
export function aerinAlong(v: OpenView, waits?: { x: number; z: number }) {
  const model = new CharacterModel('aerin'), at = { x: waits?.x ?? 0, y: 0, z: waits?.z ?? 0, yaw: 0, set: false };
  v.scene.add(model.root);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LEAF, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(at.x, 0.06, at.z);
  v.land.aetheria.add(halo);
  return (g: OpenSim, f: StoryFrame, dt: number, joined = true): void => {
    const dx = g.pos.x - at.x, dz = g.pos.z - at.z, d = Math.hypot(dx, dz);
    let speed = 0;
    halo.visible = !joined;
    if (!joined && waits) { at.x = waits.x; at.z = waits.z; at.y = groundAt('aetheria', at.x, at.z, 2); }
    else if (!at.set || d > 14 || Math.abs(g.pos.y - at.y) > 3) {
      // too far, or something in the way: she is there again once he stands still on solid ground
      if (g.grounded) {
        const x = g.pos.x - g.fx * 1.8 + g.fz * 1.1, z = g.pos.z - g.fz * 1.8 - g.fx * 1.1, y = groundAt('aetheria', x, z, g.pos.y + 0.6), beside = Math.abs(y - g.pos.y) < 0.8;
        at.x = beside ? x : g.pos.x; at.z = beside ? z : g.pos.z; at.y = beside ? y : g.pos.y; at.set = true;
      }
    } else if (d > 2.6) {
      speed = Math.min(8, (d - 2.2) * 3.2);
      const x = at.x + (dx / d) * speed * dt, z = at.z + (dz / d) * speed * dt, y = groundAt('aetheria', x, z, at.y + 0.6);
      // she never walks into a chasm: she catches up once Aaron is over
      if (y > at.y - 1.2) { at.x = x; at.z = z; at.y = y; } else speed = 0;
    }
    if (!joined) at.set = false;
    if (d > 0.4) { const want = Math.atan2(dx, dz); at.yaw += Math.atan2(Math.sin(want - at.yaw), Math.cos(want - at.yaw)) * Math.min(1, dt * 7); }
    model.root.visible = (joined || !f.past) && g.world === 'aetheria';
    model.root.position.set(at.x, at.y + 0.82, at.z);
    model.setFacing(1);
    model.root.rotation.y = at.yaw - Math.PI / 2;
    model.animate(dt, { speed, grounded: true, vy: 0 });
  };
}
