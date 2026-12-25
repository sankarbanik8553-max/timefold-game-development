import * as THREE from 'three';
import type { Materials } from './materials';
import type { ScanKind, SceneryNeeds } from './scenery';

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
  /** Photographs used in its place together with the fine scenery. */
  fineBackdrop?: { present: string; past: string };
  loadingText: string;
  /** What stands behind the play lane. */
  scenery: 'trees' | 'colonnade' | 'crystals' | 'city' | 'caves' | 'peaks';
  /** Grass/reed density multiplier on walkable tops (1 = forest turf). */
  grass: number;
  /** God-ray tint. */
  shaftColor: number;
  /** Floor far below the chasms. */
  floorColor: number;
  /** Water surface (y per era: the Present is flooded, the Past is not). */
  water?: { present: number; past: number; color: { present: THREE.Color; past: THREE.Color } };
  /** Scanned files this region uses. */
  scenes: SceneryNeeds;
  /** What each shared material becomes when the scans are there: photographed surface and its true colour. */
  scan: Partial<Record<keyof Materials, [ScanKind, number]>>;
  /** Colour of the scanned loose rocks. */
  rocks: number;
  /** Re-skin the shared materials (ground tops, soil, moss) for this chapter. */
  retheme?: (M: Materials) => void;
}

export type EnvironmentId = 'ancientForest' | 'sunkenRuins' | 'crystalCanyons' | 'abandonedCity' | 'echoCaverns' | 'temporalPeaks';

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
      skyTop: c(0x7fa6bd), skyHorizon: c(0xe2ead8), fog: c(0xb4c2ac), sun: c(0xfff0d6), sunIntensity: 2.6,
      hemiSky: c(0xe2eef0), hemiGround: c(0x4a4a30), hemiIntensity: 1.35, particle: c(0x9cffd8),
      foliage: c(0x2f7f3a), foliageLight: c(0x5aa84a), shaftOpacity: 0.22,
    },
    past: {
      skyTop: c(0x3f86c8), skyHorizon: c(0xffd9a0), fog: c(0xd8c08c), sun: c(0xffd890), sunIntensity: 3.2,
      hemiSky: c(0xffe9c4), hemiGround: c(0x5a4a2a), hemiIntensity: 1.25, particle: c(0xffd36b),
      foliage: c(0x4f9a35), foliageLight: c(0x9acf4f), shaftOpacity: 0.32,
    },
  },
  backdrop: { present: 'backdrop-present.jpg', past: 'backdrop-past.jpg' },
  fineBackdrop: { present: 'forest-present.jpg', past: 'forest-past.jpg' },
  loadingText: 'Growing the Ancient Forest…',
  scenery: 'trees',
  grass: 1,
  scenes: {
    surfaces: ['grass', 'soil', 'moss', 'rock', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2', 'fern0', 'fern1', 'fern2', 'weed0', 'weed1', 'flower0', 'flower1', 'stump', 'log'],
    cards: ['leaves', 'grass-cards', 'trees'],
    fine: {
      surfaces: ['litter', 'path'],
      models: ['oakTrunk', 'oakLimbs', 'oldTrunk', 'oldLimbs', 'bentTrunk', 'bentLimbs', 'stump2', 'log2', 'branch0', 'branch1', 'branch2', 'bark0', 'bark1'],
      cards: ['brush'],
    },
  },
  scan: {
    grass: ['grass', 0x626f38], grassDark: ['grass', 0x4c572d], dirt: ['soil', 0x65523e], dirtDark: ['soil', 0x4a3b2d],
    moss: ['moss', 0x56652f], rock: ['rock', 0x7a7a6a], rockDark: ['rock', 0x55574c],
    ruin: ['masonry', 0x8c8778], ruinPast: ['masonry', 0xc9b996], gold: ['metal', 0xb98a45],
    wood: ['wood', 0x80684d], woodDark: ['bark', 0x4d3f32], bark: ['bark', 0x655845],
  },
  rocks: 0x8f907c,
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
      skyTop: c(0x4d7690), skyHorizon: c(0xb8d3da), fog: c(0x7ba3b2), sun: c(0xd8ecff), sunIntensity: 2.2,
      hemiSky: c(0xc8e0ec), hemiGround: c(0x33444a), hemiIntensity: 1.15, particle: c(0x9fe8ff),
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
  scenes: {
    surfaces: ['paving', 'moss', 'cliff', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2', 'fern0', 'fern1', 'weed0', 'weed1', 'log'],
    cards: ['leaves', 'grass-cards'],
    fine: { cards: ['brush'] },
  },
  scan: {
    grass: ['paving', 0x8b9694], grassDark: ['paving', 0x6f7d7e], dirt: ['cliff', 0x66747a], dirtDark: ['cliff', 0x4b595f],
    moss: ['moss', 0x4c6a50], rock: ['cliff', 0x74838a], rockDark: ['cliff', 0x4e5b62],
    ruin: ['masonry', 0x93a1a2], ruinPast: ['masonry', 0xcfc3a4], gold: ['metal', 0xb98f50],
    wood: ['wood', 0x7a6a58], woodDark: ['bark', 0x4a4238], bark: ['bark', 0x5f574a],
  },
  rocks: 0xc4d6dc,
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
      skyTop: c(0x6b5f82), skyHorizon: c(0xd9c6df), fog: c(0x857d94), sun: c(0xfff0e4), sunIntensity: 2.4,
      hemiSky: c(0xdcd8e6), hemiGround: c(0x443f46), hemiIntensity: 1.2, particle: c(0xc58cff),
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
  scenes: {
    surfaces: ['cliff', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2'],
    cards: [],
  },
  scan: {
    grass: ['cliff', 0x857d8c], grassDark: ['cliff', 0x6e6676], dirt: ['cliff', 0x675e70], dirtDark: ['cliff', 0x4c4554],
    moss: ['cliff', 0x7c7288], rock: ['cliff', 0x756b80], rockDark: ['cliff', 0x4f4759],
    ruin: ['masonry', 0x9b949d], ruinPast: ['masonry', 0xcbb9a8], gold: ['metal', 0xbb8f58],
    wood: ['wood', 0x74645c], woodDark: ['bark', 0x483c40], bark: ['bark', 0x5c4e50],
  },
  rocks: 0xbdb2c6,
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
  scenes: {
    surfaces: ['paving', 'moss', 'soil', 'cliff', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2', 'fern0', 'fern1', 'weed0', 'weed1', 'flower0', 'lamp'],
    cards: ['leaves', 'grass-cards', 'trees'],
    fine: { cards: ['brush'] },
  },
  scan: {
    grass: ['paving', 0x8f806a], grassDark: ['paving', 0x756855], dirt: ['soil', 0x6b5945], dirtDark: ['soil', 0x4d4033],
    moss: ['moss', 0x5e6433], rock: ['cliff', 0x8c7c69], rockDark: ['cliff', 0x5a4f43],
    ruin: ['masonry', 0x9b8b72], ruinPast: ['masonry', 0xcdb68f], gold: ['metal', 0x9c7240],
    wood: ['wood', 0x7d6449], woodDark: ['bark', 0x4c3d30], bark: ['bark', 0x62533f],
  },
  rocks: 0xe6d6c0,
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

/**
 * Chapter 5 — Echo Caverns: blue-black rock under a roof of stone teeth, glowing crystal, memories
 * hanging in the air. In the Past the Chronari lit these halls with lamps.
 */
const ECHO_CAVERNS: EnvTheme = {
  id: 'echoCaverns',
  looks: {
    present: {
      skyTop: c(0x262c42), skyHorizon: c(0x747a9c), fog: c(0x434a66), sun: c(0xc9d4ff), sunIntensity: 2.3,
      hemiSky: c(0xc2cae4), hemiGround: c(0x35323f), hemiIntensity: 1.35, particle: c(0x9fc4ff),
      foliage: c(0x6a55d8), foliageLight: c(0x4fd8e0), shaftOpacity: 0.16,
    },
    past: {
      skyTop: c(0x3a2a18), skyHorizon: c(0xd8a868), fog: c(0x8a6a48), sun: c(0xffd296), sunIntensity: 2.7,
      hemiSky: c(0xffe2ba), hemiGround: c(0x4a3826), hemiIntensity: 1.3, particle: c(0xffd99a),
      foliage: c(0xc79a72), foliageLight: c(0xe8cf9a), shaftOpacity: 0.22,
    },
  },
  backdrop: { present: 'caverns-present.jpg', past: 'caverns-past.jpg' },
  loadingText: 'Listening to the Echo Caverns…',
  scenery: 'caves',
  grass: 0,
  scenes: {
    surfaces: ['cliff', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2'],
    cards: [],
  },
  scan: {
    grass: ['cliff', 0x7d7f8b], grassDark: ['cliff', 0x676974], dirt: ['cliff', 0x5f616c], dirtDark: ['cliff', 0x44464f],
    moss: ['cliff', 0x6e7482], rock: ['cliff', 0x696b77], rockDark: ['cliff', 0x474953],
    ruin: ['masonry', 0x8e9099], ruinPast: ['masonry', 0xbba98c], gold: ['metal', 0xb48a50],
    wood: ['wood', 0x6a6068], woodDark: ['bark', 0x403a46], bark: ['bark', 0x524c5a],
  },
  rocks: 0x9aa2c0,
  shaftColor: 0xb8c8ff,
  floorColor: 0x0c1024,
  retheme: (M) => {
    bareRock(M.rock);
    M.rockDark.map = M.moss.map = M.rock.map;
    M.fracture.color.setHex(0x6c8cff);
    M.fracture.emissive.setHex(0x3a55e0);
    M.fracture.emissiveIntensity = 0.75;
    for (const m of [M.grass, M.grassDark, M.dirt, M.dirtDark]) copyMaps(m, M.rock);
    M.grass.color.setHex(0x8088a8);
    M.grassDark.color.setHex(0x666d8c);
    M.dirt.color.setHex(0x5a607e);
    M.dirtDark.color.setHex(0x3e4360);
    M.moss.color.setHex(0x6c7aa0);
    M.rock.color.setHex(0x666d8e);
    M.rockDark.color.setHex(0x3e4362);
    M.ruin.color.multiply(c(0xd8e0ff));
  },
};

/**
 * Chapter 6 — Temporal Peaks: snow, bare grey rock and an enormous sky with a crack in it. In the
 * Past it is late golden light on the same mountains, and their towers stand.
 */
const TEMPORAL_PEAKS: EnvTheme = {
  id: 'temporalPeaks',
  looks: {
    present: {
      skyTop: c(0x5f93bd), skyHorizon: c(0xbcd8e6), fog: c(0xa3c1d3), sun: c(0xfff2e0), sunIntensity: 1.9,
      hemiSky: c(0xc4dcf0), hemiGround: c(0x5a6b7c), hemiIntensity: 0.95, particle: c(0xf2f8ff),
      foliage: c(0x6fb4d6), foliageLight: c(0xa5d8ea), shaftOpacity: 0.07,
    },
    past: {
      skyTop: c(0x9a9a8c), skyHorizon: c(0xf0d9a8), fog: c(0xcdbb9a), sun: c(0xffd59a), sunIntensity: 2.2,
      hemiSky: c(0xf6e4c6), hemiGround: c(0x6d6150), hemiIntensity: 0.95, particle: c(0xffeccb),
      foliage: c(0x9fb0a8), foliageLight: c(0xd2cdb4), shaftOpacity: 0.12,
    },
  },
  backdrop: { present: 'peaks-present.jpg', past: 'peaks-past.jpg' },
  loadingText: 'Climbing to the Temporal Peaks…',
  scenery: 'peaks',
  grass: 0,
  scenes: {
    surfaces: ['snow', 'cliff', 'masonry', 'bark', 'metal', 'wood'],
    models: ['rock0', 'rock1', 'rock2', 'rock3', 'stone0', 'stone1', 'stone2', 'cliff0', 'cliff1', 'cliff2', 'boulder0'],
    cards: ['firs'],
  },
  scan: {
    grass: ['snow', 0xc9d3dd], grassDark: ['snow', 0xa9b7c6], dirt: ['cliff', 0x7b828b], dirtDark: ['cliff', 0x565d67],
    moss: ['snow', 0xbccad8], rock: ['cliff', 0x7d858f], rockDark: ['cliff', 0x4f5762],
    ruin: ['masonry', 0x9aa3ab], ruinPast: ['masonry', 0xcbbda2], gold: ['metal', 0xb08a52],
    wood: ['wood', 0x786553], woodDark: ['bark', 0x4a3f37], bark: ['bark', 0x5c5046],
  },
  rocks: 0xe6eefa,
  shaftColor: 0xe6f2ff,
  floorColor: 0x5d7688,
  retheme: (M) => {
    bareRock(M.rock);
    M.rockDark.map = M.rock.map;
    M.fracture.color.setHex(0x8fd8f0);
    M.fracture.emissive.setHex(0x2f86b8);
    M.fracture.emissiveIntensity = 0.5;
    for (const m of [M.dirt, M.dirtDark]) copyMaps(m, M.rock);
    M.grass.color.setHex(0xc9d3dd);
    M.grassDark.color.setHex(0xa9b7c6);
    M.grass.roughness = 0.9;
    M.moss.color.setHex(0xbccad8);
    M.dirt.color.setHex(0x7b828b);
    M.dirtDark.color.setHex(0x565d67);
    M.rock.color.setHex(0x7d858f);
    M.rockDark.color.setHex(0x4f5762);
  },
};

export const THEMES: Record<EnvironmentId, EnvTheme> = {
  ancientForest: ANCIENT_FOREST,
  sunkenRuins: SUNKEN_RUINS,
  crystalCanyons: CRYSTAL_CANYONS,
  abandonedCity: ABANDONED_CITY,
  echoCaverns: ECHO_CAVERNS,
  temporalPeaks: TEMPORAL_PEAKS,
};
