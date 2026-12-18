import * as THREE from 'three';
import type { Materials } from './materials';

/** Colour grade for one era of one environment. */
export interface EraLook {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  particle: THREE.Color;
  foliage: THREE.Color;
  foliageLight: THREE.Color;
  shaftOpacity: number;
}

/**
 * Per-chapter environment identity (spec §15): era colour grades, the painted
 * backdrop pair, what grows in the foreground and whether there is water.
 * One renderer (AncientForest.ts) builds every theme, so chapters share the
 * same performance budget and quality presets.
 */
export interface EnvTheme {
  id: EnvironmentId;
  looks: Record<'present' | 'past', EraLook>;
  backdrop: { present: string; past: string };
  /** Giant trees behind the play lane; otherwise drowned colonnades. */
  trees: boolean;
  /** Grass/reed density multiplier on walkable tops (1 = forest turf). */
  grass: number;
  /** God-ray tint. */
  shaftColor: number;
  /** Floor far below the chasms. */
  floorColor: number;
  /** Water surface (y per era: the Present is flooded, the Past is not). */
  water?: { present: number; past: number; color: { present: THREE.Color; past: THREE.Color } };
  /** Re-skin the shared materials (ground tops, soil, moss) for this chapter. */
  retheme?: (M: Materials) => void;
}

export type EnvironmentId = 'ancientForest' | 'sunkenRuins';

const c = (hex: number) => new THREE.Color(hex);

const ANCIENT_FOREST: EnvTheme = {
  id: 'ancientForest',
  looks: {
    present: {
      skyTop: c(0x2f6f8f), skyHorizon: c(0xa8d8c4), fog: c(0x7fae9c), sun: c(0xfff0cf), sunIntensity: 2.6,
      hemiSky: c(0xbfe6ff), hemiGround: c(0x2f4a2a), hemiIntensity: 1.1, particle: c(0x9cffd8),
      foliage: c(0x2f7f3a), foliageLight: c(0x5aa84a), shaftOpacity: 0.22,
    },
    past: {
      skyTop: c(0x3f86c8), skyHorizon: c(0xffd9a0), fog: c(0xd8c08c), sun: c(0xffd890), sunIntensity: 3.2,
      hemiSky: c(0xffe9c4), hemiGround: c(0x5a4a2a), hemiIntensity: 1.25, particle: c(0xffd36b),
      foliage: c(0x4f9a35), foliageLight: c(0x9acf4f), shaftOpacity: 0.32,
    },
  },
  backdrop: { present: 'backdrop-present.jpg', past: 'backdrop-past.jpg' },
  trees: true,
  grass: 1,
  shaftColor: 0xfff3c8,
  floorColor: 0x1d2a18,
};

/**
 * Chapter 2 — Sunken Ruins: submerged temples, water reflections, broken
 * bridges, blue atmospheric light. In the Past the city stands dry and golden.
 */
const SUNKEN_RUINS: EnvTheme = {
  id: 'sunkenRuins',
  looks: {
    present: {
      skyTop: c(0x1f4f78), skyHorizon: c(0x8fc4d8), fog: c(0x4f8aa6), sun: c(0xd8ecff), sunIntensity: 2.2,
      hemiSky: c(0xa8dcff), hemiGround: c(0x1d3a4a), hemiIntensity: 1.15, particle: c(0x9fe8ff),
      foliage: c(0x2a6a5a), foliageLight: c(0x4f9a86), shaftOpacity: 0.26,
    },
    past: {
      skyTop: c(0x4a8ad0), skyHorizon: c(0xffd8a8), fog: c(0xd8c49a), sun: c(0xffdc9a), sunIntensity: 3.2,
      hemiSky: c(0xffeccc), hemiGround: c(0x6a5a3a), hemiIntensity: 1.25, particle: c(0xffe08a),
      foliage: c(0x4f9a45), foliageLight: c(0x8fc85a), shaftOpacity: 0.3,
    },
  },
  backdrop: { present: 'ruins-present.jpg', past: 'ruins-past.jpg' },
  trees: false,
  grass: 0.18, // a few reeds between the flagstones
  shaftColor: 0xc8ecff,
  floorColor: 0x0f2230,
  water: { present: -0.55, past: -3.2, color: { present: c(0x2f8aa0), past: c(0x5fc8d8) } },
  retheme: (M) => {
    // Flagstone walkways instead of turf, wet blue-grey stone instead of soil, algae instead of moss.
    const copyMaps = (to: THREE.MeshStandardMaterial, from: THREE.MeshStandardMaterial) => {
      to.map = from.map; to.normalMap = from.normalMap; to.roughnessMap = from.roughnessMap;
      to.needsUpdate = true;
    };
    copyMaps(M.grass, M.ruin);
    copyMaps(M.grassDark, M.ruin);
    copyMaps(M.dirt, M.rock);
    copyMaps(M.dirtDark, M.rock);
    M.grass.color.setHex(0xa9bcbc);
    M.grassDark.color.setHex(0x86a0a2);
    M.dirt.color.setHex(0x6f8590);
    M.dirtDark.color.setHex(0x4f6470);
    M.moss.color.setHex(0x4f9a86);
    M.rock.color.multiply(c(0xc8dcff));
    M.ruin.color.multiply(c(0xd8ecff));
    M.grass.roughness = 0.55; // wet stone
  },
};

export const THEMES: Record<EnvironmentId, EnvTheme> = {
  ancientForest: ANCIENT_FOREST,
  sunkenRuins: SUNKEN_RUINS,
};
