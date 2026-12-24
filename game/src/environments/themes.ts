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
  /** Loading-screen line while this world is built. */
  loadingText: string;
  /** What stands behind the play lane. */
  scenery: 'trees' | 'colonnade' | 'crystals' | 'city';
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

export type EnvironmentId = 'ancientForest' | 'sunkenRuins' | 'crystalCanyons' | 'abandonedCity';

const c = (hex: number) => new THREE.Color(hex);

/** Give one shared material another's surface detail. */
const copyMaps = (to: THREE.MeshStandardMaterial, from: THREE.MeshStandardMaterial) => {
  to.map = from.map; to.normalMap = from.normalMap; to.roughnessMap = from.roughnessMap;
  to.needsUpdate = true;
};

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
  loadingText: 'Growing the Ancient Forest…',
  scenery: 'trees',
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
  loadingText: 'Raising the Sunken Ruins…',
  scenery: 'colonnade',
  grass: 0.18, // a few reeds between the flagstones
  shaftColor: 0xc8ecff,
  floorColor: 0x0f2230,
  water: { present: -0.55, past: -3.2, color: { present: c(0x2f8aa0), past: c(0x5fc8d8) } },
  retheme: (M) => {
    // Flagstone walkways instead of turf, wet blue-grey stone instead of soil, algae instead of moss.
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

/** The shared rock texture has green moss in it; keep its light and dark, drop its colour. */
const bareRock = (m: THREE.MeshStandardMaterial) => {
  const src = m.map?.image as HTMLCanvasElement | undefined;
  if (!m.map || !src || typeof document === 'undefined') return;
  const cv = document.createElement('canvas');
  cv.width = src.width;
  cv.height = src.height;
  const g = cv.getContext('2d')!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const l = img.data[i] * 0.3 + img.data[i + 1] * 0.5 + img.data[i + 2] * 0.2;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = l;
  }
  g.putImageData(img, 0, 0);
  const t = m.map.clone();
  t.image = cv;
  t.needsUpdate = true;
  m.map = t;
  m.needsUpdate = true;
};

/**
 * Chapter 3 — Crystal Canyons: violet rock, glowing crystal, stones hanging in the air.
 * In the Past the canyon is whole and warm, and the crystals are few.
 */
const CRYSTAL_CANYONS: EnvTheme = {
  id: 'crystalCanyons',
  looks: {
    present: {
      skyTop: c(0x3a1f5c), skyHorizon: c(0xc79ae0), fog: c(0x6a4a90), sun: c(0xe6d0ff), sunIntensity: 2.3,
      hemiSky: c(0xcdb4ff), hemiGround: c(0x2b1747), hemiIntensity: 1.2, particle: c(0xc58cff),
      foliage: c(0x7a4fd0), foliageLight: c(0x5fd8f0), shaftOpacity: 0.2,
    },
    past: {
      skyTop: c(0x6a86c8), skyHorizon: c(0xffd0b0), fog: c(0xdcb49c), sun: c(0xffd8a4), sunIntensity: 3.1,
      hemiSky: c(0xffe6d0), hemiGround: c(0x6a4a4a), hemiIntensity: 1.25, particle: c(0xffd9a0),
      foliage: c(0xb98ac8), foliageLight: c(0xe8c0d8), shaftOpacity: 0.28,
    },
  },
  backdrop: { present: 'canyons-present.jpg', past: 'canyons-past.jpg' },
  loadingText: 'Lighting the Crystal Canyons…',
  scenery: 'crystals',
  grass: 0,
  shaftColor: 0xe0c8ff,
  floorColor: 0x1c1030,
  retheme: (M) => {
    // Bare violet rock everywhere; crystal dust instead of moss.
    bareRock(M.rock);
    M.rockDark.map = M.moss.map = M.rock.map;
    M.fracture.color.setHex(0x8f6cff);
    M.fracture.emissive.setHex(0x6a35d8);
    M.fracture.emissiveIntensity = 0.75;
    copyMaps(M.grass, M.rock);
    copyMaps(M.grassDark, M.rock);
    copyMaps(M.dirt, M.rock);
    copyMaps(M.dirtDark, M.rock);
    M.grass.color.setHex(0xa48cc4);
    M.grassDark.color.setHex(0x86709f);
    M.dirt.color.setHex(0x75608f);
    M.dirtDark.color.setHex(0x564568);
    M.moss.color.setHex(0x8f7ac0);
    M.rock.color.setHex(0x8a76a8);
    M.rockDark.color.setHex(0x5a4872);
    M.ruin.color.multiply(c(0xe4d8ff));
  },
};

/**
 * Chapter 4 — Abandoned City: overgrown streets, bronze machinery, evening light. In the Past
 * the works are busy, the stone is clean and the windows are lit.
 */
const ABANDONED_CITY: EnvTheme = {
  id: 'abandonedCity',
  looks: {
    present: {
      skyTop: c(0x4a5f78), skyHorizon: c(0xf0b67a), fog: c(0xb08f6c), sun: c(0xffc98a), sunIntensity: 2.7,
      hemiSky: c(0xd6dcea), hemiGround: c(0x3c3a28), hemiIntensity: 1.1, particle: c(0xffd9a0),
      foliage: c(0x4a6a34), foliageLight: c(0x7d9446), shaftOpacity: 0.26,
    },
    past: {
      skyTop: c(0x4f86c4), skyHorizon: c(0xffe2ae), fog: c(0xdcc69c), sun: c(0xffe0a0), sunIntensity: 3.2,
      hemiSky: c(0xfff0d4), hemiGround: c(0x6a5838), hemiIntensity: 1.25, particle: c(0xffe9b8),
      foliage: c(0x4f8a3c), foliageLight: c(0x8fbe58), shaftOpacity: 0.3,
    },
  },
  backdrop: { present: 'city-present.jpg', past: 'city-past.jpg' },
  loadingText: 'Winding up the Abandoned City…',
  scenery: 'city',
  grass: 0.3, // weeds between the paving stones
  shaftColor: 0xffdca8,
  floorColor: 0x2a2418,
  retheme: (M) => {
    // Paved streets on brown stone; moss and leaves stay green.
    bareRock(M.rock);
    M.rockDark.map = M.rock.map;
    copyMaps(M.grass, M.ruin);
    copyMaps(M.grassDark, M.ruin);
    copyMaps(M.dirt, M.rock);
    copyMaps(M.dirtDark, M.rock);
    M.grass.color.setHex(0xb8a98e);
    M.grassDark.color.setHex(0x978a72);
    M.dirt.color.setHex(0x7d6a52);
    M.dirtDark.color.setHex(0x584a3a);
    M.rock.color.setHex(0x8f8070);
    M.rockDark.color.setHex(0x51473b);
    M.ruin.color.multiply(c(0xf4e4cc));
    M.moss.color.setHex(0x5a6236);
    copyMaps(M.gold, M.rock); // cast metal, mottled: brushed lines looked like planks on parts this big
    M.gold.color.setHex(0xb08a52); // old bronze: weathered, no mirror
    M.gold.roughness = 0.68;
    M.gold.metalness = 0.45;
  },
};

export const THEMES: Record<EnvironmentId, EnvTheme> = {
  ancientForest: ANCIENT_FOREST,
  sunkenRuins: SUNKEN_RUINS,
  crystalCanyons: CRYSTAL_CANYONS,
  abandonedCity: ABANDONED_CITY,
};
