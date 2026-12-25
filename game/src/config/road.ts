/**
 * The road. Every level is one road from start to finish: its puzzles and gaps are laid out along x,
 * and the hero walks freely on its whole width (z). Everything solid on it reaches from side to side,
 * so there is always one clear way on and nothing to get lost in.
 */
export const ROAD = {
  /** How far from the middle the hero can walk. */
  half: 2.5,
  /** How wide slabs, bridges and doors are drawn. */
  slab: 6,
  /** How deep solid things are: wider than the camera ever goes. */
  solid: 60,
  /** How far from the middle the camera may be. */
  camera: 4.3,
} as const;
