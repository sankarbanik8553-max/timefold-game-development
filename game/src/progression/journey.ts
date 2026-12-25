import { chapterForLevel } from '../config/levels';

/**
 * The journey after a level: where each level stands on the painted world map and what happens
 * when. Pure data and maths; ui/JourneyMap.ts draws it. Positions are those of the lobby's map
 * (website/src/data/levels.ts); a website test keeps the two the same.
 */
export const MAP = { w: 1280, h: 720 } as const;
export interface Spot { x: number; y: number }

export const LEVEL_SPOTS: readonly Spot[] = [
  { x: 215, y: 515 }, { x: 290, y: 505 }, { x: 370, y: 500 }, { x: 445, y: 512 },
  { x: 620, y: 578 }, { x: 760, y: 582 },
  { x: 1000, y: 535 }, { x: 1120, y: 470 },
  { x: 1090, y: 385 }, { x: 990, y: 345 }, { x: 935, y: 275 },
  { x: 745, y: 320 }, { x: 690, y: 352 }, { x: 630, y: 360 }, { x: 570, y: 366 },
  { x: 515, y: 363 }, { x: 470, y: 345 }, { x: 445, y: 310 }, { x: 400, y: 318 },
  { x: 345, y: 322 }, { x: 292, y: 306 },
];
export const spotOf = (level: number): Spot | undefined => LEVEL_SPOTS[level - 1];

/** The islands that lie in mist until their chapter begins (centre and half size on the map). */
export const ISLANDS: Record<number, { x: number; y: number; rx: number; ry: number }> = {
  2: { x: 840, y: 555, rx: 290, ry: 175 },
  3: { x: 1140, y: 430, rx: 190, ry: 190 },
  4: { x: 920, y: 265, rx: 215, ry: 130 },
  5: { x: 585, y: 335, rx: 215, ry: 155 },
  6: { x: 210, y: 265, rx: 220, ry: 150 },
  7: { x: 1050, y: 105, rx: 200, ry: 130 },
  8: { x: 315, y: 95, rx: 190, ry: 120 },
};

/** Where the painting already shows the road between two islands, the walk follows it (by level it leads to). */
const PAINTED: Record<number, string> = {
  5: 'C 470 555 520 578', 7: 'C 850 590 850 545', 8: 'C 1080 525 1122 505', 9: 'C 1168 455 1155 392',
};

/** The way from level `to - 1` to level `to`: the painted road, a straight step, or an arc through the air. */
export function legPath(to: number): string {
  const a = LEVEL_SPOTS[to - 2], b = LEVEL_SPOTS[to - 1];
  const via = PAINTED[to] ?? (Math.hypot(b.x - a.x, b.y - a.y) > 150 ? `Q ${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - 40}` : 'L');
  return `M ${a.x} ${a.y} ${via} ${b.x} ${b.y}`;
}

export type JourneyPhase = 'stamp' | 'travel' | 'unfold' | 'arrive' | 'done';
export interface JourneyPlan {
  from: number;
  /** Null: the next level is not built yet. */
  to: number | null;
  /** Chapter that opens, if the road leads into a new one. */
  opens: number | null;
  /** When each phase begins, in seconds. */
  at: { travel: number; unfold: number; arrive: number; done: number };
}

/** A short trip inside a chapter; a longer one, with the map opening up, into the next chapter. */
export function planJourney(from: number, to: number | null): JourneyPlan {
  if (to === null) return { from, to, opens: null, at: { travel: 1.1, unfold: 1.1, arrive: 1.1, done: 3.6 } };
  const next = chapterForLevel(to)?.id ?? null;
  const opens = next !== chapterForLevel(from)?.id ? next : null;
  return opens === null
    ? { from, to, opens, at: { travel: 1, unfold: 2.6, arrive: 2.6, done: 4.2 } }
    : { from, to, opens, at: { travel: 1.2, unfold: 3.2, arrive: 5, done: 7.2 } };
}

export function phaseAt(p: JourneyPlan, t: number): JourneyPhase {
  if (t >= p.at.done) return 'done';
  if (t >= p.at.arrive) return 'arrive';
  if (p.opens !== null && t >= p.at.unfold) return 'unfold';
  if (p.to !== null && t >= p.at.travel) return 'travel';
  return 'stamp';
}

export const ease = (k: number): number => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
/** 0..1 along the road at time `t`. */
export const travelled = (p: JourneyPlan, t: number): number =>
  p.to === null ? 0 : ease((t - p.at.travel) / Math.max(0.01, (p.opens === null ? p.at.arrive : p.at.unfold) - p.at.travel));

/** The part of the map in view, never past its edges. */
export function frameMap(centre: Spot, zoom: number, view: { w: number; h: number }): { x: number; y: number; s: number } {
  const s = Math.max(view.w / MAP.w, view.h / MAP.h) * zoom;
  const fit = (c: number, size: number, v: number) => Math.min(0, Math.max(v - size * s, v / 2 - c * s));
  return { x: fit(centre.x, MAP.w, view.w), y: fit(centre.y, MAP.h, view.h), s };
}
