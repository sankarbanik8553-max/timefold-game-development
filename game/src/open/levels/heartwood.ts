import * as THREE from 'three';
import { scenery, type ScanModel } from '../../environments/scenery';
import { glyphTexture } from '../../environments/glyphs';
import { HEARTWOOD } from '../../levels/data/heartwood';
import { rnd, terrain } from '../land';
import type { OpenSim } from '../OpenSim';
import type { OpenStory } from '../story';
import { aerinAlong, bough, seedPods } from './forestThings';
import { HeartwoodSim } from './HeartwoodSim';
import { ANCHOR_B, ANCHOR_C, EDGE, HEART, HEARTWOOD_LAND, HEART_WALL, MOON_BRIDGE, MOON_ISLE, NOW_STONES, PAST_STONES, PILLARS, POD_MOON, POD_STAR, POD_SUN, RIFT, ROOTS, STAR_STEPS, STAR_WALL, START, SUN_ROCK, THORNS, SUN_STAIRS, SUN_VINES, type Root } from './heartwoodLand';

const CYAN = 0x4fe8ff, GOLD = 0xffcf7a, TEAL = 0x7be6c4;
const item = (id: string) => HEARTWOOD.interactables?.find((i) => i.id === id)?.lore;
const lore = new Map<string, { title: string; text: string }>([
  ...(HEARTWOOD.collectibles ?? []).map((c) => [c.id, c.lore] as const),
  ['pod-sun', { title: 'Vine steps', text: 'Vines climb the rock and hold still, one step above the other.' }],
  ['pod-moon', item('seed-moon') ?? { title: 'Living Bridge', text: '' }],
  ['pod-star', item('seed-star') ?? { title: 'Plant Mechanism', text: '' }],
  ['roots', { title: 'The roots wake', text: 'Sun, Moon, Star. Light runs down into the ground, and the door to the Heartwood opens.' }],
  ['heart', item('heart-mural') ?? { title: 'The Heart of the Forest', text: '' }],
  ['thorns', { title: 'The path is clear', text: 'The brambles fall to dust. Beyond them the forest ends.' }],
  ['edge', { title: HEARTWOOD.chapterEnding?.title ?? '', text: HEARTWOOD.chapterEnding?.text ?? '' }],
]);

const lit = (s: OpenSim) => (s as HeartwoodSim).has('roots') ? 3 : (s as HeartwoodSim).roots.lit.length;
export const HEARTWOOD_STORY: OpenStory = {
  plan: HEARTWOOD_LAND,
  level: { ...HEARTWOOD, bounds: { minX: 0, maxX: -60 }, blocks: [], unstables: [], movers: [], triggers: [], decor: [], interactables: [], collectibles: [], puzzles: [], doors: [], echoes: [] },
  slot: 'open-ch1-4',
  flags: ['pod-sun', 'pod-moon', 'pod-star', 'roots', 'heart', 'thorns', 'edge'],
  places: { 'cp-start': 'The last glade', 'cp-sun': 'The Sun rock', 'cp-moon': 'The Moon pit', 'cp-heart': 'The Heartwood', 'cp-ward': 'The Fracture Rift', 'cp-edge': 'The forest’s edge' },
  cast: ['aerin'],
  sim: () => new HeartwoodSim(),

  build(v) {
    const M = v.env.M, { still, now, then } = v, r = rnd(17), P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const glow = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

    // three root-stones, each with its sign, and the marks Echo Sight reads over them
    const stones = (Object.keys(ROOTS) as Root[]).map((g) => {
      const p = ROOTS[g];
      v.tube(still, M.ruinPast, p.x, p.y - 0.4, p.z, 1.5, 1.4, 0.65, 24); v.tube(still, M.ruin, p.x, p.y + 0.2, p.z, 0.56, 0.42, 1.5, 9); v.tube(still, M.gold, p.x, p.y + 1.66, p.z, 0.5, 0.45, 0.1, 9);
      const mat = glow(CYAN, 0.4); mat.map = glyphTexture(g);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat); sign.position.set(p.x, p.y + 2.4, p.z);
      const marks = new THREE.Group(), dot = glow(GOLD, 0);
      for (let i = 0; i < p.marks; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), dot); m.position.x = (i - (p.marks - 1) / 2) * 0.42; marks.add(m); }
      marks.position.set(p.x, p.y + 3.35, p.z);
      // the root itself runs into the ground
      const vein = new THREE.MeshStandardMaterial({ color: 0x5b4a36, roughness: 0.9, emissive: TEAL, emissiveIntensity: 0 });
      for (let i = 0; i < 5; i++) { const a = i * 1.256 + 0.4; bough(v.land.aetheria, P(p.x + Math.cos(a) * 0.4, p.y + 0.35, p.z + Math.sin(a) * 0.4), P(p.x + Math.cos(a) * 2.5, p.y - 0.12, p.z + Math.sin(a) * 2.5), 0.22, 0.09, vein); }
      v.land.aetheria.add(sign, marks);
      return { g, sign, mat, marks, dot, vein };
    });

    // the Sun rock: old blocks, a hollow with offerings, the rockfall that closed it
    {
      const { x, z, half: h, top } = SUN_ROCK;
      v.box(still, M.ruin, x, 1, z - h + 0.4, h * 2, 4, 0.8); for (const s of [-1, 1]) { v.box(still, M.ruin, x + s * (h - 0.4), 1, z, 0.8, 4, h * 2); v.box(still, M.ruin, x + s * 3.1, 1, z + h - 0.4, 3.8, 4, 0.8); }
      v.box(still, M.ruin, x, (3 + top) / 2, z, h * 2, top - 3, h * 2); v.box(still, M.ruinPast, x, top - 0.12, z, h * 2 + 0.25, 0.22, h * 2 + 0.25);
      for (let i = 0; i < 7; i++) v.box(now, M.ruin, x - 1.2 + r() * 2.4, 0.3 + r() * 1.7, z + h + 0.5 + r() * 0.5, 1.2 + r() * 0.7, 0.9 + r() * 0.6, 1.1, i);
      v.tube(still, M.ruinPast, x, -0.2, z - 2.4, 0.9, 0.8, 0.6, 14); v.tube(still, M.gold, x, 0.36, z - 2.4, 0.72, 0.7, 0.06, 20);
    }
    SUN_STAIRS.forEach((s, i) => { v.box(then, i % 2 ? M.ruin : M.ruinPast, s.x, s.y / 2 - 0.4, s.z, 2.3, s.y + 0.8, 2.3); v.box(then, M.gold, s.x, s.y - 0.05, s.z + 1.16, 2.3, 0.07, 0.05); v.box(now, M.ruin, s.x + 0.3, terrain(s.x, s.z), s.z, 1.3, 0.3, 1, i); });
    const vines = new THREE.Group();
    for (const s of SUN_VINES) { const leaf = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.22, 14), M.grass); leaf.position.set(s.x, s.y - 0.11, s.z); leaf.castShadow = leaf.receiveShadow = true; vines.add(leaf); bough(vines, P(s.x - 0.3, terrain(s.x, s.z) - 0.3, s.z), P(s.x, s.y - 0.2, s.z), 0.2, 0.12, M.bark); }

    // the Moon pit: a fallen log now, or roots braided by Aerin
    const west = MOON_ISLE.x - MOON_ISLE.moat - 1.6, east = MOON_ISLE.x - MOON_ISLE.r + 2;
    bough(now, P(west - 1, -0.7, 35), P(east + 0.6, -0.6, 35), 0.95, 0.78, M.bark);
    for (let i = 0; i < 5; i++) { const a = i * 1.25; bough(now, P(west - 0.8, -0.6, 35), P(west - 2.4, -0.6 + Math.sin(a) * 1.7, 35 + Math.cos(a) * 1.7), 0.28, 0.06, M.bark); }
    const bridge = new THREE.Group(), from = MOON_BRIDGE[0].x - 0.8, to = MOON_BRIDGE[MOON_BRIDGE.length - 1].x + 0.8;
    for (let k = 0; k < 7; k++) for (let i = 0; i < 10; i++) {
      const at = (j: number) => P(from + (j / 10) * (to - from), -0.18 + Math.cos(j * 0.9 + k * 0.9) * 0.18, 40 + Math.sin(j * 0.9 + k * 0.9) * 1.05);
      bough(bridge, at(i), at(i + 1), 0.25, 0.25, M.bark);
    }

    // the two doors
    const doors = ([[STAR_WALL.z, true], [HEART_WALL.z, false]] as const).map(([z, bound]) => {
      for (const s of [-1, 1]) { v.box(still, M.ruin, s * 3, 2.6, z, 1.4, 7, 2.4); v.box(still, M.gold, s * 3, 5.6, z, 1.55, 0.14, 2.55); }
      v.box(still, M.ruinPast, 0, 6.5, z, 7.6, 0.9, 2.5);
      const g = new THREE.Group(); v.box(g, M.ruinPast, 0, 2.6, 0, 4.7, 6.8, 0.8); for (const y of [0.6, 4.8]) v.box(g, M.gold, 0, y, 0, 4.7, 0.13, 0.9);
      if (bound) for (let k = 0; k < 9; k++) bough(g, P(-3.2 + r() * 1.4, -0.3, 0.7), P(3.4 - r() * 1.6, 1.5 + k * 0.45, 0.55 + r() * 0.3), 0.24, 0.1, M.bark);
      g.position.set(0, 0, z); v.land.aetheria.add(g); return g;
    });
    const echo = glow(CYAN, 0), steps = STAR_STEPS.map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.1, 0.3, 28), echo); m.position.set(s.x, s.y - 0.15, s.z); return m; });
    v.land.aetheria.add(vines, bridge, ...steps);
    for (const p of PILLARS) v.pillar(...p);

    // the Heartwood: a trunk like a tower, great roots, light under the bark
    const bark = new THREE.MeshStandardMaterial({ color: 0x6b5842, roughness: 0.92, emissive: TEAL, emissiveIntensity: 0 });
    bough(still, P(HEART.x, -1.5, HEART.z), P(HEART.x + 0.5, 24, HEART.z), HEART.r + 0.1, 1.3, M.bark);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + 0.2, R = HEART.r - 0.3;
      bough(still, P(HEART.x + Math.cos(a) * R, 2.2 + (k % 3) * 0.5, HEART.z + Math.sin(a) * R), P(HEART.x + Math.cos(a) * (R + 2.8), -0.5, HEART.z + Math.sin(a) * (R + 2.8)), 0.75, 0.3, M.bark);
      bough(v.land.aetheria, P(HEART.x + Math.cos(a + 0.35) * (HEART.r + 0.02), 0, HEART.z + Math.sin(a + 0.35) * (HEART.r + 0.02)), P(HEART.x + 0.25 + Math.cos(a + 0.5) * 1.95, 11, HEART.z + Math.sin(a + 0.5) * 1.95), 0.05, 0.02, bark);
      const b = P(HEART.x + 0.4, 17 + (k % 4) * 1.6, HEART.z), e = P(HEART.x + Math.cos(a) * 7.5, 21 + (k % 3) * 2, HEART.z + Math.sin(a) * 7.5);
      bough(still, b, e, 0.55, 0.2, M.bark); v.crown(still, e.x, e.y + 0.4, e.z, 4.2);
    }
    v.crown(still, HEART.x + 0.5, 26, HEART.z, 7);

    // the Fracture Rift
    const stone = (x: number, z: number, R: number, deep: number, root: THREE.Object3D, mat: THREE.Material) => { v.tube(root, mat, x, -deep, z, R * 0.45, R, deep, 11); v.tube(root, M.gold, x, -0.12, z, R * 0.99, R * 0.99, 0.06, 28); };
    for (const s of PAST_STONES) stone(s.x, s.z, 1.15, 1.3, then, M.ruinPast);
    for (const s of NOW_STONES) stone(s.x, s.z, 1.2, 1.5, now, M.ruin);
    stone(ANCHOR_B.x, ANCHOR_B.z, ANCHOR_B.r, 4, still, M.ruin); stone(ANCHOR_C.x, ANCHOR_C.z, ANCHOR_C.r, 4, still, M.ruin);
    // worn kerbs where the path breaks off
    for (const [z, s] of [[RIFT.south, 1], [RIFT.north, -1]] as const) for (let i = 0; i < 5; i++) v.box(still, i % 2 ? M.ruin : M.ruinPast, -3.6 + i * 1.8, -0.42 + (i % 3) * 0.02, z + s * (0.15 + (i * 7 % 3) * 0.12), 1.74, 0.9, 1.7);
    // the ward stands only in the Past, the crystal only now
    const ward = glow(GOLD, 0.3), wall = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), ward); wall.position.set(0, 3.4, ANCHOR_B.z - 1.9); then.add(wall);
    for (const s of [-1, 1]) { v.box(then, M.ruinPast, s * 3.5, 3, ANCHOR_B.z - 1.9, 0.5, 8, 0.6); v.box(then, M.gold, s * 3.5, 6.6, ANCHOR_B.z - 1.9, 0.6, 0.16, 0.7); }
    const shard = new THREE.MeshPhysicalMaterial({ color: 0x566f7a, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.93, emissive: 0x0d2f3c, emissiveIntensity: 0.25, clearcoat: 1, flatShading: true });
    for (let i = 0; i < 24; i++) {
      const x = -6.6 + i * 0.57 + r() * 0.3, high = 4.6 + r() * 3.6, m = new THREE.Mesh(new THREE.CylinderGeometry(0.1 + r() * 0.14, 0.42 + r() * 0.4, high, 5 + (i % 3)), shard);
      m.position.set(x, high / 2 - 1.2, RIFT.north - 0.3 + (r() - 0.5) * 0.9); m.rotation.set((r() - 0.5) * 0.35, r() * 3, (r() - 0.5) * 0.4); m.castShadow = true; now.add(m);
    }
    // pieces torn loose, hanging over the drop
    const loose = Array.from({ length: 14 }, (_, i) => { const scan = scenery()?.model(`rock${i % 4}` as ScanModel), size = 0.7 + r() * 1.3, m = new THREE.Mesh(scan?.geo ?? new THREE.DodecahedronGeometry(0.5, 1), scan?.mat ?? M.rock); m.geometry.computeBoundingSphere(); m.scale.setScalar(size / (m.geometry.boundingSphere!.radius * 2)); m.position.set((i % 2 ? 1 : -1) * (5 + r() * 13), -3 + r() * 9, RIFT.south - 3 - r() * 16); m.rotation.set(r() * 6, r() * 6, 0); m.castShadow = true; now.add(m); return { m, y: m.position.y, k: r() * 6 }; });

    // the forest's edge
    v.tube(still, M.ruinPast, EDGE.x, -0.5, EDGE.z, 2.95, 2.8, 0.8, 40);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.06, 6, 56).rotateX(Math.PI / 2), M.gold); ring.position.set(EDGE.x, 0.31, EDGE.z); still.add(ring);
    const lamp = v.beam(EDGE.x, 0, EDGE.z), pods = seedPods(v, [['pod-sun', POD_SUN], ['pod-moon', POD_MOON], ['pod-star', POD_STAR]]), aerin = aerinAlong(v);
    const sunk = [0, 0], grown = [0, 0];
    let last = 0;

    return (sim, f) => {
      const g = sim as HeartwoodSim, dt = Math.min(0.1, Math.max(0, f.time - last)), beat = f.calm ? 0.5 : 0.5 + Math.sin(f.time * 2.2) * 0.5;
      last = f.time;
      for (const s of stones) {
        const on = g.roots.solved || g.roots.isLit(s.g), dead = s.g === 'moon' && !f.past, p = ROOTS[s.g];
        s.mat.color.setHex(on ? GOLD : CYAN); s.mat.opacity = on ? 0.8 : dead ? 0.1 + f.sight * 0.4 : 0.35 + beat * 0.25;
        s.vein.emissiveIntensity += ((on ? 0.3 : 0) - s.vein.emissiveIntensity) * Math.min(1, dt * 2);
        s.sign.rotation.y = s.marks.rotation.y = Math.atan2(g.pos.x - p.x, g.pos.z - p.z);
        s.dot.opacity = f.sight * 0.9; s.marks.visible = f.sight > 0.02;
      }
      (['pod-star', 'roots'] as const).forEach((k, i) => { sunk[i] = Math.min(1, Math.max(0, sunk[i] + (g.has(k) ? dt / 2.2 : -1))); doors[i].position.y = -sunk[i] * 7; doors[i].visible = sunk[i] < 1; });
      ([['pod-sun', vines], ['pod-moon', bridge]] as const).forEach(([k, o], i) => { grown[i] = Math.min(1, Math.max(0, grown[i] + (g.has(k) ? dt / 1.2 : -1))); o.visible = grown[i] > 0.01; o.position.y = (grown[i] - 1) * 3; });
      echo.opacity = f.sight * (0.4 + beat * 0.15); for (const s of steps) s.visible = f.sight > 0.02;
      bark.emissiveIntensity += ((g.has('heart') ? 0.42 : g.has('roots') ? 0.2 + beat * 0.12 : 0) - bark.emissiveIntensity) * Math.min(1, dt * 1.5);
      ward.opacity = 0.16 + beat * 0.08;
      if (!f.calm) for (const l of loose) { l.m.position.y = l.y + Math.sin(f.time * 0.5 + l.k) * 0.45; l.m.rotation.y += dt * 0.12; }
      lamp(GOLD, g.has('thorns') && !g.save.done ? 0.4 + beat * 0.2 : 0);
      pods(g, true, beat); aerin(g, f, dt);
    };
  },

  brief: {
    why: 'The oldest tree of Aetheria is dying. Wake its three roots, and its heart will beat again.',
    end: { x: EDGE.x, y: 0, z: EDGE.z }, patience: 5,
    steps: [
      { name: 'The Sun root is awake', done: (s) => lit(s) > 0 },
      { name: 'The Moon root is awake', done: (s) => lit(s) > 1 },
      { name: 'All three roots are awake', done: (s) => (s as HeartwoodSim).has('roots') },
      { name: 'The Heartwood beats again', done: (s) => (s as HeartwoodSim).has('heart') },
      { name: 'Across the rift', done: (s) => s.pos.z < RIFT.north },
      { name: 'The thorns are gone', done: (s) => (s as HeartwoodSim).has('thorns') },
      { name: 'The forest is saved', done: (s) => s.save.done },
    ],
    sparks: [
      { from: [0, 61], to: [-3, 51], n: 4 }, { from: [-7, 48], to: [-18, 47], n: 5 }, { from: [2, 42], to: [8, 40], n: 3 }, { from: [13, 40], to: [19, 40], n: 3, y: 1 },
      { from: [4, 34], to: [1, 26], n: 4 }, { from: [0, 12], to: [4, 9], n: 3 }, { from: [0, 2], to: [0, -9], n: 5, past: true }, { from: [2, -19], to: [0, -23], n: 3 },
      ...PAST_STONES.map((s) => ({ from: [s.x, s.z] as const, to: [s.x, s.z] as const, n: 1, y: 1 })), { from: [0, -34.8], to: [0, -34.8], n: 1, y: 1 }, ...NOW_STONES.map((s) => ({ from: [s.x, s.z] as const, to: [s.x, s.z] as const, n: 1, y: 1 })),
      { from: [0, -49], to: [0, -54], n: 3 }, { from: [0, -64], to: [0, -68], n: 3 },
    ],
  },

  goal(sim) {
    const g = sim as HeartwoodSim, p = g.pos, past = g.era === 'past', at = (o: { x: number; z: number; y?: number }) => ({ x: o.x, y: o.y ?? 0, z: o.z });
    const hand = g.target() ? 'use' as const : undefined, turn = (help: string) => ({ press: 'timeShift' as const, help });
    const pod = (where: { x: number; z: number }, text: string) => ({ text, at: at(where), press: hand, help: 'Aerin wakes the seed: {use}' });
    if (g.save.done) return { text: 'Chapter 1 complete. Look for what is still hidden', at: null };
    if (!g.has('roots')) {
      const next = (['sun', 'moon', 'star'] as const)[g.roots.lit.length], wake = { press: hand, help: 'Wake it: {use}' };
      if (next === 'sun') return !g.has('pod-sun') && p.y < 2.5 ? pod(POD_SUN, 'Wake the three roots in their order') : { text: 'Wake the Sun root, up on the rock', at: at(ROOTS.sun), ...wake };
      if (next === 'moon') {
        if (!g.has('pod-moon') && Math.hypot(p.x - MOON_ISLE.x, p.z - MOON_ISLE.z) > MOON_ISLE.r + 1) return pod(POD_MOON, 'Wake the Moon root');
        return { text: 'Wake the Moon root', at: at(ROOTS.moon), ...(past ? wake : turn('Its stone is whole only long ago: {timeShift}')) };
      }
      if (!g.has('pod-star') && p.z > STAR_WALL.z) return pod(POD_STAR, 'Wake the Star root');
      return { text: 'Wake the Star root', at: at(ROOTS.star), ...wake };
    }
    if (!g.has('heart')) return { text: 'Touch the Heartwood', at: at(p.z > HEART_WALL.z ? { x: 0, z: HEART_WALL.z - 3 } : HEART), press: hand, help: 'Touch it: {use}' };
    if (p.z > RIFT.south) return { text: past ? 'Cross the rift: the stones are whole here' : 'The stones of the rift are broken now', at: at(PAST_STONES[0]), ...(past ? { press: 'jump', help: 'From stone to stone: {jump}' } : turn('They are whole long ago: {timeShift}')) };
    if (p.z > RIFT.north) {
      if (p.z > ANCHOR_B.z - 2) return { text: past ? 'A ward bars the way in this age' : 'Jump on to the stone ahead', at: at(ANCHOR_C), ...(!past ? { press: 'jump', help: 'Run and leap: {jump}' } : p.z < ANCHOR_B.z + ANCHOR_B.r ? turn('It is gone in the Present: {timeShift}') : {}) };
      return { text: past ? 'Go through: the crystal has not grown yet' : 'Crystal bars the way in this age', at: at(ANCHOR_C), ...(past ? {} : turn('It has not grown long ago: {timeShift}')) };
    }
    if (!g.has('thorns')) { const left = g.foes.filter((f) => f.enemy.alive).length; return { text: `Clear the thorns: ${left || 2} left`, at: left ? null : at(THORNS[0]), ...(left ? { press: 'attack', help: 'Strike after the thorns burst: {attack}' } : past ? turn('They grow in the Present: {timeShift}') : {}) }; }
    return { text: 'Go to the forest’s edge', at: at(EDGE) };
  },

  teach(sim, say) {
    const g = sim as HeartwoodSim, p = g.pos, past = g.era === 'past', near = (o: { x: number; z: number }, r: number) => Math.hypot(p.x - o.x, p.z - o.z) < r;
    if (near(START, 9)) say('roots', 'Aerin: “Three roots. Sun, Moon and Star. Echo Sight shows their order.”', undefined, 7);
    if (!g.roots.isLit('sun') && !g.has('roots') && near(SUN_ROCK, 13)) say('sun', 'The Sun root is up on the rock. Stairs stood here once, or Aerin can grow a way.', undefined, 6);
    if (!g.has('roots') && !past && near(ROOTS.moon, 5)) say('moon', 'The Moon stone is cracked. In its own time it might still answer.', undefined, 6);
    if (!g.has('pod-star') && near({ x: 0, z: STAR_WALL.z + 6 }, 7)) say('star', 'Roots bind this door. Aerin can move them. Echo Sight may show a way over.', undefined, 6);
    if (g.has('heart') && near({ x: 0, z: RIFT.south + 3 }, 6)) say('rift', 'The Fracture tears the ground open. Some stones are whole only in the Past.', undefined, 7);
    if (past && near({ x: 0, z: ANCHOR_B.z }, 3)) say('ward', 'A Chronari ward bars the way. Centuries later it is gone.', undefined, 6);
    if (!past && near(ANCHOR_C, 2.6)) say('crystal', 'Frozen time, grown after the disaster. Before it, the way was clear.', undefined, 6);
    if (g.foes.some((f) => f.enemy.alive)) say('thorns', 'Their thorns burst all round after a long bristle. Step back, then strike.', undefined, 7);
  },

  secrets: { 'relic-ring': 'secret-hollow' },

  said: (id) => lore.get(id) ?? null,
};
