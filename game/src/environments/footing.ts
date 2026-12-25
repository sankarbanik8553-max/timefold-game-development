import type { BlockDef, LevelDef } from '../levels/LevelData';

/** The bottom of every chasm. */
export const RAVINE = -11;
/** Ground this deep behind the road (blocks are drawn 46 deep). */
const DEEP = new Set<BlockDef['style']>(['ground', 'stone']);

const always = (b: BlockDef): boolean => !b.presence || b.presence === 'both';

/**
 * How high the land lies at `x`, a little behind the road: the ground there, or the bottom of the
 * chasm. `room` is how much ground a thing needs to each side of it; null: half on an edge, nothing can stand here.
 */
export function landAt(level: LevelDef, x: number, room: number): number | null {
  let top: number | null = null, touches = false;
  let first = Infinity, last = -Infinity;
  for (const b of level.blocks) {
    if (!DEEP.has(b.style) || b.w <= 1.2 || !always(b)) continue;
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2;
    first = Math.min(first, x0);
    last = Math.max(last, x1);
    if (x > x0 - room && x < x1 + room && b.y + b.h / 2 > RAVINE + 3) {
      touches = true;
      if (x >= x0 + room && x <= x1 - room) top = Math.max(top ?? -Infinity, b.y + b.h / 2);
    }
  }
  if (top !== null) return top;
  return touches ? null : RAVINE;
}

/** Pieces that hang on something by their nature. */
const HANGING = new Set<BlockDef['style']>(['gate', 'thorns', 'trunk', 'ground']);

/** Where the pier under a block has to end, or null when it already rests on something or is held at a side. */
export function pierUnder(b: BlockDef, blocks: readonly BlockDef[]): number | null {
  if (HANGING.has(b.style) || b.solid === false) return null;
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2;
  const own = (o: BlockDef) => o !== b && o.solid !== false && (always(o) || o.presence === b.presence);
  let below = RAVINE;
  for (const o of blocks) {
    if (!own(o)) continue;
    const a0 = o.x - o.w / 2, a1 = o.x + o.w / 2, t = o.y + o.h / 2, u = o.y - o.h / 2;
    // built into a wall or resting on an edge
    if (a0 <= x1 + 0.15 && a1 >= x0 - 0.15 && t >= y0 - 0.15 && u <= y1 + 0.05) return null;
    if (a0 < b.x + 0.3 && a1 > b.x - 0.3 && t < y0) below = Math.max(below, t);
  }
  return y0 - below > 0.2 ? below : null;
}
