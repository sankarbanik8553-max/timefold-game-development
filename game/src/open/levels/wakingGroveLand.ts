import { noise, smooth, type Era, type LandPlan, type Look, type Solid } from '../land';

/** Level 1 as open land (docs/OPEN_CHAPTER_1.md). South is +z, where Aaron wakes; the overlook is in the north. */
export const START = { x: 0, z: 62, r: 9 };
export const ALTAR = { x: 0, z: 28, r: 9 };
/** A long wall of rock with one passage through it. */
export const RIDGE = { z: 13, half: 4.2, top: 9, gap: 2.6 };
export const GORGE = { south: 2, north: -11 };
export const OAK = { x: 14, z: -17 };
export const CLIFF = { z: -32, top: 6 };
export const CELLAR = { x: -26, z: -25, hx: 3.2, hz: 2.8 };
export const FOLD_STONE = { x: 0, z: -41 };
export const RAVINE = { south: -47, north: -60 };
export const OVERLOOK = { x: 0, z: -70 };
/** The great tree: standing in the Past, a bridge in the Present. */
export const GREAT_TREE = { x: -14, z: -13.5 };

const near = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);
const cut = (z: number, south: number, north: number) => smooth(south + 0.2, south - 1.6, z) * smooth(north - 0.2, north + 1.6, z);

function shape(x: number, z: number): number {
  const wild = (noise(x * 0.05 + 21, z * 0.05 + 8) - 0.45) * 3.6 + (noise(x * 0.17, z * 0.17) - 0.5) * 0.7;
  let calm = 1;
  for (const [p, r] of [[START, 9], [ALTAR, 10], [OVERLOOK, 9], [FOLD_STONE, 6], [CELLAR, 6], [OAK, 5]] as const) calm *= smooth(r - 2, r + 8, near(x, z, p));
  calm *= smooth(1.5, 7, Math.abs(z - RIDGE.z) < 8 ? Math.abs(x) : 9);
  // flat lips along the gorge, the ravine and the cliff, so both sides meet at one height
  for (const e of [GORGE.south, GORGE.north, RAVINE.south, RAVINE.north, CLIFF.z]) calm *= smooth(2.5, 8, Math.abs(z - e));
  let h = wild * calm;
  h += CLIFF.top * smooth(CLIFF.z + 0.9, CLIFF.z - 0.9, z + (noise(x * 0.35, 4) - 0.5) * 0.8 * smooth(4, 9, Math.abs(x - 12)));
  const wall = smooth(RIDGE.half + 1.6, RIDGE.half - 1.2, Math.abs(z - RIDGE.z + (noise(x * 0.3, 1) - 0.5) * 1.4)) * smooth(RIDGE.gap, RIDGE.gap + 1.5, Math.abs(x));
  h += wall * (RIDGE.top + noise(x * 0.12, z * 0.12) * 3);
  // the valley ends in hills too steep to climb
  const edge = Math.hypot(x, z);
  h += (26 + 3 * noise(x * 0.2, z * 0.2)) * smooth(79, 95, edge);
  const deep = Math.max(cut(z, GORGE.south, GORGE.north), cut(z, RAVINE.south, RAVINE.north));
  return h + (-17 - h) * deep;
}

const S: Solid[] = [];
const box = (look: Look, x: number, z: number, hx: number, hz: number, y0: number, y1: number, era?: Era) => { S.push({ world: 'aetheria', look, x, z, hx, hz, r: 0, y0, y1, ...(era ? { era } : {}) }); };
const round = (look: Look, x: number, z: number, r: number, y0: number, y1: number, era?: Era) => { S.push({ world: 'aetheria', look, x, z, r, y0, y1, ...(era ? { era } : {}) }); };

// clearing: old steps to try a jump on
box('stone', 7, 58, 1.4, 1.2, -1, 0.9);
box('stone', 9.8, 57.4, 1.3, 1.2, -1, 1.7);
// the altar and its ring
round('dais', ALTAR.x, ALTAR.z, 2.6, -1, 0.3);
export const RING = [0, 1, 2, 3, 4, 5].map((k) => ({ x: ALTAR.x + Math.cos(k * 1.047) * 7.6, z: ALTAR.z + Math.sin(k * 1.047) * 7.6, h: [4.6, 2.4, 3.8, 5.2, 4.4, 2] [k] }));
RING.forEach((p) => round('pillar', p.x, p.z, 0.6, -0.5, p.h));
// the passage
box('stone', -3.2, RIDGE.z, 0.7, 1.2, -1, 6);
box('stone', 3.2, RIDGE.z, 0.7, 1.2, -1, 6);
box('rock', 0, RIDGE.z, 3.9, 2.4, -1, 7, 'present');
// the great tree over the gorge. It fell to the south
for (let z = GREAT_TREE.z; z < GORGE.south + 2.6; z += 1.25) box('bridge', GREAT_TREE.x, z + 0.625, 1.05, 0.625, -1.1, 0.25, 'present');
round('trunk', GREAT_TREE.x, GREAT_TREE.z - 1.6, 1.25, -1, 24, 'past');
// the oak and the steps its roots lifted
round('trunk', OAK.x + 3.4, CLIFF.z + 7, 1.3, -1, 9);
export const ROOT_STEPS = [{ x: 12, z: -25.6, y: 1.3 }, { x: 12.6, z: -27.8, y: 2.6 }, { x: 11.6, z: -29.8, y: 3.9 }, { x: 12, z: -31.5, y: 5.2 }];
ROOT_STEPS.forEach((s) => box('stone', s.x, s.z, 1.5, 1.15, -1, s.y, 'present'));
// the cellar: four walls and a roof under the brambles; its door faces east
{
  const { x, z, hx, hz } = CELLAR;
  box('terrace', x, z - hz, hx + 0.3, 0.3, -1, 3);
  box('terrace', x, z + hz, hx + 0.3, 0.3, -1, 3);
  box('terrace', x - hx, z, 0.3, hz, -1, 3);
  box('terrace', x + hx, z - 2, 0.3, 0.9, -1, 3);
  box('terrace', x + hx, z + 2, 0.3, 0.9, -1, 3);
  box('terrace', x, z, hx + 0.5, hz + 0.5, 2.9, 3.4);
  box('rock', x + hx + 0.7, z, 1, 1.5, -1, 2.8, 'present');
}
round('pillar', FOLD_STONE.x, FOLD_STONE.z, 0.55, CLIFF.top - 0.5, CLIFF.top + 2.6);
// the walkway over the ravine: whole in the Past, two stumps in the Present
for (let z = RAVINE.north - 1.2; z < RAVINE.south + 1.2; z += 1.25) box('bridge', 6, z + 0.625, 1.5, 0.625, CLIFF.top - 0.9, CLIFF.top + 0.06, 'past');
box('bridge', 6, RAVINE.south - 0.4, 1.5, 1.2, CLIFF.top - 0.9, CLIFF.top + 0.06, 'present');
box('bridge', 6, RAVINE.north + 0.4, 1.5, 1.2, CLIFF.top - 0.9, CLIFF.top + 0.06, 'present');
round('dais', OVERLOOK.x, OVERLOOK.z, 2.8, CLIFF.top - 1, CLIFF.top + 0.3);

const PLACES_1 = [START, ALTAR, OVERLOOK, FOLD_STONE, CELLAR, OAK, { x: 6, z: -45, r: 4 }, { x: 6, z: -62, r: 4 }, { x: 12, z: -27, r: 4 }, { x: 12, z: -34, r: 3 }, { x: GREAT_TREE.x, z: 4, r: 4 }, { x: GREAT_TREE.x, z: -13, r: 4 }];

const RIMS_1: [number, number, number, number][] = [];
for (let x = -84; x <= 84; x += 2.7) {
  const j = noise(x * 1.7, 5) - 0.5, size = 2.6 + noise(x, 9) * 1.4;
  const edge = (z: number, gap: number, top = 0) => { if (Math.hypot(x, z) < 84 && Math.abs(x - gap) > 3.6) RIMS_1.push([x + j, z + j * 0.8, size, top - size * 0.27]); };
  edge(GORGE.south - 0.5, GREAT_TREE.x); edge(GORGE.north + 0.5, GREAT_TREE.x);
  edge(RAVINE.south - 0.3, 6, CLIFF.top); edge(RAVINE.north + 0.3, 6, CLIFF.top);
  if (Math.abs(x - 12) > 3.4) edge(CLIFF.z + 1.2, 999);
}
export const WAKING_GROVE_LAND: LandPlan = {
  id: 'ch1-waking-grove', seed: 17, trees: 96, rocks: 40, shape,
  paths: [[0, 62, 0, 32], [0, 24, 0, 8], [0, 7, -13, 5], [-13, -14, 11, -23], [-13, -14, -20, -25], [12, -35, 1, -40], [1, -42, 6, -45], [6, -62, 0, -68]],
  free: (x, z, gap) => PLACES_1.every((p) => near(x, z, p) > ('r' in p ? (p.r as number) : 6) + 1.5 + gap)
    && Math.abs(z - RIDGE.z) > RIDGE.half + 3 + gap && ![GORGE, RAVINE].some((g) => z < g.south + 3 + gap && z > g.north - 3 - gap) && Math.abs(z - CLIFF.z) > 3 + gap,
  solids: S,
  finds: [
    { id: 'log-altar', x: 5.2, z: 25, hidden: false }, { id: 'memory-bearer', x: -4.6, z: 32, hidden: true },
    { id: 'shard-roots', x: 19, z: -35.5, hidden: false }, { id: 'relic-seed-jar', x: CELLAR.x - 1.4, z: CELLAR.z, y: 1, hidden: false },
  ],
  paved: [{ ...ALTAR, r: 6.4 }, { x: OVERLOOK.x, z: OVERLOOK.z, r: 5 }, { x: 0, z: RIDGE.z, r: 3 }, { x: CELLAR.x, z: CELLAR.z, r: 3.4 }],
  rims: RIMS_1,
  anchors: [
    { world: 'aetheria', x: 0, z: -63, y: CLIFF.top, name: 'The far side of the ravine' },
    { world: 'aetheria', x: 0, z: -45, y: CLIFF.top, name: 'This side of the ravine' },
    { world: 'aetheria', x: 0, z: 34, y: 0, name: 'The altar' },
  ],
  places: [
    { id: 'cp-start', world: 'aetheria', x: 0, y: 0, z: 62, fx: 0, fz: -1 },
    { id: 'cp-altar', world: 'aetheria', x: 1.5, y: 0, z: 37, fx: 0, fz: -1 },
    { id: 'cp-hollow', world: 'aetheria', x: 0, y: 0, z: 6, fx: -0.9, fz: -0.4 },
    { id: 'cp-oak', world: 'aetheria', x: -9, y: 0, z: -15, fx: 0.9, fz: -0.4 },
    { id: 'cp-cliff', world: 'aetheria', x: 7, y: 6, z: -37.5, fx: -0.6, fz: -0.8 },
  ],
};
