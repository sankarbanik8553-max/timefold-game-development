import * as THREE from 'three';
import { glyphTexture } from '../../environments/glyphs';
import { THORNWOOD } from '../../levels/data/thornwood';
import { rnd, terrain } from '../land';
import type { OpenStory } from '../story';
import { aerinAlong, bough, seedPods } from './forestThings';
import { ThornwoodSim } from './ThornwoodSim';
import { AERIN, CANOPY, EDGE, FALLEN, GAP, GAP_STEPS, GROVE_WALL, KEYSTONE, NEST, PILLARS, POD_BRIDGE, POD_CANOPY, POD_DOOR, ROOT_WALL, SINK, STAIRS, THORNWOOD_LAND, YARD } from './thornwoodLand';

const CYAN = 0x4fe8ff, GOLD = 0xffcf7a;
const item = (id: string) => THORNWOOD.interactables?.find((i) => i.id === id)?.lore;
const lore = new Map<string, { title: string; text: string }>([
  ...(THORNWOOD.collectibles ?? []).map((c) => [c.id, c.lore] as const),
  ['gate', { title: 'The grove gate', text: 'The key-stone answers, and the old door sinks away. The thorns have not grown yet.' }],
  ['aerin', item('recruit-aerin') ?? { title: 'Aerin', text: '' }],
  ['bridge', item('seed-bridge') ?? { title: 'Living Bridge', text: '' }],
  ['door', item('seed-roots') ?? { title: 'Plant Mechanism', text: '' }],
  ['canopy', { title: 'Canopy steps', text: 'Leaves fold into steps, one above the other, up to the place where Aerin once slept.' }],
  ['yard', { title: 'The yard is quiet', text: 'The shadows are gone. The way north is open.' }],
  ['edge', { title: 'The edge of the wood', text: THORNWOOD.outro ?? '' }],
]);

export const THORNWOOD_STORY: OpenStory = {
  plan: THORNWOOD_LAND,
  level: { ...THORNWOOD, bounds: { minX: 0, maxX: -60 }, blocks: [], triggers: [], decor: [], interactables: [], collectibles: [], puzzles: [], doors: [], echoes: [] },
  slot: 'open-ch1-3',
  flags: ['gate', 'aerin', 'bridge', 'door', 'canopy', 'yard', 'edge'],
  places: { 'cp-start': 'The thorn path', 'cp-gate': 'The grove gate', 'cp-grove': 'Aerin’s grove', 'cp-door': 'The root-bound door', 'cp-edge': 'The far side' },
  cast: ['aerin'],
  sim: () => new ThornwoodSim(),

  build(v) {
    const M = v.env.M, { still, now, then } = v, r = rnd(9), P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const bark = (g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, mat: THREE.Material = M.bark) => bough(g, a, b, r0, r1, mat);
    /** Brambles twisted by the Fracture: dark coils with spines. */
    const thorns = (g: THREE.Object3D, x: number, y: number, z: number, wide: number, high: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const R = 0.5 + r() * 0.8, px = x + (r() - 0.5) * wide, py = y + r() * high, pz = z + (r() - 0.5) * 2.4;
        const coil = new THREE.Mesh(new THREE.TorusGeometry(R, 0.08 + r() * 0.09, 6, 16, Math.PI * (1.1 + r() * 0.7)), r() > 0.4 ? M.bark : M.woodDark);
        coil.position.set(px, py, pz); coil.rotation.set(r() * 3, r() * 3, r() * 3); coil.castShadow = true; coil.updateMatrix(); g.add(coil);
        for (let k = 0; k < 4; k++) {
          const a = r() * 3.6, s = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.34, 4), M.woodDark);
          s.position.set(Math.cos(a) * (R + 0.18), Math.sin(a) * (R + 0.18), 0).applyMatrix4(coil.matrix);
          s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P(Math.cos(a), Math.sin(a), 0)).premultiply(coil.quaternion); g.add(s);
        }
      }
    };
    const plate = (g: THREE.Object3D, x: number, y: number, z: number, size: number) => {
      const mat = new THREE.MeshBasicMaterial({ map: glyphTexture('moon'), color: CYAN, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); m.position.set(x, y, z); g.add(m); return { m, mat };
    };
    const door = (z: number) => { const g = new THREE.Group(); v.box(g, M.ruinPast, 0, 2.6, 0, 4.7, 6.8, 0.8); for (const y of [0.6, 4.8]) v.box(g, M.gold, 0, y, 0, 4.7, 0.13, 0.9); g.position.set(0, 0, z); v.land.aetheria.add(g); return g; };
    const posts = (z: number) => { for (const s of [-1, 1]) { v.box(still, M.ruin, s * 3, 2.6, z, 1.4, 7, 2.4); v.box(still, M.gold, s * 3, 5.6, z, 1.55, 0.14, 2.55); } v.box(still, M.ruinPast, 0, 6.5, z, 7.6, 0.9, 2.5); };

    v.box(still, M.ruin, -6, 0.3, 60, 3, 1, 2.2, 0.05);
    for (const [x, z] of [[-9, 64], [8, 62], [-6, 52], [11, 50], [-12, 40], [13, 37], [-14, 20], [12, 18]] as const) thorns(now, x, terrain(x, z), z, 2.6, 1.1, 5);
    // the grove gate and its key-stone; thorns behind the door
    posts(GROVE_WALL.z);
    const gate = door(GROVE_WALL.z + 0.6);
    thorns(now, 0, 0.2, GROVE_WALL.z - 2.2, 5.6, 5, 34);
    v.tube(still, M.ruinPast, KEYSTONE.x, -0.4, KEYSTONE.z, 1.3, 1.2, 0.6, 20); v.tube(still, M.ruin, KEYSTONE.x, 0.1, KEYSTONE.z, 0.62, 0.48, 1.6, 8); v.tube(still, M.gold, KEYSTONE.x, 1.62, KEYSTONE.z, 0.56, 0.5, 0.12, 8);
    const key = plate(v.land.aetheria, KEYSTONE.x, 2.25, KEYSTONE.z, 1.05);
    // Aerin's grove: a ring of old stones, and Aerin
    for (const p of PILLARS) v.pillar(...p);
    const aerin = aerinAlong(v, AERIN);
    const pods = seedPods(v, [['bridge', { x: POD_BRIDGE.x + 3, z: POD_BRIDGE.z }], ['door', POD_DOOR], ['canopy', POD_CANOPY]]);
    // the living bridge: roots braided across the gap
    const bridge = new THREE.Group(), mid = (GAP.south + GAP.north) / 2, half = (GAP.south - GAP.north) / 2 + 1.4;
    for (let k = 0; k < 7; k++) for (let i = 0; i < 12; i++) {
      const at = (j: number) => P(Math.sin(j * 0.9 + k * 0.9) * 1.15, -0.22 + Math.cos(j * 0.9 + k * 0.9) * 0.2, mid + half - (j / 12) * half * 2);
      bark(bridge, at(i), at(i + 1), 0.27, 0.27);
    }
    v.land.aetheria.add(bridge);
    const stepMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const steps = GAP_STEPS.map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.15, 0.3, 28), stepMat); m.position.set(s.x, -0.15, s.z); v.land.aetheria.add(m); return m; });
    // the root-bound door, and the old stairs up to the saddle
    posts(ROOT_WALL.z);
    const bound = door(ROOT_WALL.z);
    for (let k = 0; k < 9; k++) bark(bound, P(-3.2 + r() * 1.4, -0.3, 0.7), P(3.4 - r() * 1.6, 1.5 + k * 0.45, 0.55 + r() * 0.3), 0.24, 0.1);
    STAIRS.forEach((s, i) => { v.box(then, i % 2 ? M.ruin : M.ruinPast, s.x, s.y / 2 - 0.4, s.z, 3.8, s.y + 0.8, 2.1); v.box(then, M.gold, s.x, s.y - 0.05, s.z + 1.06, 3.8, 0.07, 0.05); v.box(now, M.ruin, s.x + (i % 2) * 0.9 - 0.4, terrain(s.x, s.z) - 0.03, s.z, 1.5, 0.18, 1, i); });
    // the yard: broken ring, roots breaking through
    // the canopy way and Aerin's nest
    const canopy = new THREE.Group();
    for (const s of CANOPY) { const leaf = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.9, 0.22, 14), M.grass); leaf.position.set(s.x, s.y - 0.11, s.z); leaf.castShadow = leaf.receiveShadow = true; canopy.add(leaf); bark(canopy, P(s.x + 0.4, terrain(s.x, s.z) - 0.3, s.z), P(s.x, s.y - 0.2, s.z), 0.2, 0.12); }
    v.land.aetheria.add(canopy);
    const nx = NEST.x + 1.9, nz = NEST.z - 1.6;
    bark(still, P(nx, -1, nz), P(nx, 13, nz), 1, 0.6); v.crown(still, nx, 13.4, nz, 5.4);
    for (let k = 0; k < 11; k++) { const a = k * 0.571; bark(still, P(NEST.x + Math.cos(a) * 2.4, NEST.y - 0.2, NEST.z + Math.sin(a) * 2.4), P(NEST.x - Math.cos(a) * 2.4, NEST.y - 0.14, NEST.z - Math.sin(a) * 2.4), 0.16, 0.16); bark(still, P(NEST.x + Math.cos(a) * 2.35, NEST.y - 0.1, NEST.z + Math.sin(a) * 2.35), P(NEST.x + Math.cos(a + 0.571) * 2.35, NEST.y + 0.12, NEST.z + Math.sin(a + 0.571) * 2.35), 0.15, 0.15); }
    // the fallen tree over the sinkhole
    bark(now, P(FALLEN.x, -0.8, FALLEN.z - 1), P(FALLEN.x, -0.62, SINK.south + 4.4), 1.06, 0.86);
    for (let k = 0; k < 8; k++) { const a = k * 0.8; bark(now, P(FALLEN.x, -0.6, FALLEN.z - 0.8), P(FALLEN.x + Math.cos(a) * 2, -0.5 + Math.sin(a) * 2, FALLEN.z - 2 - (k % 3) * 0.4), 0.3, 0.06); }
    bark(then, P(FALLEN.x, -1, FALLEN.z - 1.6), P(FALLEN.x + 0.3, 20, FALLEN.z - 1.3), 1.25, 0.55); v.crown(then, FALLEN.x + 0.3, 19.5, FALLEN.z - 1.3, 6);
    for (const [i, x] of [-13.4, -11.6, -6.4, -4.6].entries()) v.box(still, i % 2 ? M.ruin : M.ruinPast, x, -0.42 + (i % 3) * 0.02, SINK.south + 0.2 + (i % 2) * 0.12, 1.74, 0.9, 1.7);
    // the edge of the wood
    v.tube(still, M.ruinPast, EDGE.x, -0.5, EDGE.z, 2.95, 2.8, 0.8, 40);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.06, 6, 56).rotateX(Math.PI / 2), M.gold); ring.position.set(EDGE.x, 0.31, EDGE.z); still.add(ring);
    const lamp = v.beam(EDGE.x, 0, EDGE.z);
    let last = 0, sunk = [0, 0], grown = [0, 0];

    return (sim, f) => {
      const g = sim as ThornwoodSim, dt = Math.min(0.1, Math.max(0, f.time - last)), beat = f.calm ? 0.5 : 0.5 + Math.sin(f.time * 2.2) * 0.5;
      last = f.time;
      const lit = g.has('gate');
      key.mat.color.setHex(lit ? GOLD : CYAN); key.mat.opacity = lit ? 0.8 : f.past ? 0.4 + beat * 0.3 : 0.14 + f.sight * 0.5; key.m.rotation.y = Math.atan2(g.pos.x - KEYSTONE.x, g.pos.z - KEYSTONE.z);
      sunk = [gate, bound].map((d, i) => { const open = g.has(i ? 'door' : 'gate'), k = Math.min(1, Math.max(0, sunk[i] + (open ? dt / 2.2 : -1))); d.position.y = -k * 7; d.visible = k < 1; return k; });
      grown = [bridge, canopy].map((b, i) => { const k = Math.min(1, Math.max(0, grown[i] + (g.has(i ? 'canopy' : 'bridge') ? dt / 1.2 : -1))); b.visible = k > 0.01; b.position.y = (k - 1) * 3; return k; });
      pods(g, g.has('aerin'), beat);
      stepMat.opacity = f.sight * (0.4 + beat * 0.15); for (const s of steps) s.visible = f.sight > 0.02;
      lamp(GOLD, g.has('yard') && !g.save.done ? 0.4 + beat * 0.2 : 0);

      aerin(g, f, dt, g.has('aerin'));
    };
  },

  brief: {
    why: 'Someone is singing behind the thorns. Find them, and leave this wood together.',
    end: { x: EDGE.x, y: 0, z: EDGE.z }, patience: 5,
    steps: [
      { name: 'The grove gate is open', done: (s) => (s as ThornwoodSim).has('gate') },
      { name: 'Aerin walks with you', done: (s) => (s as ThornwoodSim).has('aerin') },
      { name: 'Over the bramble gap', done: (s) => s.pos.z < GAP.north },
      { name: 'Past the root-bound door', done: (s) => s.pos.z < ROOT_WALL.z - 2 },
      { name: 'The yard is safe', done: (s) => (s as ThornwoodSim).has('yard') },
      { name: 'Over the sinkhole', done: (s) => s.pos.z < SINK.north },
      { name: 'Out of the Thornwood', done: (s) => s.save.done },
    ],
    sparks: [
      { from: [0, 62], to: [5, 56], n: 4 }, { from: [2, 50], to: [0, 42], n: 4, past: true }, { from: [0, 39], to: [0, 30], n: 4 }, { from: [0, 24], to: [0, 19], n: 3 }, { from: [0, 13], to: [0, 3], n: 4, y: 1 },
      { from: [0, -1], to: [-3, -5], n: 3 }, { from: [0, -15], to: [0, -19], n: 2 }, { from: [15, -20], to: [18, -21.4], n: 2 },
      { from: [-3, -38], to: [-8, -43], n: 3 }, { from: [-9, -46], to: [-9, -56], n: 4, y: 1 }, { from: [-7, -61], to: [-2, -68], n: 4 },
    ],
  },

  goal(sim) {
    const g = sim as ThornwoodSim, p = g.pos, past = g.era === 'past', at = (o: { x: number; z: number }) => ({ x: o.x, y: 0, z: o.z });
    const hand = g.target() ? 'use' as const : undefined, turn = (help: string) => ({ press: 'timeShift' as const, help });
    if (g.save.done) return { text: 'Level complete. Look for what is still hidden', at: null };
    if (!g.has('gate')) return { text: 'Open the old grove gate', at: at(KEYSTONE), ...(past ? { press: hand, help: 'Touch the key-stone: {use}' } : turn('The key-stone is whole only long ago: {timeShift}')) };
    if (!g.has('aerin')) {
      if (p.z > GROVE_WALL.z - 4) return { text: past ? 'Go through the gate' : 'Thorns fill the gateway now', at: { x: 0, y: 0, z: GROVE_WALL.z - 5 }, ...(past ? {} : turn('Long ago no thorns grew here: {timeShift}')) };
      return { text: past ? 'The voice sings in the Present' : 'Find whoever is singing', at: at(AERIN), ...(past ? turn('Go back to the voice: {timeShift}') : { press: hand, help: 'Talk to her: {use}' }) };
    }
    if (p.z > GAP.north) return { text: 'Cross the bramble gap', at: g.has('bridge') ? { x: 0, y: 0, z: GAP.north - 2 } : at(POD_BRIDGE), press: g.has('bridge') ? undefined : hand, help: 'Aerin wakes the seed: {use}' };
    if (p.z > ROOT_WALL.z - 2) return { text: 'Get past the root-bound door', at: at(g.has('door') ? { x: 0, z: ROOT_WALL.z - 3 } : POD_DOOR), press: g.has('door') ? undefined : hand, help: 'Aerin moves the roots: {use}' };
    if (!g.has('yard')) {
      const left = g.foes.filter((f) => f.enemy.alive).length;
      if (left) return { text: `Drive back the Shadowlings: ${left} left`, at: null, press: 'attack', help: 'Strike: {attack}. Lock on, then Fold to come out behind one' };
      return { text: past ? 'Shadows wait here in the Present' : 'Cross the root yard', at: at(YARD), ...(past ? turn('Face them: {timeShift}') : {}) };
    }
    if (p.z > SINK.north) return { text: past ? 'The tree is still standing' : 'Cross the sinkhole', at: { x: FALLEN.x, y: 0, z: !past && Math.abs(p.x - FALLEN.x) < 4 ? SINK.north - 2 : SINK.south + 1 }, ...(past ? turn('It has fallen across in the Present: {timeShift}') : {}) };
    return { text: 'Leave the Thornwood', at: at(EDGE) };
  },

  teach(sim, say) {
    const g = sim as ThornwoodSim, p = g.pos, near = (o: { x: number; z: number }, r: number) => Math.hypot(p.x - o.x, p.z - o.z) < r, past = g.era === 'past';
    if (near(START_HINT, 7)) say('voice', 'A voice in the thorns: “Is someone there? Don’t touch the brambles.”', undefined, 6);
    if (!g.has('gate') && !past && near(KEYSTONE, 5)) say('key', 'The key-stone is cracked by time. In its own age it might still answer.', undefined, 6);
    if (g.has('aerin') && !g.has('bridge') && near(POD_BRIDGE, 6)) say('pod', 'A sleeping seed. Aerin can wake it: use the hand button.', 'A sleeping seed. Aerin can wake it: press E.', 6);
    if (g.has('aerin') && !g.has('door') && near({ x: 0, z: ROOT_WALL.z + 5 }, 7)) say('door', 'Roots bind this door. Aerin can move them. Or did the Chronari build a way over?', undefined, 7);
    if (g.foes.some((f) => f.enemy.alive)) say('fight', 'Shadowlings! Tap the blade. When one flares, guard or step aside.', 'Shadowlings! Click or J strikes. When one flares, hold C or step aside.', 7);
    if (past && near({ x: FALLEN.x, z: SINK.south + 3 }, 7)) say('sink', 'The tree beside the sinkhole is still standing. For now.', undefined, 5);
  },

  secrets: { 'relic-lantern': 'secret-nest' },

  said: (id) => lore.get(id) ?? null,
};
const START_HINT = { x: 0, z: 60 };
