import { chapterForLevel } from '../config/levels';
import { PICTURE_SPOTS, PICTURE_WAYS } from './journeyView';

/**
 * The journey after a level: where each level stands on the world map's picture and what happens
 * when. Pure data and maths; ui/JourneyMap.ts draws it. The picture and the places on it are made
 * from the lobby's 3D map (journeyView.ts).
 */
export const MAP = { w: 1280, h: 720 } as const;
export interface Spot { x: number; y: number }

/** Levels that are built. */
export const BUILT = 23;
export const LEVEL_SPOTS: readonly Spot[] = PICTURE_SPOTS.slice(0, BUILT);
export const spotOf = (level: number): Spot | undefined => LEVEL_SPOTS[level - 1];

/** The islands that lie in mist until their chapter begins (centre and half size on the map). */
export const ISLANDS: Record<number, { x: number; y: number; rx: number; ry: number }> = {
  2: { x: 795, y: 580, rx: 275, ry: 150 },
  3: { x: 1100, y: 485, rx: 175, ry: 175 },
  4: { x: 955, y: 300, rx: 200, ry: 135 },
  5: { x: 588, y: 315, rx: 210, ry: 145 },
  6: { x: 262, y: 230, rx: 170, ry: 165 },
  7: { x: 945, y: 120, rx: 200, ry: 115 },
  8: { x: 375, y: 95, rx: 155, ry: 110 },
};

/** The way from level `to - 1` to level `to`: along the road, or through the air between two lands. */
export function legPath(to: number): string {
  const a = LEVEL_SPOTS[to - 2], b = LEVEL_SPOTS[to - 1];
  return `M ${a.x} ${a.y} ${PICTURE_WAYS[to] ?? 'L'} ${b.x} ${b.y}`;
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
