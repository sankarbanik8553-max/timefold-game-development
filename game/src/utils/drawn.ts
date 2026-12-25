/**
 * Where to draw something that the simulation moves.
 *
 * The rules of the game run 60 times a second. Screens draw 60, 90 or 120 times a second and
 * never exactly in step with that. The hero and the camera are drawn between two steps, so
 * everything else that moves has to be too: drawn at its last step it shudders against the
 * world whenever the player runs.
 */
interface Point { x: number; y: number; z?: number }

/** A longer jump than this in one step is a blink or a respawn: show it there at once. */
const JUMP = 1.2;

const before = new WeakMap<Point, Point>();
let alpha = 1;

/** Call just before each simulation step with everything the step may move. */
export function rememberStep(...groups: Iterable<Point>[]): void {
  for (const g of groups) for (const o of g) {
    const p = before.get(o);
    if (p) { p.x = o.x; p.y = o.y; p.z = o.z; } else before.set(o, { x: o.x, y: o.y, z: o.z });
  }
}

/** Call once per drawn frame: how far it lies between the last two steps (0…1). */
export function setDrawAlpha(a: number): void {
  alpha = Math.min(1, Math.max(0, a));
}

/** The position to draw this frame. */
export function drawnAt(o: Point, out: Point = { x: 0, y: 0 }): Point {
  const p = before.get(o);
  if (!p || Math.abs(o.x - p.x) > JUMP || Math.abs(o.y - p.y) > JUMP) { out.x = o.x; out.y = o.y; out.z = o.z; return out; }
  out.x = p.x + (o.x - p.x) * alpha;
  out.y = p.y + (o.y - p.y) * alpha;
  if (o.z !== undefined) out.z = (p.z ?? o.z) + (o.z - (p.z ?? o.z)) * alpha;
  return out;
}
