import { noise, smooth, type Era, type LandPlan, type Look, type Solid } from '../land';

/** Level 4 as open land (docs/OPEN_CHAPTER_1.md). South is +z, where Aaron and Aerin arrive; the forest's edge is in the north. */
export const START = { x: 0, z: 66 };
/** A block of old stone with the Sun root on its roof and a hidden hollow inside. */
export const SUN_ROCK = { x: -25, z: 38, half: 5, top: 4.4 };
export const SUN_STAIRS = [{ x: -17.4, z: 38, y: 1.2 }, { x: -18.9, z: 40.3, y: 2.4 }, { x: -18.9, z: 42.6, y: 3.5 }];
export const POD_SUN = { x: -22, z: 48 };
export const SUN_VINES = [{ x: -23, z: 45.8, y: 1.4 }, { x: -25.4, z: 45.4, y: 2.8 }, { x: -27.4, z: 44.6, y: 3.8 }];
/** The Moon root stands on an island in a pit. */
export const MOON_ISLE = { x: 25, z: 38, r: 5.5, moat: 13 };
export const POD_MOON = { x: 9.5, z: 40 };
/** The wall before the Star root, its root-bound door, and a saddle Echo Sight leads to. */
export const STAR_WALL = { z: 17, half: 3.4, top: 10, gap: 2.4 };
export const SADDLE = { x: -11, w: 2.4, y: 4.4 };
export const STAR_STEPS = [{ x: -11, z: 24.6, y: 1.2 }, { x: -11.6, z: 22.4, y: 2.4 }, { x: -11, z: 20.4, y: 3.5 }];
export const POD_STAR = { x: 4.5, z: 24 };
export const ROOTS = {
  sun: { x: -25, z: 37, y: SUN_ROCK.top, marks: 1 }, moon: { x: 26, z: 38, y: 0, marks: 2 }, star: { x: 6, z: 8, y: 0, marks: 3 },
} as const;
export type Root = keyof typeof ROOTS;
export const HEART_WALL = { z: -2, half: 3.4, top: 11, gap: 2.4 };
/** The oldest tree of Aetheria. */
export const HEART = { x: 0, z: -14.5, r: 2.6 };
/** The Fracture Rift. South half: stones whole in the Past. North half: stones that exist only now. */
export const RIFT = { south: -25, north: -47 };
export const PAST_STONES = [{ x: 0, z: -27.1 }, { x: 0.6, z: -30.1 }];
export const ANCHOR_B = { x: 0, z: -34.8, r: 2.7 };
export const NOW_STONES = [{ x: -0.4, z: -40.2 }];
export const ANCHOR_C = { x: 0, z: -45.3, r: 2.4 };
export const THORNS = [{ x: -4, z: -58 }, { x: 4.5, z: -61.5 }];
export const EDGE = { x: 0, z: -71 };

const near = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
const cut = (z: number, south: number, north: number) => smooth(south + 0.2, south - 1.6, z) * smooth(north - 0.2, north + 1.6, z);
const wall = (x: number, z: number, w: { z: number; half: number; gap: number }, n: number) =>
  smooth(w.half + 1.6, w.half - 1.2, Math.abs(z - w.z + (noise(x * 0.3, n) - 0.5) * 1.4)) * smooth(w.gap, w.gap + 1.5, Math.abs(x));

function shape(x: number, z: number): number {
  const isle = near(x, z, MOON_ISLE);
  let calm = smooth(MOON_ISLE.moat + 1, MOON_ISLE.moat + 8, isle);
  for (const [p, r] of [[START, 7], [SUN_ROCK, 11], [{ x: -21, z: 46 }, 6], [{ x: 0, z: 24 }, 5], [{ x: 6, z: 32 }, 5], [{ x: -11, z: 23 }, 5], [{ x: 0, z: 8 }, 9], [HEART, 8], [{ x: 0, z: -58 }, 11], [EDGE, 7]] as const) calm *= smooth(r - 2, r + 8, near(x, z, p));
  for (const w of [STAR_WALL, HEART_WALL]) if (Math.abs(z - w.z) < 8) calm *= smooth(1.5, 7, Math.abs(x));
  for (const e of [RIFT.south, RIFT.north]) calm *= smooth(2.5, 8, Math.abs(z - e));
  let h = ((noise(x * 0.05 + 61, z * 0.05 + 23) - 0.45) * 3.8 + (noise(x * 0.17, z * 0.17) - 0.5) * 0.7) * calm;
  const low = smooth(SADDLE.w + 1.6, SADDLE.w, Math.abs(x - SADDLE.x)), high = STAR_WALL.top + noise(x * 0.12, z * 0.12) * 3;
  h += wall(x, z, STAR_WALL, 4) * (high + (SADDLE.y - high) * low);
  h += wall(x, z, HEART_WALL, 8) * (HEART_WALL.top + noise(x * 0.12, z * 0.12) * 3);
  h += (27 + 3 * noise(x * 0.2, z * 0.2)) * smooth(79, 95, Math.hypot(x, z));
  const pit = smooth(MOON_ISLE.r - 0.2, MOON_ISLE.r + 1.5, isle) * smooth(MOON_ISLE.moat + 0.2, MOON_ISLE.moat - 1.5, isle);
  return h + (-17 - h) * Math.max(pit, cut(z, RIFT.south, RIFT.north));
}

const S: Solid[] = [];
const box = (look: Look, x: number, z: number, hx: number, hz: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, hx, hz, r: 0, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };
const round = (look: Look, x: number, z: number, r: number, y0: number, y1: number, era?: Era): Solid => { const s: Solid = { world: 'aetheria', look, x, z, r, y0, y1, ...(era ? { era } : {}) }; S.push(s); return s; };

// the Sun rock: walls, a roof, and a way in from the south that a rockfall closes in the Present
{
  const { x, z, half: h, top } = SUN_ROCK;
  box('terrace', x, z - h + 0.4, h, 0.4, -1, 3); box('terrace', x - h + 0.4, z, 0.4, h, -1, 3); box('terrace', x + h - 0.4, z, 0.4, h, -1, 3);
  for (const s of [-1, 1]) box('terrace', x + s * 3.1, z + h - 0.4, 1.9, 0.4, -1, 3);
  box('terrace', x, z, h, h, 3, top);
  box('rock', x, z + h + 0.6, 1.6, 1.1, -1, 2.8, 'present');
}
SUN_STAIRS.forEach((s) => box('stone', s.x, s.z, 1.15, 1.15, -1, s.y, 'past'));
export const SUN_SOLIDS: readonly Solid[] = SUN_VINES.map((s) => round('island', s.x, s.z, 1.15, s.y - 0.3, s.y));
/** Broken pillars: [x, z, radius, height now, height in the Past]. Drawn and solid from this one list. */
export const PILLARS: readonly (readonly [number, number, number, number, number])[] = [
  [SADDLE.x + 3.2, STAR_WALL.z + 7.4, 0.4, 2.2, 3.6],
  ...[2.2, 4.08].map((a) => [EDGE.x + Math.sin(a) * 4.8, EDGE.z + Math.cos(a) * 4.8, 0.45, 4.8, 4.8] as const),
];
for (const [x, z, r, h, whole] of PILLARS) { round('pillar', x, z, r + 0.08, -1, h); if (whole > h + 0.5) round('pillar', x, z, r + 0.08, h, whole, 'past'); }
for (const p of Object.values(ROOTS)) { round('dais', p.x, p.z, 1.5, p.y - 0.5, p.y + 0.25); round('pillar', p.x, p.z, 0.5, p.y, p.y + 1.7); }
// the ways to the Moon isle: a fallen log now, a bridge of roots once Aerin has grown it
for (let x = MOON_ISLE.x - MOON_ISLE.moat - 1.6; x < MOON_ISLE.x - MOON_ISLE.r + 2; x += 1.25) box('bridge', x + 0.625, 35, 0.625, 1.05, -1.1, 0.2, 'present');
export const MOON_BRIDGE: Solid[] = [];
for (let x = MOON_ISLE.x - MOON_ISLE.moat - 1; x < MOON_ISLE.x - MOON_ISLE.r + 1; x += 1.25) MOON_BRIDGE.push(box('bridge', x + 0.625, 40, 0.625, 1.4, -0.8, 0.1));
// the root-bound door and Aaron's way over the wall
for (const w of [STAR_WALL, HEART_WALL]) for (const s of [-1, 1]) box('stone', s * 3, w.z, 0.7, 1.3, -1, 6);
export const STAR_DOOR = box('terrace', 0, STAR_WALL.z, 2.4, 0.5, -1, 6);
export const HEART_DOOR = box('terrace', 0, HEART_WALL.z, 2.4, 0.5, -1, 6);
export const STAR_SOLIDS: readonly Solid[] = STAR_STEPS.map((s) => Object.assign(round('island', s.x, s.z, 1.3, s.y - 0.3, s.y), { fleeting: true }));
round('trunk', HEART.x, HEART.z, HEART.r, -1, 30);
// the rift
PAST_STONES.forEach((s) => round('island', s.x, s.z, 1.15, -0.5, 0, 'past'));
round('island', ANCHOR_B.x, ANCHOR_B.z, ANCHOR_B.r, -3, 0);
box('terrace', 0, ANCHOR_B.z - 1.9, 3.6, 0.35, -1, 7, 'past');
NOW_STONES.forEach((s) => round('island', s.x, s.z, 1.2, -0.5, 0, 'present'));
round('island', ANCHOR_C.x, ANCHOR_C.z, ANCHOR_C.r, -3, 0);
box('rock', 0, RIFT.north - 0.3, 7, 0.7, -1, 7, 'present');
round('dais', EDGE.x, EDGE.z, 2.8, -1, 0.3);

const KEEP: { x: number; z: number; r: number }[] = [
  { ...START, r: 6 }, { x: 0, z: 50, r: 5 }, { ...SUN_ROCK, r: 10 }, { x: -21, z: 47, r: 5 }, { x: MOON_ISLE.x, z: MOON_ISLE.z, r: 16 }, { ...POD_MOON, r: 3 }, { x: 0, z: 25, r: 5 }, { x: -11, z: 24, r: 4 }, { x: -11, z: 11, r: 4 },
  { x: 0, z: 8, r: 8 }, { ...HEART, r: 9 }, { x: 0, z: -23, r: 4 }, { x: 0, z: -58, r: 11 }, { ...EDGE, r: 6 },
];
const RIMS_4: [number, number, number, number][] = [];
for (let x = -84; x <= 84; x += 2.7) {
  const j = noise(x * 1.7, 35) - 0.5, size = 2.6 + noise(x, 39) * 1.4;
  for (const z of [RIFT.south - 0.3, RIFT.north + 0.3]) if (Math.hypot(x, z) < 84 && Math.abs(x) > 3.8) RIMS_4.push([x + j, z + j * 0.8, size, -size * 0.27]);
}
for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283, x = MOON_ISLE.x + Math.cos(a) * MOON_ISLE.moat, z = MOON_ISLE.z + Math.sin(a) * MOON_ISLE.moat; if (x > MOON_ISLE.x || Math.abs(z - 37.5) > 5.5) RIMS_4.push([x, z, 2.4 + noise(i, 3) * 1.2, -0.7]); }

export const HEARTWOOD_LAND: LandPlan = {
  id: 'ch1-heartwood', seed: 71, trees: 96, rocks: 32, shape,
  paths: [[0, 66, 0, 26], [-1, 48, -17, 45], [1, 42, 10, 38], [-1, 26, -10, 25], [0, 13, 0, 3], [-11, 12, -2, 9], [0, -6, 0, -10], [4, -15, 3, -23], [-3, -15, 0, -23], [0, -49, 0, -69]],
  free: (x, z, gap) => KEEP.every((p) => near(x, z, p) > p.r + 1 + gap) && [STAR_WALL, HEART_WALL].every((w) => Math.abs(z - w.z) > w.half + 3 + gap) && !(z < RIFT.south + 3 + gap && z > RIFT.north - 3 - gap),
  solids: S,
  finds: [
    { id: 'relic-ring', x: SUN_ROCK.x, z: SUN_ROCK.z - 2.4, y: 0.9, hidden: false }, { id: 'memory-pilgrims', x: 10, z: 34, hidden: true },
    { id: 'memory-heart', x: -5, z: -11, hidden: true }, { id: 'log-engine', x: 6.5, z: -17, hidden: false }, { id: 'shard-rift', x: ANCHOR_C.x, z: ANCHOR_C.z + 0.6, y: 1, hidden: false },
  ],
  paved: [{ x: 0, z: STAR_WALL.z, r: 3.6 }, { x: ROOTS.star.x, z: ROOTS.star.z, r: 3 }, { x: ROOTS.moon.x, z: ROOTS.moon.z, r: 3 }, { x: 0, z: HEART_WALL.z, r: 3.6 }, { ...EDGE, r: 5 }],
  rims: RIMS_4,
  anchors: [
    { world: 'aetheria', x: MOON_ISLE.x - 2.5, z: 41, y: 0, name: 'The Moon isle' }, { world: 'aetheria', x: 8, z: 42, y: 0, name: 'The forest path' },
  ],
  places: [
    { id: 'cp-start', world: 'aetheria', x: 0, y: 0, z: 66, fx: 0, fz: -1 },
    { id: 'cp-sun', world: 'aetheria', x: -14, y: 0, z: 46, fx: -0.9, fz: -0.4 },
    { id: 'cp-moon', world: 'aetheria', x: 6, y: 0, z: 32, fx: 1, fz: 0 },
    { id: 'cp-heart', world: 'aetheria', x: 0, y: 0, z: -7.5, fx: 0, fz: -1 },
    { id: 'cp-ward', world: 'aetheria', x: 0, y: 0, z: -34, fx: 0, fz: -1 },
    { id: 'cp-edge', world: 'aetheria', x: 0, y: 0, z: -51.5, fx: 0, fz: -1 },
  ],
};
