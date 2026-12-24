import { noise, smooth, type Era, type LandPlan, type Look, type Solid } from '../land';

/** Level 2 as open land (docs/OPEN_CHAPTER_1.md). South is +z, where Aaron arrives; the Time Shrine is in the north. */
export const START = { x: 0, z: 64 };
export const CHASM = { south: 45, north: 32 };
/** The wall with the Chronari gate: sealed in the Past, crumbled in the Present. */
export const WALL = { z: 4, half: 4.2, top: 9, gap: 2.8 };
export const CLIFF = { z: -16, top: 5 };
export const STAIRS = [{ x: 12, z: -10, y: 1.2 }, { x: 12, z: -12.2, y: 2.4 }, { x: 12, z: -14.2, y: 3.6 }, { x: 12, z: -15.8, y: 4.6 }];
export const MURAL = { x: 0, z: -26 };
export const STONES = {
  star: { x: 23, z: -37, marks: 1 }, sun: { x: -21, z: -41, marks: 2 }, moon: { x: 2, z: -44, marks: 3 },
} as const;
export type Glyph = keyof typeof STONES;
/** The shrine's own wall, with the door the three stones open. */
export const DOOR = { z: -56, half: 3.6, top: 13, gap: 2.4 };
export const SHRINE = { x: 0, z: -70 };
/** Steps that only Echo Sight makes firm, from a fallen column base up to the Watcher's Ledge. */
export const COLUMN_BASE = { x: -9, z: -27, y: CLIFF.top + 1 };
export const ECHO_STEPS = [{ x: -12, z: -28.4, y: 7.3, r: 1.3 }, { x: -15.2, z: -28.2, y: 8.6, r: 1.3 }, { x: -18.6, z: -27.4, y: 9.8, r: 1.8 }];
/** In the Past living roots close around the star stone; they have long since rotted away. */
export const ROOT_RING = 3.6;

const near = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
const cut = (z: number, south: number, north: number) => smooth(south + 0.2, south - 1.6, z) * smooth(north - 0.2, north + 1.6, z);
const wall = (x: number, z: number, w: { z: number; half: number; gap: number }, n: number) =>
  smooth(w.half + 1.6, w.half - 1.2, Math.abs(z - w.z + (noise(x * 0.3, n) - 0.5) * 1.4)) * smooth(w.gap, w.gap + 1.5, Math.abs(x));

function shape(x: number, z: number): number {
  let calm = 1;
  for (const [p, r] of [[START, 8], [{ x: 0, z: 22 }, 7], [MURAL, 7], [STONES.star, 7], [STONES.sun, 6], [STONES.moon, 6], [SHRINE, 9], [{ x: 12, z: -10 }, 5]] as const) calm *= smooth(r - 2, r + 8, near(x, z, p));
  for (const w of [WALL, DOOR]) if (Math.abs(z - w.z) < 8) calm *= smooth(1.5, 7, Math.abs(x));
  for (const e of [CHASM.south, CHASM.north, CLIFF.z]) calm *= smooth(2.5, 8, Math.abs(z - e));
  let h = ((noise(x * 0.05 + 3, z * 0.05 + 31) - 0.45) * 3.8 + (noise(x * 0.17, z * 0.17) - 0.5) * 0.7) * calm;
  h += CLIFF.top * smooth(CLIFF.z + 0.9, CLIFF.z - 0.9, z + (noise(x * 0.35, 9) - 0.5) * 0.8 * smooth(4, 9, Math.abs(x - 12)));
  h += wall(x, z, WALL, 2) * (WALL.top + noise(x * 0.12, z * 0.12) * 3) + wall(x, z, DOOR, 6) * (DOOR.top - CLIFF.top + noise(x * 0.12, z * 0.12) * 3);
  h += (28 + 3 * noise(x * 0.2, z * 0.2)) * smooth(79, 95, Math.hypot(x, z));
  return h + (-17 - h) * cut(z, CHASM.south, CHASM.north);
}

const S: Solid[] = [], T = CLIFF.top;
const box = (look: Look, x: number, z: number, hx: number, hz: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, hx, hz, r: 0, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };
const round = (look: Look, x: number, z: number, r: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, r, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };

// the road bridge over the chasm: whole in the Past, two stumps in the Present
for (let z = CHASM.north - 1.2; z < CHASM.south + 1.2; z += 1.25) box('bridge', 0, z + 0.625, 1.8, 0.625, -0.9, 0.06, 'past');
box('bridge', 0, CHASM.south - 0.4, 1.8, 1.2, -0.9, 0.06, 'present');
box('bridge', 0, CHASM.north + 0.4, 1.8, 1.2, -0.9, 0.06, 'present');
/** Broken pillars: [x, z, radius, height now, height in the Past]. Drawn and solid from this one list. */
export const PILLARS: readonly (readonly [number, number, number, number, number])[] = [
  ...[CHASM.south + 1.6, CHASM.north - 1.6].flatMap((z) => [-1, 1].map((k) => [k * 2.5, z, 0.36, k > 0 ? 3 : 1.4, 3] as const)),
  ...[-1, 1].map((k) => [MURAL.x + k * 3.6, MURAL.z - 0.6, 0.42, k > 0 ? 3.6 : 1.8, 4] as const),
  ...[1.7, 2.4, 3.14, 3.88, 4.58].map((a) => [SHRINE.x + Math.sin(a) * 4.8, SHRINE.z + Math.cos(a) * 4.8, 0.45, a === 3.14 ? 5.4 : 3.6, 5.4] as const),
];
for (const [x, z, r, h, whole] of PILLARS) { const y = z < CLIFF.z ? T : 0; round('pillar', x, z, r + 0.08, y - 1, y + h); if (whole > h + 0.5) round('pillar', x, z, r + 0.08, y + h, y + whole, 'past'); }
// the Chronari gate
for (const s of [-1, 1]) box('stone', s * 3.4, WALL.z, 0.7, 1.3, -1, 7);
box('terrace', 0, WALL.z, 2.8, 0.6, -1, 7, 'past');
// ancient stairs, only in the Past
STAIRS.forEach((s) => box('stone', s.x, s.z, 1.9, 1.15, -1, s.y, 'past'));
// the mural and the three stones
box('stone', MURAL.x, MURAL.z, 1.7, 0.4, T - 1, T + 3.4);
for (const p of Object.values(STONES)) { round('dais', p.x, p.z, 1.7, T - 1, T + 0.25); round('pillar', p.x, p.z, 0.5, T, T + 1.7); }
for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; round('trunk', STONES.star.x + Math.cos(a) * ROOT_RING, STONES.star.z + Math.sin(a) * ROOT_RING, 0.85, T - 1, T + 5, 'past'); }
// the way up to the Watcher's Ledge
round('pillar', COLUMN_BASE.x, COLUMN_BASE.z, 1.1, T - 1, COLUMN_BASE.y);
/** Firm only while Echo Sight is open. */
export const ECHO_SOLIDS: readonly Solid[] = ECHO_STEPS.map((s) => Object.assign(round('island', s.x, s.z, s.r, s.y - 0.4, s.y), { fleeting: true }));
// the shrine door, and the shrine
for (const s of [-1, 1]) box('stone', s * 3, DOOR.z, 0.7, 1.3, T - 1, T + 6);
export const SHRINE_DOOR = box('terrace', 0, DOOR.z, 2.4, 0.5, T - 1, T + 6);
round('dais', SHRINE.x, SHRINE.z, 3, T - 1, T + 0.3);

const KEEP: { x: number; z: number; r: number }[] = [
  { ...START, r: 7 }, { x: 0, z: 48, r: 4 }, { x: 0, z: 27, r: 5 }, { x: 0, z: 12, r: 5 }, { x: 0, z: -4, r: 5 }, { x: 12, z: -10, r: 5 }, { x: 11, z: -21, r: 4 },
  { ...MURAL, r: 7 }, { ...STONES.star, r: 6 }, { ...STONES.sun, r: 5 }, { ...STONES.moon, r: 5 }, { ...COLUMN_BASE, r: 3 }, ...ECHO_STEPS.map((s) => ({ x: s.x, z: s.z, r: 3 })), { x: 0, z: -50, r: 4 }, { ...SHRINE, r: 7 }, { x: 0, z: -62, r: 4 },
];
const RIMS_2: [number, number, number, number][] = [];
for (let x = -84; x <= 84; x += 2.7) {
  const j = noise(x * 1.7, 15) - 0.5, size = 2.6 + noise(x, 19) * 1.4;
  const edge = (z: number, gap: number) => { if (Math.hypot(x, z) < 84 && Math.abs(x - gap) > 4) RIMS_2.push([x + j, z + j * 0.8, size, -size * 0.27]); };
  edge(CHASM.south - 0.3, 0); edge(CHASM.north + 0.3, 0); edge(CLIFF.z + 1.2, 12);
}

export const FOREST_GATE_LAND: LandPlan = {
  id: 'ch1-forest-gate', seed: 29, trees: 92, rocks: 38, shape,
  paths: [[0, 64, 0, 46], [0, 31, 0, 10], [0, -1, 11, -9], [11, -19, 1, -23], [2, -28, 21, -36], [-2, -28, -19, -40], [0, -29, 2, -42], [1, -46, 0, -53], [0, -59, 0, -68]],
  free: (x, z, gap) => KEEP.every((p) => near(x, z, p) > p.r + 1 + gap) && Math.abs(z - WALL.z) > WALL.half + 3 + gap && Math.abs(z - DOOR.z) > DOOR.half + 3 + gap
    && !(z < CHASM.south + 3 + gap && z > CHASM.north - 3 - gap) && Math.abs(z - CLIFF.z) > 3 + gap,
  solids: S,
  finds: [
    { id: 'relic-sun-disc', x: -15, z: 19, hidden: false, era: 'past' }, { id: 'log-clearing', x: 9, z: 23, hidden: false },
    { id: 'shard-echo', x: ECHO_STEPS[1].x, z: ECHO_STEPS[1].z, y: ECHO_STEPS[1].y + 0.9, hidden: false },
    { id: 'memory-awakening', x: 4.5, z: -26, hidden: true }, { id: 'memory-ledge', x: ECHO_STEPS[2].x, z: ECHO_STEPS[2].z, y: ECHO_STEPS[2].y + 0.9, hidden: true },
    { id: 'memory-fracture', x: 5, z: -65, hidden: true },
  ],
  paved: [{ x: 0, z: 27, r: 4 }, { x: 0, z: WALL.z, r: 4 }, { ...MURAL, r: 5 }, ...Object.values(STONES).map((p) => ({ x: p.x, z: p.z, r: 3.4 })), { x: 0, z: DOOR.z, r: 3.6 }, { ...SHRINE, r: 6 }],
  rims: RIMS_2,
  anchors: [
    { world: 'aetheria', x: 0, z: 29, y: 0, name: 'The far side of the chasm' }, { world: 'aetheria', x: 0, z: 49, y: 0, name: 'This side of the chasm' },
    { world: 'aetheria', x: STONES.star.x - 5, z: STONES.star.z, y: T, name: 'The star stone' }, { world: 'aetheria', x: STONES.sun.x + 3, z: STONES.sun.z, y: T, name: 'The sun stone' }, { world: 'aetheria', x: 2, z: -40.5, y: T, name: 'The moon stone' },
  ],
  places: [
    { id: 'cp-start', world: 'aetheria', x: 0, y: 0, z: 64, fx: 0, fz: -1 },
    { id: 'cp-chasm', world: 'aetheria', x: 3, y: 0, z: 50, fx: -0.3, fz: -0.95 },
    { id: 'cp-clearing', world: 'aetheria', x: 0, y: 0, z: 27, fx: 0, fz: -1 },
    { id: 'cp-shrine', world: 'aetheria', x: 9, y: T, z: -21, fx: -0.9, fz: -0.4 },
    { id: 'cp-door', world: 'aetheria', x: 0, y: T, z: -62, fx: 0, fz: -1 },
  ],
};
