import * as THREE from 'three';
import { WAKING_GROVE } from '../../levels/data/wakingGrove';
import { smooth, terrain } from '../land';
import type { OpenStory } from '../story';
import { WakingGroveSim } from './WakingGroveSim';
import { ALTAR, CELLAR, CLIFF, FOLD_STONE, GORGE, GREAT_TREE, OAK, OVERLOOK, RAVINE, RIDGE, RING, ROOT_STEPS, WAKING_GROVE_LAND } from './wakingGroveLand';

const CYAN = 0x4fe8ff;
const lore = new Map<string, { title: string; text: string }>([
  ...(WAKING_GROVE.collectibles ?? []).map((c) => [c.id, c.lore] as const),
  ...(WAKING_GROVE.interactables ?? []).flatMap((i) => (i.id === 'time-core' && i.lore ? [['core', i.lore] as const] : [])),
  ['stone', { title: 'The Fold', text: 'The Core opens like a hand. Far and near are only a crease apart: look at a place, and fold the land until it touches you.' }],
  ['overlook', { title: 'The Overlook', text: WAKING_GROVE.outro ?? '' }],
]);

export const WAKING_GROVE_STORY: OpenStory = {
  plan: WAKING_GROVE_LAND,
  level: { ...WAKING_GROVE, bounds: { minX: 0, maxX: -60 }, blocks: [], triggers: [], decor: [], interactables: [], collectibles: [] },
  slot: 'open-ch1-1',
  flags: ['core', 'stone', 'overlook'],
  places: { 'cp-start': 'The clearing', 'cp-altar': 'The altar', 'cp-hollow': 'The gorge', 'cp-oak': 'The oak yard', 'cp-cliff': 'The cliff path' },
  sim: () => new WakingGroveSim(),

  build(v) {
    const M = v.env.M, { still, now, then } = v, top = CLIFF.top;
    // the clearing: two old steps
    v.box(still, M.ruin, 7, 0.4, 58, 2.8, 1, 2.4, 0.03); v.box(still, M.ruinPast, 9.8, 0.75, 57.4, 2.6, 1.9, 2.4, -0.04);
    // the altar in its ring of pillars
    RING.forEach((p) => v.pillar(p.x, p.z, 0.55, p.h + 0.4, 5.6));
    v.tube(still, M.ruinPast, ALTAR.x, -0.5, ALTAR.z, 2.75, 2.6, 0.8, 40);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.06, 6, 56).rotateX(Math.PI / 2), M.gold);
    rim.position.set(ALTAR.x, 0.31, ALTAR.z); still.add(rim);
    v.tube(still, M.ruin, ALTAR.x, 0.25, ALTAR.z, 0.7, 0.5, 0.85, 8); v.tube(still, M.gold, ALTAR.x, 1.08, ALTAR.z, 0.62, 0.58, 0.12, 8);
    const core = v.orb(v.land.aetheria, { x: ALTAR.x, y: 1.75, z: ALTAR.z }, 0.26, CYAN);
    // the passage through the ridge: an arch, and long after it the rockfall
    for (const s of [-1, 1]) { v.box(still, M.ruin, s * 3.1, 2.6, RIDGE.z, 1.3, 6.4, 2.2); v.box(still, M.gold, s * 3.1, 5.7, RIDGE.z, 1.45, 0.14, 2.35); }
    v.box(then, M.ruinPast, 0, 6.3, RIDGE.z, 7.8, 0.9, 2.3); v.box(then, M.gold, 0, 5.85, RIDGE.z, 7.2, 0.1, 2.4);
    const fall: [number, number, number, number][] = [[-1.3, 0.2, 14, 3.4], [1.4, 0.1, 13.6, 3.6], [0, 1.6, 12.8, 3.8], [-1.4, 2.6, 12.4, 3], [1.5, 2.8, 12.9, 3.2], [0, 4, 13, 3.2], [-0.8, -0.2, 15.6, 2.2], [1.9, -0.2, 15.3, 2], [0.4, -0.2, 10.6, 2.6], [-1.9, 0, 11, 2.4]];
    fall.forEach(([x, y, z, s], i) => v.rock(now, i, x, y, z, s, i * 1.7));
    // the great tree: upright in the Past, across the gorge in the Present
    const bark = (g: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, r0: number, r1: number) => {
      const d = to.clone().sub(from), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 18, 14), M.bark);
      m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.castShadow = m.receiveShadow = true; g.add(m); return m;
    };
    const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), tx = GREAT_TREE.x, tz = GREAT_TREE.z;
    bark(now, P(tx, -0.8, tz - 2.4), P(tx, -0.62, GORGE.south + 5), 1.06, 0.86);
    for (let k = 0; k < 9; k++) { const a = k * 0.7; bark(now, P(tx, -0.6, tz - 2.2), P(tx + Math.cos(a) * 2, -0.5 + Math.sin(a) * 2, tz - 3.3 - (k % 3) * 0.4), 0.3, 0.06); }
    bark(then, P(tx, -1, tz - 1.6), P(tx + 0.4, 22, tz - 1.2), 1.3, 0.55);
    for (let k = 0; k < 7; k++) { const a = k * 0.9; bark(then, P(tx, 1, tz - 1.6), P(tx + Math.cos(a) * 2.6, terrain(tx + Math.cos(a) * 2.6, tz - 1.6 + Math.sin(a) * 2.6) - 0.4, tz - 1.6 + Math.sin(a) * 2.6), 0.5, 0.18); }
    v.crown(then, tx + 0.4, 21, tz - 1.2, 6.5);
    // the oak whose roots lifted the stones
    const ox = OAK.x + 3.4, oz = CLIFF.z + 7;
    bark(still, P(ox, -1, oz), P(ox - 0.5, 9, oz + 0.4), 1.25, 0.8); v.crown(still, ox - 0.5, 9.6, oz + 0.4, 5.4);
    ROOT_STEPS.forEach((s, i) => {
      v.box(now, i % 2 ? M.ruin : M.ruinPast, s.x, s.y - 0.4, s.z, 3, 0.8, 2.3, (i - 1.5) * 0.05); v.box(now, M.rock, s.x, (s.y - 1.8) / 2, s.z, 2.5, s.y, 1.9, i * 0.1);
      bark(now, P(ox, 0.4, oz), P(s.x + 1.2, s.y - 0.5, s.z), 0.42, 0.16);
      v.box(then, M.ruinPast, s.x, terrain(s.x, s.z) - 0.02, s.z, 2.6, 0.12, 2, i * 0.3);
    });
    // the cellar under its brambles
    const c = CELLAR;
    v.box(still, M.ruin, c.x, 1, c.z - c.hz, c.hx * 2 + 0.6, 4, 0.6); v.box(still, M.ruin, c.x, 1, c.z + c.hz, c.hx * 2 + 0.6, 4, 0.6); v.box(still, M.ruin, c.x - c.hx, 1, c.z, 0.6, 4, c.hz * 2);
    for (const s of [-1, 1]) v.box(still, M.ruin, c.x + c.hx, 1, c.z + s * 2, 0.6, 4, 1.8);
    v.box(still, M.ruinPast, c.x, 3.15, c.z, c.hx * 2 + 1, 0.5, c.hz * 2 + 1); v.box(still, M.gold, c.x + c.hx + 0.32, 2.75, c.z, 0.08, 0.16, 2.6);
    for (let k = 0; k < 5; k++) v.tube(still, M.dirt, c.x - 2.5, -0.1, c.z - 1.9 + k * 0.92, 0.24, 0.13, 0.65, 10);
    ([[1.2, 0, 0, 2.6], [0.9, 1.1, 0.5, 2], [1, 1, -0.7, 2], [2.1, 0, 1, 1.6], [2.3, 0, -0.8, 1.5]] as const).forEach(([x, y, z, s], i) => v.rock(now, i, c.x + c.hx + x, y - 0.2, c.z + z, s, i * 2));
    // the fold stone: a slab with a crease of light down its middle
    v.tube(still, M.ruinPast, FOLD_STONE.x, top - 0.3, FOLD_STONE.z, 1.1, 0.95, 0.5, 8);
    for (const s of [-1, 1]) v.box(still, M.ruin, FOLD_STONE.x + s * 0.34, top + 1.4, FOLD_STONE.z, 0.6, 2.6, 0.42, s * 0.28);
    const crease = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.3, 0.2), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    crease.position.set(FOLD_STONE.x, top + 1.45, FOLD_STONE.z + 0.12); v.land.aetheria.add(crease);
    // the walkway: whole in the Past, two stumps now
    const mid = (RAVINE.south + RAVINE.north) / 2, len = RAVINE.south - RAVINE.north + 2.4;
    for (let i = 0; i < 12; i++) { const z = mid - len / 2 + (i + 0.5) * (len / 12); v.box(then, i % 2 ? M.ruinPast : M.ruin, 6, top - 0.2, z, 3, 0.5, len / 12 - 0.03); for (const s of [-1, 1]) v.box(then, M.ruinPast, 6 + s * 1.45, top + 0.3, z, 0.2, 0.6, len / 12 - 0.1); }
    for (const s of [-1, 1]) for (const z of [RAVINE.south - 3, RAVINE.north + 3]) v.box(then, M.ruin, 6 + s, top - 3, z, 0.6, 5.4, 0.8);
    for (const [z, s] of [[RAVINE.south - 0.4, 1], [RAVINE.north + 0.4, -1]] as const) { v.box(now, M.ruin, 6, top - 0.2, z, 3, 0.5, 2.3); v.box(now, M.ruinPast, 5.4, top - 0.25, z - s * 1.4, 1.2, 0.45, 0.9, 0.2); for (const k of [-1, 1]) v.pillar(6 + k * 1.9, z + s * 1.5, 0.3, k > 0 ? 2.4 : 1.2, 2.4); }
    // the overlook
    v.tube(still, M.ruinPast, OVERLOOK.x, top - 0.5, OVERLOOK.z, 2.95, 2.8, 0.8, 40);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.06, 6, 56).rotateX(Math.PI / 2), M.gold); ring.position.set(OVERLOOK.x, top + 0.31, OVERLOOK.z); still.add(ring);
    for (const a of [2.3, 3.14, 3.98]) v.pillar(OVERLOOK.x + Math.sin(a) * 4.6, OVERLOOK.z + Math.cos(a) * 4.6, 0.45, a === 3.14 ? 5 : 3.2, 5);
    const lamp = v.beam(OVERLOOK.x, top, OVERLOOK.z), pulse = v.beam(ALTAR.x, 1, ALTAR.z);

    return (sim, f) => {
      const g = sim as WakingGroveSim, beat = f.calm ? 0.5 : 0.5 + Math.sin(f.time * 2.2) * 0.5, d = Math.hypot(sim.pos.x - ALTAR.x, sim.pos.z - ALTAR.z);
      core.visible = !g.has('core');
      pulse(CYAN, g.has('core') ? 0 : (0.3 + beat * 0.3) * smooth(4, 14, d));
      (crease.material as THREE.MeshBasicMaterial).opacity = g.has('stone') ? 0.18 : 0.35 + beat * 0.35;
      lamp(0xffcf7a, g.has('stone') && !sim.save.done ? 0.4 + beat * 0.2 : 0);
    };
  },

  brief: {
    why: 'A light called Aaron into this forest. Follow it, and learn what it can do.',
    end: { x: OVERLOOK.x, y: CLIFF.top, z: OVERLOOK.z }, patience: 1,
    steps: [
      { name: 'The Time Core is yours', done: (s) => (s as WakingGroveSim).has('core') },
      { name: 'Past the rockfall', done: (s) => s.pos.z < RIDGE.z - 2 },
      { name: 'Over the gorge', done: (s) => s.pos.z < GORGE.north },
      { name: 'Up the cliff', done: (s) => s.pos.z < CLIFF.z + 0.5 && s.pos.y > CLIFF.top - 1.5 },
      { name: 'The Fold is yours', done: (s) => (s as WakingGroveSim).has('stone') || s.pos.z < RAVINE.north },
      { name: 'Across the ravine', done: (s) => s.pos.z < RAVINE.north },
      { name: 'The overlook', done: (s) => s.save.done },
    ],
    sparks: [
      { from: [0, 56], to: [0, 37], n: 6 }, { from: [0, 21], to: [0, 9], n: 5, past: true }, { from: [-5, 5], to: [-12, 4], n: 3 }, { from: [-14, 0], to: [-14, -10], n: 5 },
      { from: [-9, -15], to: [8, -22], n: 6 }, ...ROOT_STEPS.map((s) => ({ from: [s.x, s.z] as const, to: [s.x, s.z] as const, n: 1 })), { from: [8, -35], to: [2, -39], n: 3 },
      { from: [6, -49], to: [6, -58], n: 4, past: true }, { from: [0, -62], to: [0, -67], n: 3 },
    ],
  },

  goal(sim) {
    const g = sim as WakingGroveSim, p = g.pos, past = g.era === 'past';
    if (g.save.done) return { text: 'Level complete. Look for what is still hidden', at: null };
    if (!g.has('core')) return { text: 'Find the source of the light', at: { x: ALTAR.x, y: 1, z: ALTAR.z }, press: g.target() ? 'use' : undefined, help: 'Take it: {use}' };
    if (p.y > CLIFF.top - 1.5 && p.z < CLIFF.z + 0.5) {
      if (!g.has('stone') && p.z > RAVINE.south) return { text: 'Touch the folded stone', at: { x: FOLD_STONE.x, y: CLIFF.top, z: FOLD_STONE.z }, press: g.target() ? 'use' : undefined, help: 'Touch it: {use}' };
      if (p.z > RAVINE.north) return { text: 'Cross the ravine', at: { x: 0, y: CLIFF.top, z: RAVINE.north - 3 }, ...(g.fold?.closed ? {} : { press: 'fold', help: g.aim ? 'Bring the far side here: {fold}' : 'Look at the far side, then {fold}' }) };
      return { text: 'Reach the overlook', at: { x: OVERLOOK.x, y: CLIFF.top, z: OVERLOOK.z } };
    }
    if (p.z > RIDGE.z - 2) return { text: past ? 'Go through the old archway' : 'Find a way past the rockfall', at: { x: 0, y: 1, z: RIDGE.z - 3 }, ...(past ? {} : { press: 'timeShift', help: 'Go back to when it was open: {timeShift}' }) };
    if (p.z > GORGE.north) return { text: past ? 'The gorge is open. What will time bring?' : 'Cross on the fallen tree', at: { x: GREAT_TREE.x, y: 0, z: p.x < GREAT_TREE.x + 4 && !past ? GORGE.north - 2 : GORGE.south + 1 }, ...(past ? { press: 'timeShift', help: 'A tree lies here in the Present: {timeShift}' } : {}) };
    return { text: past ? 'The cliff is too high in this age' : 'Climb the stones the roots have lifted', at: { x: ROOT_STEPS[0].x, y: 1, z: ROOT_STEPS[0].z + 2 }, ...(past ? { press: 'timeShift', help: 'Steps have grown here in the Present: {timeShift}' } : { press: 'jump', help: 'Up from stone to stone: {jump}' }) };
  },

  teach(sim, say) {
    const g = sim as WakingGroveSim, p = g.pos, near = (x: number, z: number, r: number) => Math.hypot(p.x - x, p.z - z) < r;
    say('look', 'Move with the left thumb. Drag on the right to look any way.', 'WASD to move. Click once, then move the mouse to look any way.', 7);
    if (near(8, 58, 6)) say('jump', 'Old steps. Try a jump.', 'Old steps. Space jumps, Shift runs.', 5);
    if (!g.has('core') && near(ALTAR.x, ALTAR.z, 7)) say('altar', 'Something glows on the altar. Take it with the hand button.', 'Something glows on the altar. Press E to take it.', 6);
    if (g.has('core') && g.era === 'present' && near(0, RIDGE.z + 4, 7)) say('fall', 'A rockfall. Long ago the archway was open: try Time Shift.', 'A rockfall. Long ago the archway was open: press T.', 7);
    if (g.era === 'past' && p.z < GORGE.south + 7 && p.z > GORGE.south - 1) say('gorge', 'Too wide to jump. Centuries from now a great tree will lie here…', undefined, 7);
    if (g.era === 'past' && near(CELLAR.x + 6, CELLAR.z, 7)) say('cellar', 'Cool air drifts from under the stones.', undefined, 5);
    if (p.y > CLIFF.top - 1 && near(6, RAVINE.south + 1, 6)) say('ravine', 'The walkway has fallen. Was it whole long ago? Or fold the far side to you.', undefined, 8);
    if (g.has('stone') && g.aim) say('fold', 'See the ring of light far off? Press Fold: that place comes to you.', 'See the ring of light far off? Press F: that place comes to you.', 7);
    if (g.fold?.closed) say('step', 'The two places touch. Step over the shining line.', undefined, 5);
  },

  secrets: { 'relic-seed-jar': 'secret-cellar' },

  said: (id) => lore.get(id) ?? null,
};
