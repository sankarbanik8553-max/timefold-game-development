/**
 * OPEN TEST PLACE: the land itself, as numbers. No Three.js here, so the rules run headless.
 * x and z lie on the ground, y points up; metres. Heights come from one grid that the picture uses too.
 */
export type World = 'aetheria' | 'underfold';
export type Era = 'past' | 'present';
export interface V3 { x: number; y: number; z: number }

export type Look = 'pillar' | 'trunk' | 'rock' | 'dais' | 'island' | 'bridge' | 'terrace' | 'stone';
/** An upright round body, or a box (`hx`,`hz`: half sizes). Its top can be stood on. */
export interface Solid { world: World; look: Look; x: number; z: number; y0: number; y1: number; r: number; hx?: number; hz?: number; /** Stands only in this age. */ era?: Era; /** Not there now: an opened door, a step only Echo Sight shows. */ gone?: boolean; /** Comes and goes with Echo Sight: no place to come back to after a fall. */ fleeting?: boolean }

export const HALF_SIZE = 96, CELL = 1.25;
const N = Math.round((HALF_SIZE * 2) / CELL) + 1;

export const SPAWN = { x: 0, z: 44 };
export const PLAZA = { x: 0, z: 0, r: 11 };
export const BRIDGE_ISLE = { x: -46, z: -2, r: 11, moat: 32 };
export const ARENA = { x: 0, z: -46, r: 13.5 };
export const GARDEN = { x: 46, z: 6, r: 8, top: 11 };
/** Lower than this someone has fallen. */
export const FALL_Y = -8;

export function rnd(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smooth = (lo: number, hi: number, v: number) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };

const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

const dist = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);

function shape(x: number, z: number): number {
  let h = (noise(x * 0.05 + 9, z * 0.05 + 3) - 0.45) * 5 + (noise(x * 0.16, z * 0.16) - 0.5) * 0.9;
  for (const [p, r] of [[PLAZA, 11], [SPAWN, 6], [ARENA, 14.5], [BRIDGE_ISLE, 40]] as const) h *= smooth(r - 2, r + 9, dist(x, z, p));
  // the hills around: too steep to climb, so the place has an end that looks like one
  const edge = Math.hypot(x, z);
  h += 26 * smooth(79, 95, edge) + 3 * smooth(79, 95, edge) * noise(x * 0.2, z * 0.2);
  const g = dist(x, z, GARDEN) + (noise(x * 0.4, z * 0.4) - 0.5) * 1.1;
  h += (GARDEN.top - h) * smooth(GARDEN.r + 2.6, GARDEN.r + 0.2, g);
  const m = dist(x, z, BRIDGE_ISLE);
  const ravine = smooth(BRIDGE_ISLE.r, BRIDGE_ISLE.r + 2.4, m) * smooth(BRIDGE_ISLE.moat + 0.4, BRIDGE_ISLE.moat - 2, m);
  return h + (-17 - h) * ravine;
}

const raise = (h: (x: number, z: number) => number): Float32Array => {
  const g = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = h(i * CELL - HALF_SIZE, j * CELL - HALF_SIZE);
  return g;
};
let grid = raise(shape);

/** Ground height, along the very triangles that are drawn. */
export function terrain(x: number, z: number): number {
  const fx = clamp((x + HALF_SIZE) / CELL, 0, N - 1.001), fz = clamp((z + HALF_SIZE) / CELL, 0, N - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
  const a = grid[k], b = grid[k + 1], c = grid[k + N], d = grid[k + N + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export const steepness = (x: number, z: number) => Math.hypot(terrain(x + 0.5, z) - terrain(x - 0.5, z), terrain(x, z + 0.5) - terrain(x, z - 0.5));

const S: Solid[] = [];
const round = (look: Look, x: number, z: number, r: number, y0: number, y1: number, world: World = 'aetheria') => { S.push({ world, look, x, z, r, y0, y1 }); };

// --- plaza, arena and garden
round('dais', 0, 0, 3.2, -1, 0.32);
export const PLAZA_PILLARS = [0, 1, 2, 3, 4, 5].map((k) => ({ x: Math.cos(k * 1.047 + 0.52) * 8.6, z: Math.sin(k * 1.047 + 0.52) * 8.6 }));
PLAZA_PILLARS.forEach((p, k) => round('pillar', p.x, p.z, 0.62, -0.5, [5.4, 3.1, 4.6, 5.4, 2.2, 4][k]));
export const ARENA_PILLARS = Array.from({ length: 9 }, (_, k) => k * 0.6283 + 1.885 + 0.6283).map((a) => ({ x: ARENA.x + Math.cos(a) * 13, z: ARENA.z + Math.sin(a) * 13 }));
ARENA_PILLARS.forEach((p, k) => round('pillar', p.x, p.z, 0.75, -0.5, [4.6, 5.6, 3.2, 5.6, 4.2, 5.6, 2.6, 5.6, 4.6][k]));

// --- the broken bridge: two halves, 13 m apart
const slab = (x0: number, x1: number) => {
  for (let x = x0; x < x1 - 0.01; x += 1.25) S.push({ world: 'aetheria', look: 'bridge', x: x + 0.625, z: BRIDGE_ISLE.z, hx: 0.625, hz: 1.7, r: 0, y0: -0.75, y1: 0.16 });
};
slab(-18, -13);
slab(-36, -31);

// --- trees and rocks, kept off the paths and the places where something happens
export interface Plant { x: number; z: number; y: number; size: number; turn: number; kind: number }
export let PATHS: readonly (readonly [number, number, number, number])[] = [[0, 44, 0, 10], [0, -10, 0, -34], [-10, -1, -14, -2], [10, 1, 33, 5]];
export function pathMask(x: number, z: number): number {
  let best = 99;
  for (const [ax, az, bx, bz] of PATHS) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return smooth(2.6, 1.2, best + (noise(x * 0.5, z * 0.5) - 0.5) * 1.6);
}
const clear = (x: number, z: number, gap: number) =>
  dist(x, z, PLAZA) > 13 + gap && dist(x, z, ARENA) > 17 + gap && dist(x, z, SPAWN) > 6 + gap && dist(x, z, GARDEN) > 13 + gap && dist(x, z, BRIDGE_ISLE) > 34 + gap
  && pathMask(x, z) < 0.02 && pathMask(x + 2.4, z) < 0.05 && pathMask(x - 2.4, z) < 0.05;

export let TREES: Plant[] = [], ROCKS: Plant[] = [];
{
  const r = rnd(41);
  for (let n = 0; n < 900 && TREES.length < 74; n++) {
    const x = (r() - 0.5) * 164, z = (r() - 0.5) * 164, size = 0.8 + r() * 0.5, turn = r() * 6.28, kind = Math.floor(r() * 4);
    if (Math.hypot(x, z) > 82 || !clear(x, z, 0) || steepness(x, z) > 0.9 || TREES.some((t) => dist(x, z, t) < 6)) continue;
    const y = terrain(x, z);
    TREES.push({ x, z, y, size, turn, kind });
    round('trunk', x, z, 0.5 * size, y - 1, y + 9);
  }
  for (let n = 0; n < 700 && ROCKS.length < 44; n++) {
    const x = (r() - 0.5) * 160, z = (r() - 0.5) * 160, size = 1.2 + r() * 2.2, turn = r() * 6.28, kind = Math.floor(r() * 4);
    if (Math.hypot(x, z) > 82 || !clear(x, z, 1) || TREES.some((t) => dist(x, z, t) < 3.5) || ROCKS.some((t) => dist(x, z, t) < 5)) continue;
    const y = terrain(x, z);
    ROCKS.push({ x, z, y, size, turn, kind });
    round('rock', x, z, size * 0.36, y - 1, y + size * 0.42);
  }
}

// --- the sky: islands to land on, three lights and the gate
export interface Isle { x: number; z: number; y: number; r: number }
export const ISLES: Isle[] = [
  { x: 0, z: -15, y: 27, r: 7 }, { x: 30, z: -30, y: 34, r: 6 }, { x: -30, z: -38, y: 40, r: 6 }, { x: 8, z: -62, y: 46, r: 6.5 }, { x: 0, z: -92, y: 50, r: 7.5 },
];
ISLES.forEach((i) => round('island', i.x, i.z, i.r, i.y - 2.4, i.y));
export const SKY_LIGHTS = ISLES.slice(1, 4).map((i, k) => ({ id: `sky${k + 1}`, x: i.x, y: i.y + 1.6, z: i.z }));
/** The gate stands across the way; flying through it leads to the other world at the same spot. */
export const GATE = { x: 0, y: 56.5, z: -100, r: 4.6 };
/** Flight belongs to the sky: it starts in the column of light and ends down here. */
export const SKY_FLOOR = 15;
export const COLUMN = { x: 0, z: 0, r: 2.6 };

// --- the Underfold behind the gate
const terrace = (x: number, z: number, hx: number, hz: number, y: number) => {
  for (let i = -hx; i < hx - 0.01; i += 2) for (let j = -hz; j < hz - 0.01; j += 2) S.push({ world: 'underfold', look: 'terrace', x: x + i + 1, z: z + j + 1, hx: 1, hz: 1, r: 0, y0: y - 0.8, y1: y });
};
terrace(0, -118, 6, 6, 50);
terrace(-26, -138, 5, 4, 57);
terrace(24, -150, 5, 5, 47);
terrace(0, -186, 7, 7, 58);
export const UNDER_GOAL = { x: 0, y: 59.6, z: -186 };

export let SOLIDS: readonly Solid[] = S;

// ---------------------------------------------------------------- questions the rules ask
/** Solids by 8 m square, so a step only looks at its neighbours. */
const near = new Map<string, Solid[]>();
const sortIn = (list: readonly Solid[]) => { near.clear(); for (const s of list) {
  const rx = s.hx ?? s.r, rz = s.hz ?? s.r;
  for (let i = Math.floor((s.x - rx - 1) / 8); i <= Math.floor((s.x + rx + 1) / 8); i++) for (let j = Math.floor((s.z - rz - 1) / 8); j <= Math.floor((s.z + rz + 1) / 8); j++) {
    const k = `${s.world[0]}${i},${j}`;
    if (!near.has(k)) near.set(k, []);
    near.get(k)!.push(s);
  }
} };
sortIn(S);
/** The age the land is in: some stones, trees and bridges stand in one age only. */
let age: Era = 'present';
export const setAge = (e: Era): void => { age = e; };
const here = (s: Solid) => !s.gone && (s.era === undefined || s.era === age);
const NONE: Solid[] = [];
export const around = (w: World, x: number, z: number): readonly Solid[] => near.get(`${w[0]}${Math.floor(x / 8)},${Math.floor(z / 8)}`) ?? NONE;
const covers = (s: Solid, x: number, z: number) => (s.hx !== undefined ? Math.abs(x - s.x) <= s.hx && Math.abs(z - s.z) <= s.hz! : Math.hypot(x - s.x, z - s.z) <= s.r);

/** The highest ground at or below `feet` + `step`. −Infinity: nothing under here. */
export function groundAt(w: World, x: number, z: number, feet = Infinity, step = 0.55): number {
  let top = w === 'aetheria' && Math.abs(x) < HALF_SIZE && Math.abs(z) < HALF_SIZE ? terrain(x, z) : -Infinity;
  for (const s of around(w, x, z)) if (here(s) && s.look !== 'trunk' && covers(s, x, z) && s.y1 <= feet + step) top = Math.max(top, s.y1);
  return top;
}

/** Is he held up by something built or lying there, rather than by the ground itself? */
export const onStone = (w: World, x: number, z: number, y: number): boolean =>
  around(w, x, z).some((s) => here(s) && s.look !== 'trunk' && covers(s, x, z) && Math.abs(s.y1 - y) < 0.03);

/** Push a round body out of whatever it has walked into. */
export function pushOut(w: World, p: V3, r: number, height: number, step = 0.5): void {
  for (const s of around(w, p.x, p.z)) {
    if (!here(s) || p.y + height <= s.y0 || p.y + step >= s.y1) continue;
    if (s.hx !== undefined) {
      const dx = p.x - s.x, dz = p.z - s.z, ox = s.hx + r - Math.abs(dx), oz = s.hz! + r - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) p.x += Math.sign(dx || 1) * ox; else p.z += Math.sign(dz || 1) * oz;
    } else {
      const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 0.001, o = s.r + r - d;
      if (o > 0) { p.x += (dx / d) * o; p.z += (dz / d) * o; }
    }
  }
}

/** First thing a look from `o` along `d` (unit) meets, at most `max` metres away. */
export function rayHit(w: World, o: V3, d: V3, max: number): { x: number; y: number; z: number; t: number } | null {
  let was = 0;
  for (let t = 0.5; t <= max; t += 0.6) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (solidAt(w, x, y, z)) {
      let lo = was, hi = t;
      for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (solidAt(w, o.x + d.x * m, o.y + d.y * m, o.z + d.z * m)) hi = m; else lo = m; }
      return { x: o.x + d.x * hi, y: o.y + d.y * hi, z: o.z + d.z * hi, t: hi };
    }
    was = t;
  }
  return null;
}
export function solidAt(w: World, x: number, y: number, z: number): boolean {
  if (w === 'aetheria' && y < 34 && Math.abs(x) < HALF_SIZE && Math.abs(z) < HALF_SIZE && y < terrain(x, z)) return true;
  for (const s of around(w, x, z)) if (here(s) && y > s.y0 && y < s.y1 && covers(s, x, z)) return true;
  return false;
}

// ---------------------------------------------------------------- things to find
export interface Find { id: string; world: World; x: number; y: number; z: number; hidden: boolean; /** Lies there only in this age. */ era?: Era }
const find = (id: string, x: number, z: number, hidden = false, world: World = 'aetheria', y = groundAt(world, x, z) + 1): Find => ({ id, world, x, y, z, hidden });
export let FINDS: Find[] = [
  find('s1', 6, 30), find('s2', -9, 22), find('s3', 14, 4), find('s4', -17, -2), find('s5', -52, 3), find('s6', -8, -52),
  find('s7', 20, -24), find('s8', 41, 2), find('s9', 12, 58), find('s10', -24, 48),
  find('h1', -40, 4, true), find('h2', 50, 10, true), find('h3', 30, 34, true),
];
/** Places a look snaps to, so a thumb on glass can aim as well as a mouse. */
export interface Anchor { world: World; x: number; z: number; y: number; name: string }
/** Bare stone floors where nothing grows. */
export let PAVED: readonly { x: number; z: number; r: number }[] = [{ x: 0, z: 0, r: 10 }, { x: 0, z: -46, r: 12.6 }];
export let ANCHORS: readonly Anchor[] = [
  { world: 'aetheria' as World, x: -32.2, z: -2, y: 0.16, name: 'The far half of the bridge' },
  { world: 'aetheria' as World, x: -16.8, z: -2, y: 0.16, name: 'The near half of the bridge' },
  { world: 'aetheria' as World, x: 40.5, z: 5.3, y: 11, name: 'The high garden' },
  { world: 'aetheria' as World, x: 0, z: -34, y: 0, name: 'The ring of stones' },
  { world: 'aetheria' as World, x: 0, z: 6, y: 0, name: 'The plaza' },
  ...ISLES.map((i) => ({ world: 'aetheria' as World, x: i.x, z: i.z + i.r - 1.5, y: i.y, name: 'A floating island' })),
  ...([[0, -114, 50], [-26, -136, 57], [24, -147, 47], [0, -181, 58]] as const).map(([x, z, y]) => ({ world: 'underfold' as World, x, z, y, name: 'A place that might have been' })),
];
export type GoalId = 'bridge' | 'ring' | 'garden';
export const GOALS: readonly { id: GoalId; x: number; y: number; z: number; name: string }[] = [
  { id: 'bridge', x: -46, y: 0, z: -2, name: 'The lost bridge' },
  { id: 'ring', x: 0, y: 0, z: -46, name: 'The ring of stones' },
  { id: 'garden', x: 46.5, y: 11, z: 6, name: 'The high garden' },
];

/** Waystones: where a journey can start again. */
export interface Place { id: string; world: World; x: number; y: number; z: number; fx: number; fz: number }
export let PLACES: readonly Place[] = [
  { id: 'start', world: 'aetheria', x: 0, y: 0, z: 44, fx: 0, fz: -1 },
  { id: 'plaza', world: 'aetheria', x: 4.2, y: 0, z: 5.6, fx: 0, fz: -1 },
  { id: 'bridge', world: 'aetheria', x: -11.6, y: 0, z: -2, fx: -1, fz: 0 },
  { id: 'isle', world: 'aetheria', x: -42, y: 0, z: -2, fx: -1, fz: 0 },
  { id: 'ring', world: 'aetheria', x: 0, y: 0, z: -31, fx: 0, fz: -1 },
  { id: 'cliff', world: 'aetheria', x: 31, y: 2, z: 4.8, fx: 1, fz: 0.05 },
  { id: 'garden', world: 'aetheria', x: 42, y: 11, z: 6, fx: 1, fz: 0 },
  { id: 'sky', world: 'aetheria', x: 0, y: 27, z: -12, fx: 0, fz: -1 },
  { id: 'gate', world: 'aetheria', x: 0, y: 50, z: -89, fx: 0, fz: -1 },
  { id: 'under', world: 'underfold', x: 0, y: 50, z: -115, fx: 0, fz: -1 },
];

// ---------------------------------------------------------------- other lands
/** A level supplies its own land in the same terms. */
export interface LandPlan {
  id: string;
  shape(x: number, z: number): number;
  paths: typeof PATHS;
  /** May something grow here? `gap`: room it needs. */
  free(x: number, z: number, gap: number): boolean;
  solids: readonly Solid[];
  trees: number; rocks: number; seed: number;
  finds: readonly (Omit<Find, 'world' | 'y'> & { y?: number })[];
  anchors: readonly Anchor[];
  paved: typeof PAVED;
  /** Rocks along edges, so that no edge is a ruler's line: x, z, size, y of the foot. */
  rims: readonly (readonly [number, number, number, number])[];
  places: readonly Place[];
}
export let LAND = 'open-place';
export let RIMS: LandPlan['rims'] = [];

/** Lay out this land. Once per page, before anything is built on it. */
export function useLand(plan: LandPlan): void {
  LAND = plan.id;
  age = 'present';
  PATHS = plan.paths;
  grid = raise(plan.shape);
  const list: Solid[] = [...plan.solids], trees: Plant[] = [], rocks: Plant[] = [], r = rnd(plan.seed);
  const body = (look: Look, x: number, z: number, rad: number, y0: number, y1: number) => { list.push({ world: 'aetheria', look, x, z, r: rad, y0, y1 }); };
  for (let n = 0; n < 1400 && trees.length < plan.trees; n++) {
    const x = (r() - 0.5) * 170, z = (r() - 0.5) * 170, size = 0.8 + r() * 0.5, turn = r() * 6.28, kind = Math.floor(r() * 4);
    if (Math.hypot(x, z) > 84 || !plan.free(x, z, 0) || pathMask(x, z) > 0.02 || steepness(x, z) > 0.9 || trees.some((t) => dist(x, z, t) < 5.2)) continue;
    const y = terrain(x, z);
    trees.push({ x, z, y, size, turn, kind });
    body('trunk', x, z, 0.5 * size, y - 1, y + 9);
  }
  for (let n = 0; n < 900 && rocks.length < plan.rocks; n++) {
    const x = (r() - 0.5) * 164, z = (r() - 0.5) * 164, size = 1.2 + r() * 2.2, turn = r() * 6.28, kind = Math.floor(r() * 4);
    if (Math.hypot(x, z) > 84 || !plan.free(x, z, 1) || pathMask(x, z) > 0.02 || steepness(x, z) > 1.2 || trees.some((t) => dist(x, z, t) < 3.5) || rocks.some((t) => dist(x, z, t) < 5)) continue;
    const y = terrain(x, z);
    rocks.push({ x, z, y, size, turn, kind });
    body('rock', x, z, size * 0.36, y - 1, y + size * 0.42);
  }
  TREES = trees; ROCKS = rocks; SOLIDS = list;
  sortIn(list);
  PAVED = plan.paved; RIMS = plan.rims; ANCHORS = plan.anchors; PLACES = plan.places;
  FINDS = plan.finds.map((f) => ({ ...f, world: 'aetheria', y: f.y ?? groundAt('aetheria', f.x, f.z) + 1 }));
}
