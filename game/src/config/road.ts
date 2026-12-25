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
export const laneOf = (z: number): 0 | 1 | 2 => (z < -1.1 ? 0 : z > 1.1 ? 2 : 1);
