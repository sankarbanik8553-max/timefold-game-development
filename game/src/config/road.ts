/**
 * The road has three paths beside each other: back, middle and front. The hero is seen from the side
 * and steps from one path to the next; everything solid on the road reaches across all three.
 */
export const LANES = [-2.2, 0, 2.2] as const;
export const ROAD = {
  /** How wide slabs, bridges and doors are drawn. */
  slab: 6,
  /** How deep solid things are. */
  solid: 9,
  /** Two closer than this across the road are on the same path. */
  same: 1.1,
} as const;
export type Lane = 0 | 1 | 2;
/** Where a thing stands that keeps to some of the paths: its middle, how deep it is solid and how deep it is drawn. */
export function acrossOf(lanes: readonly Lane[]): { z: number; solid: number; drawn: number } {
  const edge = [-4.5, -1.1, 1.1, 4.5], seen = [-3.05, -1.05, 1.05, 3.05];
  const a = Math.min(...lanes), b = Math.max(...lanes) + 1;
  return { z: (seen[a] + seen[b]) / 2, solid: edge[b] - edge[a], drawn: seen[b] - seen[a] };
}
/** Middle of the solid part (the outer paths reach further out than they are drawn). */
export function solidZ(lanes: readonly Lane[]): number {
  const edge = [-4.5, -1.1, 1.1, 4.5];
  return (edge[Math.min(...lanes)] + edge[Math.max(...lanes) + 1]) / 2;
}
export const laneOf = (z: number): 0 | 1 | 2 => (z < -1.1 ? 0 : z > 1.1 ? 2 : 1);
