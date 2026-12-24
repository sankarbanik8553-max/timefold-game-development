import type { Era } from '../time/TimeState';
import type { Power } from './moves';

/**
 * TEST ROOM ONLY. The course as data. Every x here is a place on the *unfolded* land; FoldWorld
 * works out where it is once some of the land has been folded away.
 *
 * Aetheria and the Underfold share the same map: the same x is the same place in both.
 */
export type Dim = 'aetheria' | 'underfold';

/** A strip of land that can be folded: `a` and `b` are its two creases. */
export interface FoldDef { id: string; a: number; b: number; /** Opens again by itself after this many seconds. */ hold?: number }
export const FOLDS: readonly FoldDef[] = [
  { id: 'chasm', a: 96, b: 120 },
  { id: 'ambush', a: 134, b: 146 },
  { id: 'twin', a: 236, b: 266 },
  { id: 'breath', a: 292, b: 316, hold: 7 },
];

/** When something is there: a mended fragment, a possibility seen with Echo Sight, a wall Echo Sight sees through, a deed done. */
export type Condition = { fragment: string } | { possible: true } | { veil: true } | { flag: string };

export type Look = 'ground' | 'cliff' | 'slab' | 'wall' | 'gate' | 'veil' | 'fragment' | 'possible' | 'leaf' | 'crease' | 'pillar';

export interface SolidDef {
  id: string;
  x0: number; x1: number; y0: number; y1: number;
  z0: number; z1: number;
  dim: Dim;
  look: Look;
  era?: Era;
  when?: Condition;
  /** Lies on the strip of this fold and goes with it. */
  strip?: string;
  climb: boolean;
}

const S: SolidDef[] = [];
let n = 0;
type Extra = Partial<Pick<SolidDef, 'era' | 'when' | 'strip' | 'climb' | 'z0' | 'z1' | 'id'>>;
const put = (dim: Dim, look: Look, x0: number, x1: number, y0: number, y1: number, e: Extra = {}) =>
  S.push({ id: `s${n++}`, dim, look, x0, x1, y0, y1, z0: -4, z1: 4, climb: look === 'cliff' || look === 'ground', ...e });
const A = 'aetheria', U = 'underfold';
/** Which paths a wall closes. Low enough to see a hero behind it, too high to jump. */
const NOT_FAR = { z0: -1.2, z1: 4 }, NOT_NEAR = { z0: -4, z1: 1.2 };
const lane = (i: number) => ({ z0: -3.6 + i * 2.4, z1: -1.2 + i * 2.4 });

// ---- 1. Three Paths
put(A, 'ground', -8, 42, -2, 0);
put(A, 'cliff', -9, -8, -2, 9, { climb: false });
put(A, 'wall', 8, 9.2, 0, 2.4, NOT_FAR);
put(A, 'wall', 14, 15.2, 0, 2.4, NOT_NEAR);
put(A, 'pillar', 22, 23, 0, 2.6, lane(2));
put(A, 'gate', 33.6, 34.4, 0, 9, { era: 'present' });
// ---- 2. Sky Moves
put(A, 'cliff', 42, 50, -2, 4.2);
put(A, 'cliff', 58, 64, -2, 4.2);
put(A, 'cliff', 70, 75, -2, 4.2);
put(A, 'ground', 86, 96, -2, 0);
put(A, 'veil', 90.6, 91.4, 0, 9, { when: { veil: true } });
// ---- 3. The Fold
put(A, 'ground', 120, 134, -2, 0);
put(A, 'crease', 134, 146, -0.6, 0, { strip: 'ambush' });
put(A, 'ground', 146, 156, -2, 0);
put(A, 'cliff', 156, 208, -2, 16, { climb: false });
// ---- 4. The Underfold
put(U, 'wall', 146, 147, 0, 9);
put(U, 'ground', 146, 160, -1.2, 0);
for (const [i, x] of [160.4, 168, 175.6].entries()) put(U, 'fragment', x, x + 6, -0.5, 0, { when: { fragment: 'street' }, id: `street-${i}` });
put(U, 'ground', 182, 194, -1.2, 0);
put(U, 'possible', 194, 200.8, -0.4, 0, { when: { possible: true }, ...lane(0) });
put(U, 'possible', 200, 207.4, -0.4, 0, { when: { possible: true }, ...lane(1) });
put(U, 'possible', 206.6, 214, -0.4, 0, { when: { possible: true }, ...lane(2) });
put(U, 'ground', 214, 236, -1.2, 0);
put(U, 'leaf', 224.5, 227.5, 1.9, 2.2, { when: { flag: 'seed' } });
put(U, 'leaf', 228, 231, 4.2, 4.5, { when: { flag: 'seed' } });
// ---- 5. One act, two worlds
put(A, 'ground', 208, 236, -2, 0);
put(A, 'ground', 266, 284, -2, 0);
// ---- 6. Everything together
put(A, 'cliff', 284, 292, -2, 4.2);
put(A, 'cliff', 316, 322, -2, 4.2);
put(A, 'wall', 318, 319, 4.2, 6.6, NOT_FAR);
put(A, 'cliff', 331, 336, -2, 4.2);
put(A, 'ground', 347, 362, -2, 0);
put(A, 'cliff', 361.5, 362.5, 0, 9, { climb: false });
export const SOLIDS: readonly SolidDef[] = S;

/** Rune walls to run along (Aetheria, behind the far path). */
export const PANELS = [
  { x0: 49, x1: 59.6, y0: 3.6, y1: 9 },
  { x0: 321, x1: 332.6, y0: 3.6, y1: 9 },
] as const;

export interface FragmentDef { id: string; x0: number; x1: number; seconds: number }
export const FRAGMENTS: readonly FragmentDef[] = [{ id: 'street', x0: 160, x1: 182, seconds: 9 }];

export interface PortalDef { id: string; x: number; name: string }
export const PORTALS: readonly PortalDef[] = [{ id: 'cliff', x: 151, name: 'the Underfold' }, { id: 'twin', x: 219, name: 'the Underfold' }];

/** Stones that pull a fold. `cracked`: it only answers in the other world. */
export interface StoneDef { fold: string; x: number; dim: Dim; cracked?: boolean }
export const STONES: readonly StoneDef[] = [
  { fold: 'chasm', x: 93.4, dim: A }, { fold: 'chasm', x: 122.4, dim: A },
  { fold: 'ambush', x: 130.6, dim: A },
  { fold: 'twin', x: 233, dim: U }, { fold: 'twin', x: 233, dim: A, cracked: true },
  { fold: 'breath', x: 289, dim: A },
];
export const SEED = { x: 226, dim: A as Dim, flag: 'seed' };

export interface CheckpointDef { id: string; x: number; y: number; dim: Dim; grants?: Power; part: number }
export const CHECKPOINTS: readonly CheckpointDef[] = [
  { id: 'c0', x: 0, y: 0, dim: A, part: 0 },
  { id: 'c1', x: 18, y: 0, dim: A, part: 0 },
  { id: 'c2', x: 37, y: 0, dim: A, grants: 'wall', part: 1 },
  { id: 'c3', x: 60, y: 4.2, dim: A, grants: 'dash', part: 1 },
  { id: 'c4', x: 71.4, y: 4.2, dim: A, grants: 'glide', part: 1 },
  { id: 'c5', x: 88, y: 0, dim: A, grants: 'fold', part: 2 },
  { id: 'c6', x: 125, y: 0, dim: A, part: 2 },
  { id: 'c7', x: 148, y: 0, dim: A, part: 3 },
  { id: 'c8', x: 184, y: 0, dim: U, part: 3 },
  { id: 'c9', x: 216, y: 0, dim: U, part: 4 },
  { id: 'c10', x: 268, y: 0, dim: A, part: 5 },
  { id: 'c11', x: 286, y: 4.2, dim: A, part: 5 },
  { id: 'c12', x: 333, y: 4.2, dim: A, part: 5 },
];
export const GOAL = { x: 354, dim: A as Dim };

export const PARTS = ['Three Paths', 'Sky Moves', 'The Fold', 'The Underfold', 'One act, two worlds', 'Everything together'] as const;
export const OBJECTIVES = [
  'Use the three paths', 'Climb, dash and glide', 'Fold the land', 'Cross the Underfold', 'Join the two worlds', 'Reach the light',
] as const;

export interface PickupDef { id: string; x: number; y: number; lane: number; dim: Dim; /** The hidden one. */ secret?: boolean }
export const PICKUPS: readonly PickupDef[] = [
  { id: 'p0', x: 8.6, y: 1, lane: 0, dim: A }, { id: 'p1', x: 14.6, y: 1, lane: 2, dim: A }, { id: 'p2', x: 30, y: 1, lane: 0, dim: A },
  { id: 'p3', x: 54, y: 6.4, lane: 0, dim: A }, { id: 'p4', x: 67, y: 6, lane: 1, dim: A }, { id: 'p5', x: 80, y: 4, lane: 1, dim: A },
  { id: 'p6', x: 171, y: 1, lane: 1, dim: U }, { id: 'p7', x: 197, y: 1, lane: 0, dim: U }, { id: 'p8', x: 210, y: 1, lane: 2, dim: U },
  { id: 'leaf', x: 229.5, y: 5.6, lane: 1, dim: U, secret: true },
  { id: 'p9', x: 318.5, y: 5.2, lane: 0, dim: A }, { id: 'p10', x: 326, y: 6.6, lane: 0, dim: A }, { id: 'p11', x: 341, y: 4, lane: 1, dim: A },
];

export interface FoeDef { enemy: string; x: number; lane: number; dim: Dim; min: number; max: number; strip?: string }
export const FOES: readonly FoeDef[] = [
  { enemy: 'shadowling', x: 25, lane: 1, dim: A, min: 20, max: 33 },
  { enemy: 'shadowling', x: 28, lane: 0, dim: A, min: 20, max: 33 },
  { enemy: 'chronariDrone', x: 31, lane: 2, dim: A, min: 20, max: 33 },
  { enemy: 'shadowling', x: 138, lane: 0, dim: A, min: 135, max: 145, strip: 'ambush' },
  { enemy: 'riftHound', x: 141, lane: 1, dim: A, min: 135, max: 145, strip: 'ambush' },
  { enemy: 'shadowling', x: 143.5, lane: 2, dim: A, min: 135, max: 145, strip: 'ambush' },
  { enemy: 'memoryPhantom', x: 189, lane: 1, dim: U, min: 184, max: 193.4 },
  { enemy: 'echoWisp', x: 192, lane: 0, dim: U, min: 184, max: 193.4 },
  { enemy: 'shadowling', x: 274, lane: 1, dim: A, min: 270, max: 283 },
  { enemy: 'crystalStalker', x: 277, lane: 0, dim: A, min: 270, max: 283 },
  { enemy: 'chronariDrone', x: 281, lane: 2, dim: A, min: 270, max: 283 },
  { enemy: 'thornCrawler', x: 334.6, lane: 1, dim: A, min: 333.8, max: 335.4 },
];

export interface HintDef { id: string; x0: number; x1: number; dim: Dim; text: string; touch?: string }
export const HINTS: readonly HintDef[] = [
  { id: 'h0', x0: 2, x1: 6, dim: A, text: 'Three paths lie side by side. Up and down (W, S) step between them.', touch: 'Three paths lie side by side. Push the stick up or down to step between them.' },
  { id: 'h1', x0: 19, x1: 21, dim: A, text: 'An attack only reaches its own path. Step aside, then strike. Jump to reach the drone.' },
  { id: 'h2', x0: 31.4, x1: 33.4, dim: A, text: 'Shut today, open long ago: Time Shift (T).' },
  { id: 'h3', x0: 36, x1: 39, dim: A, text: 'Jump at the wall and keep pushing: Aaron runs up it and grabs the edge.' },
  { id: 'h4', x0: 45, x1: 48, dim: A, text: 'Take the far path and jump along the rune wall. Jump again to leave it.' },
  { id: 'h5', x0: 59, x1: 62, dim: A, text: 'Air dash: jump, then press jump again in the air.' },
  { id: 'h6', x0: 70.6, x1: 73, dim: A, text: 'Glide: keep jump held while you fall. The scarf carries you for a moment.' },
  { id: 'h7', x0: 87, x1: 89.6, dim: A, text: 'This wall was never built. Echo Sight (Q) shows what is true here.' },
  { id: 'h8', x0: 92, x1: 95, dim: A, text: 'The Fold: use the stone and the far shore comes to you.' },
  { id: 'h9', x0: 126, x1: 129, dim: A, text: 'They wait on the crease. Fight them, or fold the ground from under them.' },
  { id: 'h10', x0: 148, x1: 150, dim: A, text: 'No way over the cliff. Behind the ring lies a world where it never rose.' },
  { id: 'h11', x0: 152.6, x1: 158, dim: U, text: 'Nothing here has a past. Time Shift (T) only wakes the broken pieces, for a while.' },
  { id: 'h12', x0: 190, x1: 193.4, dim: U, text: 'Echo Sight (Q) shows no memories here, but roads that could have been. Walk them.' },
  { id: 'h13', x0: 221, x1: 231, dim: A, text: 'The stone is cracked in this world. In the Underfold it never broke.' },
  { id: 'h14', x0: 215, x1: 220, dim: U, text: 'The same place, another world. A fold made here closes the land in both.' },
  { id: 'h15', x0: 285, x1: 288, dim: A, text: 'This fold only holds for a breath. Pull it, then run.' },
];
