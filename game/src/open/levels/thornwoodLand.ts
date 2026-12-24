import { noise, smooth, type Era, type LandPlan, type Look, type Solid } from '../land';

/** Level 3 as open land (docs/OPEN_CHAPTER_1.md). South is +z, where Aaron arrives; the wood ends in the north. */
export const START = { x: 0, z: 66 };
/** The grove's wall. Its door opens to the key-stone; behind it thorns that grew after the Fracture. */
export const GROVE_WALL = { z: 46, half: 4, top: 9, gap: 2.4 };
export const KEYSTONE = { x: 7, z: 54 };
export const AERIN = { x: 0, z: 27 };
/** The bramble gap: too wide to jump. */
export const GAP = { south: 14, north: 2 };
export const POD_BRIDGE = { x: 0, z: 17 };
/** Aaron's own way over the gap, firm only while Echo Sight is open. */
export const GAP_STEPS = [{ x: -7, z: 12.1 }, { x: -7.5, z: 9.2 }, { x: -7, z: 6.2 }, { x: -6.8, z: 3.3 }];
/** The wall with the root-bound door, and a low saddle in it that old stairs lead to. */
export const ROOT_WALL = { z: -12, half: 3.4, top: 10, gap: 2.4 };
export const SADDLE = { x: 13, w: 2.6, y: 4.4 };
export const STAIRS = [{ x: 13, z: -3.6, y: 1.1 }, { x: 13, z: -5.6, y: 2.2 }, { x: 13, z: -7.6, y: 3.3 }];
export const POD_DOOR = { x: -4, z: -6 };
export const YARD = { x: 0, z: -29, r: 11 };
export const POD_CANOPY = { x: 19, z: -22 };
export const CANOPY = [{ x: 21.4, z: -23.6, y: 1.4 }, { x: 23.8, z: -25.2, y: 2.8 }, { x: 26, z: -27.2, y: 4.2 }];
export const NEST = { x: 28, z: -30.4, y: 5.5, r: 2.4 };
/** The sinkhole. The tree beside it has fallen across in the Present. */
export const SINK = { south: -45, north: -57 };
export const FALLEN = { x: -9, z: -59 };
export const EDGE = { x: 0, z: -70 };

const near = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
const cut = (z: number, south: number, north: number) => smooth(south + 0.2, south - 1.6, z) * smooth(north - 0.2, north + 1.6, z);
const wall = (x: number, z: number, w: { z: number; half: number; gap: number }, n: number) =>
  smooth(w.half + 1.6, w.half - 1.2, Math.abs(z - w.z + (noise(x * 0.3, n) - 0.5) * 1.4)) * smooth(w.gap, w.gap + 1.5, Math.abs(x));

function shape(x: number, z: number): number {
  let calm = 1;
  for (const [p, r] of [[START, 7], [KEYSTONE, 4], [AERIN, 9], [YARD, 12], [POD_CANOPY, 5], [EDGE, 8], [{ x: 0, z: -4 }, 6], [{ x: 13, z: -5 }, 6], [{ x: 13, z: -18 }, 4]] as const) calm *= smooth(r - 2, r + 8, near(x, z, p));
  for (const w of [GROVE_WALL, ROOT_WALL]) if (Math.abs(z - w.z) < 8) calm *= smooth(1.5, 7, Math.abs(x));
  for (const e of [GAP.south, GAP.north, SINK.south, SINK.north]) calm *= smooth(2.5, 8, Math.abs(z - e));
  let h = ((noise(x * 0.05 + 41, z * 0.05 + 13) - 0.45) * 3.8 + (noise(x * 0.17, z * 0.17) - 0.5) * 0.7) * calm;
  h += wall(x, z, GROVE_WALL, 3) * (GROVE_WALL.top + noise(x * 0.12, z * 0.12) * 3);
  const low = smooth(SADDLE.w + 1.6, SADDLE.w, Math.abs(x - SADDLE.x)), high = ROOT_WALL.top + noise(x * 0.12, z * 0.12) * 3;
  h += wall(x, z, ROOT_WALL, 7) * (high + (SADDLE.y - high) * low);
  h += (27 + 3 * noise(x * 0.2, z * 0.2)) * smooth(79, 95, Math.hypot(x, z));
  return h + (-17 - h) * Math.max(cut(z, GAP.south, GAP.north), cut(z, SINK.south, SINK.north));
}

const S: Solid[] = [];
const box = (look: Look, x: number, z: number, hx: number, hz: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, hx, hz, r: 0, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };
const round = (look: Look, x: number, z: number, r: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, r, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };

box('stone', -6, 60, 1.5, 1.1, -1, 0.8);
/** Broken pillars: [x, z, radius, height now, height in the Past]. Drawn and solid from this one list. */
export const PILLARS: readonly (readonly [number, number, number, number, number])[] = [
  ...Array.from({ length: 7 }, (_, k) => [AERIN.x + Math.cos(k * 0.9 + 0.35) * 8.4, AERIN.z + Math.sin(k * 0.9 + 0.35) * 8.4, 0.4, 1.2 + (k % 3) * 0.7, 3.6] as const),
  ...[-1, 1].map((d) => [SADDLE.x + d * 3, ROOT_WALL.z + 6.6, 0.38, d > 0 ? 1.4 : 2.6, 3.6] as const),
  ...Array.from({ length: 8 }, (_, k) => [YARD.x + Math.cos(k * 0.785 + 0.39) * 12.6, YARD.z + Math.sin(k * 0.785 + 0.39) * 12.6, 0.5, 1 + ((k * 5) % 4) * 0.9, 4.6] as const).filter((_, k) => k !== 1),
  ...[2.2, 4.08].map((a) => [EDGE.x + Math.sin(a) * 4.8, EDGE.z + Math.cos(a) * 4.8, 0.45, 4.8, 4.8] as const),
].filter(([x, z]) => Math.abs(x) > 2.4 && Math.hypot(x - POD_BRIDGE.x - 3, z - POD_BRIDGE.z) > 2); // nothing on the path or on the seed
for (const [x, z, r, h, whole] of PILLARS) { round('pillar', x, z, r + 0.08, -1, h); if (whole > h + 0.5) round('pillar', x, z, r + 0.08, h, whole, 'past'); }
round('pillar', KEYSTONE.x, KEYSTONE.z, 0.55, -1, 1.7);
for (const s of [-1, 1]) box('stone', s * 3, GROVE_WALL.z, 0.7, 1.3, -1, 6);
export const GROVE_DOOR = box('terrace', 0, GROVE_WALL.z + 0.6, 2.4, 0.5, -1, 6);
box('rock', 0, GROVE_WALL.z - 2.2, 3.4, 1.6, -1, 6, 'present');
round('pillar', POD_BRIDGE.x + 3, POD_BRIDGE.z, 0.5, -1, 0.7);
/** Grown by Aerin, and there for good. */
export const ROOT_BRIDGE: Solid[] = [];
for (let z = GAP.north - 1; z < GAP.south + 1; z += 1.25) ROOT_BRIDGE.push(box('bridge', 0, z + 0.625, 1.5, 0.625, -0.8, 0.1));
export const GAP_SOLIDS: readonly Solid[] = GAP_STEPS.map((s) => Object.assign(round('island', s.x, s.z, 1.35, -0.4, 0), { fleeting: true }));
for (const s of [-1, 1]) box('stone', s * 3, ROOT_WALL.z, 0.7, 1.3, -1, 6);
export const ROOT_DOOR = box('terrace', 0, ROOT_WALL.z, 2.4, 0.5, -1, 6);
STAIRS.forEach((s) => box('stone', s.x, s.z, 1.9, 1.05, -1, s.y, 'past'));
export const CANOPY_SOLIDS: readonly Solid[] = CANOPY.map((s) => round('island', s.x, s.z, 1.15, s.y - 0.3, s.y));
round('island', NEST.x, NEST.z, NEST.r, NEST.y - 0.4, NEST.y);
round('trunk', NEST.x + 1.9, NEST.z - 1.6, 0.9, -1, 16);
for (let z = FALLEN.z; z < SINK.south + 2.6; z += 1.25) box('bridge', FALLEN.x, z + 0.625, 1.05, 0.625, -1.1, 0.25, 'present');
round('trunk', FALLEN.x, FALLEN.z - 1.6, 1.25, -1, 22, 'past');
round('dais', EDGE.x, EDGE.z, 2.8, -1, 0.3);

const KEEP: { x: number; z: number; r: number }[] = [
  { ...START, r: 6 }, { ...KEYSTONE, r: 4 }, { x: 0, z: 53, r: 4 }, { x: 0, z: 38, r: 4 }, { ...AERIN, r: 8 }, { x: 0, z: 17, r: 4 }, { x: -7, z: 17, r: 4 }, { x: -7, z: -1, r: 4 }, { x: 0, z: -4, r: 6 },
  { x: 13, z: -4, r: 5 }, { x: 13, z: -18, r: 4 }, { ...YARD, r: 12.5 }, { ...POD_CANOPY, r: 4 }, ...CANOPY.map((s) => ({ x: s.x, z: s.z, r: 3 })), { x: NEST.x, z: NEST.z, r: 5 }, { x: FALLEN.x, z: -43, r: 4 }, { x: FALLEN.x, z: -61, r: 4 }, { ...EDGE, r: 6 },
];
const RIMS_3: [number, number, number, number][] = [];
for (let x = -84; x <= 84; x += 2.7) {
  const j = noise(x * 1.7, 25) - 0.5, size = 2.6 + noise(x, 29) * 1.4;
  const edge = (z: number, ...gaps: number[]) => { if (Math.hypot(x, z) < 84 && gaps.every((g) => Math.abs(x - g) > 3.8)) RIMS_3.push([x + j, z + j * 0.8, size, -size * 0.27]); };
  edge(GAP.south - 0.3, 0, -7); edge(GAP.north + 0.3, 0, -7); edge(SINK.south - 0.3, FALLEN.x); edge(SINK.north + 0.3, FALLEN.x);
}

export const THORNWOOD_LAND: LandPlan = {
  id: 'ch1-thornwood', seed: 43, trees: 104, rocks: 34, shape,
  paths: [[0, 66, 0, 49], [0, 58, 6, 54.5], [0, 42, 0, 16], [0, 0, 0, -10], [1, -2, 12, -3], [0, -14, 0, -20], [13, -17, 8, -22], [9, -24, 18, -22], [-2, -38, -9, -43], [-9, -60, 0, -68]],
  free: (x, z, gap) => KEEP.every((p) => near(x, z, p) > p.r + 1 + gap) && [GROVE_WALL, ROOT_WALL].every((w) => Math.abs(z - w.z) > w.half + 3 + gap) && ![GAP, SINK].some((g) => z < g.south + 3 + gap && z > g.north - 3 - gap),
  solids: S,
  finds: [
    { id: 'memory-grove', x: -8, z: 30, hidden: true }, { id: 'shard-stairs', x: SADDLE.x, z: ROOT_WALL.z, y: SADDLE.y + 1.1, hidden: false, era: 'past' },
    { id: 'relic-lantern', x: NEST.x - 0.9, z: NEST.z, y: NEST.y + 0.9, hidden: false }, { id: 'log-thorns', x: NEST.x + 0.5, z: NEST.z + 1.2, y: NEST.y + 0.9, hidden: false },
  ],
  paved: [{ x: 0, z: GROVE_WALL.z, r: 3.6 }, { ...KEYSTONE, r: 2.6 }, { x: 0, z: ROOT_WALL.z, r: 3.6 }, { ...YARD, r: 6 }, { ...EDGE, r: 5 }],
  rims: RIMS_3,
  anchors: [
    { world: 'aetheria', x: 0, z: -1, y: 0, name: 'The far side of the gap' }, { world: 'aetheria', x: 0, z: 18, y: 0, name: 'This side of the gap' },
    { world: 'aetheria', x: 0, z: -61, y: 0, name: 'The far side of the sinkhole' }, { world: 'aetheria', x: 0, z: -41, y: 0, name: 'This side of the sinkhole' },
  ],
  places: [
    { id: 'cp-start', world: 'aetheria', x: 0, y: 0, z: 66, fx: 0, fz: -1 },
    { id: 'cp-gate', world: 'aetheria', x: 0, y: 0, z: 54, fx: 0, fz: -1 },
    { id: 'cp-grove', world: 'aetheria', x: 4, y: 0, z: 22, fx: -0.3, fz: -0.95 },
    { id: 'cp-door', world: 'aetheria', x: 0, y: 0, z: -3, fx: 0, fz: -1 },
    { id: 'cp-edge', world: 'aetheria', x: 0, y: 0, z: -61, fx: 0, fz: -1 },
  ],
};
