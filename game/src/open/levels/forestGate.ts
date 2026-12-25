import * as THREE from 'three';
import { echoSymbolTexture, glyphTexture, muralTexture } from '../../environments/glyphs';
import { FOREST_GATE } from '../../levels/data/forestGatePrototype';
import { terrain } from '../land';
import type { OpenStory } from '../story';
import { ForestGateSim } from './ForestGateSim';
import { CHASM, CLIFF, COLUMN_BASE, DOOR, ECHO_STEPS, FOREST_GATE_LAND, MURAL, PILLARS, ROOT_RING, SHRINE, STAIRS, STONES, WALL, type Glyph } from './forestGateLand';

const CYAN = 0x4fe8ff, GOLD = 0xffcf7a, T = CLIFF.top;
const lore = new Map<string, { title: string; text: string }>([
  ...(FOREST_GATE.collectibles ?? []).map((c) => [c.id, c.lore] as const),
  ...(FOREST_GATE.interactables ?? []).flatMap((i) => (i.id === 'mural' && i.lore ? [['mural', i.lore] as const] : [])),
  ['door', { title: 'The shrine door', text: 'Star, sun, moon. The door sinks into the ground as if it had only been waiting.' }],
  ['shrine', { title: 'The Time Shrine', text: FOREST_GATE.outro ?? 'The forest is quiet, and listens.' }],
]);

/** Who has looked at the marks once: from then on the way to the next stone is shown. */
const seen = new WeakSet<object>();
export const FOREST_GATE_STORY: OpenStory = {
  plan: FOREST_GATE_LAND,
  level: { ...FOREST_GATE, bounds: { minX: 0, maxX: -60 }, blocks: [], triggers: [], decor: [], interactables: [], collectibles: [], puzzles: [], doors: [], echoes: [] },
  slot: 'open-ch1-2',
  flags: ['mural', 'door', 'shrine'],
  places: { 'cp-start': 'The forest road', 'cp-chasm': 'The broken bridge', 'cp-clearing': 'The gate clearing', 'cp-shrine': 'Above the cliff', 'cp-door': 'Inside the shrine' },
  sim: () => new ForestGateSim(),

  build(v) {
    const M = v.env.M, { still, now, then } = v;
    const plate = (g: THREE.Object3D, map: THREE.Texture | null, color: number, x: number, y: number, z: number, size: number, opacity: number) => {
      const mat = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      m.position.set(x, y, z); g.add(m);
      return { m, mat };
    };
    // the road bridge
    const mid = (CHASM.south + CHASM.north) / 2, len = CHASM.south - CHASM.north + 2.4;
    for (let i = 0; i < 12; i++) {
      const z = mid - len / 2 + (i + 0.5) * (len / 12);
      v.box(then, i % 2 ? M.ruinPast : M.ruin, 0, -0.2, z, 3.6, 0.5, len / 12 - 0.03);
      for (const s of [-1, 1]) v.box(then, M.ruinPast, s * 1.72, 0.32, z, 0.22, 0.6, len / 12 - 0.1);
    }
    for (const s of [-1, 1]) for (const z of [CHASM.south - 3, CHASM.north + 3]) v.box(then, M.ruin, s * 1.2, -3.2, z, 0.7, 5.6, 0.9);
    for (const [z, s] of [[CHASM.south - 0.4, 1], [CHASM.north + 0.4, -1]] as const) {
      v.box(now, M.ruin, 0, -0.2, z, 3.6, 0.5, 2.3); v.box(now, M.ruinPast, -0.8, -0.25, z - s * 1.4, 1.3, 0.45, 0.9, 0.2);
    }
    // the Chronari gate: two posts and a lintel; the leaf stands only long ago
    for (const s of [-1, 1]) { v.box(still, M.ruin, s * 3.4, 3.1, WALL.z, 1.4, 7.6, 2.4); v.box(still, M.gold, s * 3.4, 6.6, WALL.z, 1.56, 0.16, 2.55); }
    v.box(then, M.ruinPast, 0, 7.3, WALL.z, 8.4, 1, 2.5); v.box(then, M.gold, 0, 6.75, WALL.z, 7.6, 0.12, 2.6);
    v.box(then, M.ruinPast, 0, 3.2, WALL.z, 5.5, 6.8, 0.9);
    for (const y of [0.9, 3.2, 5.6]) v.box(then, M.gold, 0, y, WALL.z, 5.5, 0.13, 1.02);
    for (const s of [-1, 1]) for (const g of ['sun', 'star', 'moon'] as const) { const p = plate(then, glyphTexture(g), GOLD, { sun: -1.6, star: 0, moon: 1.6 }[g], 4.4, WALL.z + s * 0.56, 1.3, 0.6); p.m.rotation.y = s < 0 ? Math.PI : 0; }
    ([[-1.9, 0, 0.6, 1.6], [1.7, 0, -0.7, 1.5], [2.1, 0, 1.4, 1.1], [-2.2, 0, -1.5, 1.2]] as const).forEach(([x, y, z, s], i) => v.rock(now, i, x, y - 0.25, WALL.z + z, s, i * 2));
    // the stairs of the Past; now only their footing
    STAIRS.forEach((s, i) => {
      v.box(then, i % 2 ? M.ruin : M.ruinPast, s.x, s.y / 2 - 0.4, s.z, 3.8, s.y + 0.8, 2.3); v.box(then, M.gold, s.x, s.y - 0.05, s.z + 1.16, 3.8, 0.07, 0.05);
      v.box(now, M.ruin, s.x + (i % 2) * 0.8 - 0.4, terrain(s.x, s.z) - 0.02, s.z, 1.5, 0.18, 1.1, i * 0.7);
    });
    v.rock(now, 2, 13.4, -0.2, -13, 2, 1);
    // the mural
    v.box(still, M.ruin, MURAL.x, T + 1.4, MURAL.z, 3.4, 4, 0.8); v.box(still, M.ruinPast, MURAL.x, T + 3.5, MURAL.z, 3.9, 0.4, 1.1); v.box(still, M.gold, MURAL.x, T + 3.25, MURAL.z, 3.6, 0.1, 0.95);
    const mural = plate(v.land.aetheria, muralTexture(), CYAN, MURAL.x, T + 1.65, MURAL.z + 0.42, 2.7, 0.5);
    for (const p of PILLARS) v.pillar(...p);
    // the three stones
    const stones = (Object.keys(STONES) as Glyph[]).map((g) => {
      const p = STONES[g];
      v.tube(still, M.ruinPast, p.x, T - 0.4, p.z, 1.8, 1.65, 0.65, 24); v.tube(still, M.ruin, p.x, T + 0.2, p.z, 0.6, 0.46, 1.5, 8); v.tube(still, M.gold, p.x, T + 1.62, p.z, 0.56, 0.5, 0.12, 8);
      const face = plate(v.land.aetheria, glyphTexture(g), CYAN, p.x, T + 2.25, p.z, 1.05, 0.4), sign = plate(v.land.aetheria, echoSymbolTexture(g, p.marks), CYAN, p.x, T + 4, p.z, 1.9, 0);
      return { g, face, sign, light: v.beam(p.x, T + 1.6, p.z) };
    });
    // living roots around the star stone; in the Present their dead stumps
    const sx = STONES.star.x, sz = STONES.star.z;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, x = sx + Math.cos(a) * ROOT_RING, z = sz + Math.sin(a) * ROOT_RING;
      const m = v.tube(then, M.bark, x, T - 0.8, z, 0.95, 0.3, 6.2, 9); m.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2 * (k % 2 ? 1 : -1));
      if (k % 3 === 0) v.tube(now, M.bark, x, T - 0.4, z, 0.55, 0.35, 0.7 + (k % 2) * 0.3, 7);
    }
    v.crown(then, sx, T + 6.2, sz, 4.6);
    // the hidden way: a fallen column base, then steps only Echo Sight shows
    v.tube(still, M.ruinPast, COLUMN_BASE.x, T - 0.4, COLUMN_BASE.z, 1.2, 1.1, 1.4, 16);
    const stepMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const steps = ECHO_STEPS.map((s) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(s.r, s.r * 0.86, 0.3, 28), stepMat); m.position.set(s.x, s.y - 0.15, s.z); v.land.aetheria.add(m); return m; });
    // the shrine door
    for (const s of [-1, 1]) { v.box(still, M.ruin, s * 3, T + 2.6, DOOR.z, 1.4, 7, 2.4); v.box(still, M.gold, s * 3, T + 5.6, DOOR.z, 1.55, 0.14, 2.55); }
    v.box(still, M.ruinPast, 0, T + 6.5, DOOR.z, 7.6, 0.9, 2.5);
    const door = new THREE.Group();
    v.box(door, M.ruinPast, 0, 2.6, 0, 4.7, 6.8, 0.8); for (const y of [0.6, 4.8]) v.box(door, M.gold, 0, y, 0, 4.7, 0.13, 0.9);
    const seals = (['star', 'sun', 'moon'] as const).map((g, i) => ({ g, ...plate(door, glyphTexture(g), CYAN, (i - 1) * 1.35, 2.8, 0.46, 1.15, 0.2) }));
    door.position.set(0, T, DOOR.z); v.land.aetheria.add(door);
    // the shrine
    v.tube(still, M.ruinPast, SHRINE.x, T - 0.5, SHRINE.z, 3.15, 3, 0.8, 40);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.06, 6, 56).rotateX(Math.PI / 2), M.gold); ring.position.set(SHRINE.x, T + 0.31, SHRINE.z); still.add(ring);
    const lamp = v.beam(SHRINE.x, T, SHRINE.z);
    // the priestess, as Echo Sight remembers her: she touches the stones in their order
    const veil = new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ghost = new THREE.Group();
    ghost.add(new THREE.Mesh(new THREE.LatheGeometry([[0.42, 0], [0.3, 0.5], [0.2, 1], [0.24, 1.32], [0.1, 1.48], [0.02, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)), 20), veil));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), veil); head.position.y = 1.62; ghost.add(head);
    v.land.aetheria.add(ghost);
    const walk = [{ x: 4, z: -47 }, { x: STONES.star.x - 2, z: STONES.star.z + 1 }, { x: STONES.sun.x + 2, z: STONES.sun.z + 1 }, { x: STONES.moon.x, z: STONES.moon.z + 2 }];
    let sunk = 0, last = 0;

    return (sim, f) => {
      const g = sim as ForestGateSim, beat = f.calm ? 0.5 : 0.5 + Math.sin(f.time * 2.2) * 0.5, solved = g.has('door');
      const dt = Math.min(0.1, Math.max(0, f.time - last)); last = f.time;
      mural.mat.opacity = g.has('mural') ? 0.7 : 0.3 + beat * 0.35;
      for (const s of stones) {
        const lit = g.stones.isLit(s.g), asleep = s.g === 'moon' && !f.past && !lit, turn = Math.atan2(g.pos.x - s.face.m.position.x, g.pos.z - s.face.m.position.z);
        s.face.mat.color.setHex(lit ? GOLD : CYAN); s.face.mat.opacity = lit ? 0.85 : asleep ? 0.12 : 0.45;
        s.face.m.rotation.y = s.sign.m.rotation.y = turn;
        s.sign.mat.opacity = f.sight * 0.9; s.sign.m.visible = f.sight > 0.02;
        s.light(GOLD, lit && !solved ? 0.35 : 0);
      }
      for (const s of seals) { const lit = g.stones.isLit(s.g); s.mat.color.setHex(lit ? GOLD : CYAN); s.mat.opacity = lit ? 0.85 : 0.2; }
      stepMat.opacity = f.sight * (0.4 + beat * 0.15); for (const s of steps) s.visible = f.sight > 0.02;
      sunk = Math.min(1, Math.max(0, sunk + (solved ? dt / 2.4 : -1)));
      door.position.y = T - sunk * 7; door.visible = sunk < 1;
      ghost.visible = f.sight > 0.02 && g.has('mural') && !solved;
      if (ghost.visible) {
        const t = (f.time * 0.22) % (walk.length + 0.6), i = Math.min(walk.length - 1, Math.floor(t)), k = Math.min(1, (t - i) * 1.35), a = walk[Math.max(0, i - 1)], b = walk[i];
        const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k;
        ghost.position.set(x, terrain(x, z), z); veil.opacity = f.sight * 0.45;
      }
      lamp(GOLD, solved && !sim.save.done ? 0.4 + beat * 0.2 : 0);
    };
  },

  brief: {
    why: 'Beyond an old gate sleeps the Time Shrine. Its three stones only wake for one who can see the past.',
    end: { x: SHRINE.x, y: T, z: SHRINE.z }, patience: 5,
    steps: [
      { name: 'Over the chasm', done: (s) => s.pos.z < CHASM.north },
      { name: 'Through the Chronari gate', done: (s) => s.pos.z < WALL.z - 1 },
      { name: 'Up the cliff', done: (s) => s.pos.z < CLIFF.z + 0.5 && s.pos.y > T - 1.5 },
      { name: 'Echo Sight is yours', done: (s) => (s as ForestGateSim).has('mural') },
      { name: 'The three stones are awake', done: (s) => (s as ForestGateSim).has('door') },
      { name: 'The Time Shrine', done: (s) => s.save.done },
    ],
    sparks: [
      { from: [0, 60], to: [0, 48], n: 5 }, { from: [0, 43], to: [0, 34], n: 4, past: true }, { from: [0, 28], to: [0, 9], n: 6 }, { from: [0, 4], to: [0, 4], n: 1 }, { from: [3, -1], to: [11, -7], n: 4 },
      ...STAIRS.map((s) => ({ from: [s.x, s.z] as const, to: [s.x, s.z] as const, n: 1, past: true })), { from: [9, -20], to: [3, -24], n: 3 },
      { from: [7, -30], to: [18, -35], n: 4 }, { from: [-6, -31], to: [-17, -38], n: 4 }, { from: [1, -32], to: [2, -40], n: 3 }, { from: [0, -59], to: [0, -67], n: 4 },
    ],
  },

  goal(sim) {
    const g = sim as ForestGateSim, p = g.pos, past = g.era === 'past', at = (o: { x: number; z: number }, y = T) => ({ x: o.x, y, z: o.z });
    const hand = g.target() ? 'use' as const : undefined, back = (help: string) => ({ press: 'timeShift' as const, help });
    if (g.save.done) return { text: 'Level complete. Look for what is still hidden', at: null };
    if (g.has('door')) return { text: 'Reach the Time Shrine', at: at(SHRINE) };
    if (p.y > T - 1.5 && p.z < CLIFF.z + 0.5) {
      if (!g.has('mural')) return { text: 'Touch the Chronari mural', at: at(MURAL), press: hand, help: 'Touch it: {use}' };
      const lit = g.stones.lit.length, text = `Wake the three stones (${lit}/3)`;
      if (g.sight.active || lit) seen.add(g);
      if (!seen.has(g)) return { text, at: null, press: 'sight', help: 'The marks show which is first: {sight}' };
      const next = STONES[(['star', 'sun', 'moon'] as const)[lit] ?? 'moon'];
      if (next === STONES.moon && !past) return { text, at: at(next), ...back('This stone is whole only long ago: {timeShift}') };
      if (next === STONES.star && past) return { text, at: at(next), ...back('The roots are gone in the Present: {timeShift}') };
      return { text, at: at(next), press: hand, help: 'Wake it: {use}' };
    }
    if (p.z > CHASM.north) return { text: 'Cross the chasm', at: { x: 0, y: 0, z: CHASM.north - 2 }, ...(past || g.fold?.closed ? {} : { press: 'fold', help: g.aim ? 'Bring the far side here: {fold}' : 'Look at the far side, then {fold}' }) };
    if (p.z > WALL.z - 1) return { text: past ? 'The gate is sealed in this age' : 'Pass the Chronari gate', at: { x: 0, y: 0, z: WALL.z - 3 }, ...(past ? back('It lies open in the Present: {timeShift}') : {}) };
    return { text: past ? 'Climb the ancient stairs' : 'Find a way up the cliff', at: { x: STAIRS[0].x, y: 0, z: STAIRS[0].z + 1 }, ...(past ? { press: 'jump', help: 'Up from step to step: {jump}' } : back('Stairs stood here long ago: {timeShift}')) };
  },

  teach(sim, say) {
    const g = sim as ForestGateSim, p = g.pos, near = (o: { x: number; z: number }, r: number) => Math.hypot(p.x - o.x, p.z - o.z) < r, past = g.era === 'past';
    if (near({ x: 0, z: 48 }, 6)) say('chasm', 'The bridge has fallen. Cross it long ago, or fold the far side to you.', undefined, 7);
    if (past && near({ x: 0, z: 9 }, 5)) say('gate', 'Long ago the gate is sealed. What has time done to it?', undefined, 6);
    if (!past && near(STAIRS[0], 7)) say('cliff', 'Too high to climb. Did something stand here long ago?', undefined, 6);
    if (!g.has('mural') && near(MURAL, 7) && p.y > T - 1) say('mural', 'The carving shows the Time Core. Touch it with the hand button.', 'The carving shows the Time Core. Press E to touch it.', 6);
    if (g.has('mural') && !g.has('door')) say('sight', 'Echo Sight shows what time has hidden. Use it near the stones.', 'Press R for Echo Sight: it shows what time has hidden.', 7);
    if (past && near(STONES.star, 8) && !g.stones.isLit('star')) say('roots', 'Living roots close the way. They will not live for ever…', undefined, 6);
  },

  secrets: { 'memory-ledge': 'secret-ledge' },

  said: (id) => lore.get(id) ?? null,
};
