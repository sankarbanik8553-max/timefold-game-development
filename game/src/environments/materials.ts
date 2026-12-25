import * as THREE from 'three';

/** Shared flat-shaded stylised materials. Reused everywhere to keep draw state small. */
export function makeMaterials() {
  const std = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, flatShading: true, ...extra });
  return {
    dirt: std(0x5b3f2c),
    dirtDark: std(0x3d2a1e),
    grass: std(0x4f9a3a),
    grassDark: std(0x3b7f2e),
    moss: std(0x5a9a3c),
    rock: std(0x6f7a72),
    rockDark: std(0x4c5650),
    ruin: std(0x9a9a8c),
    ruinPast: std(0xd9cfb4, { roughness: 0.7 }),
    gold: std(0xd4a640, { metalness: 0.6, roughness: 0.35 }),
    wood: std(0x7a5236),
    woodDark: std(0x4f3322),
    bark: std(0x4a3426),
    leaf: std(0x3f8f3a),
    leafLight: std(0x6bbf4a),
    chronariGlow: std(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1, roughness: 0.3 }),
    fracture: std(0x7f5cff, { emissive: 0xb04fe8, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }),
    mushroomGlow: std(0x5fffd0, { emissive: 0x2fe0b0, emissiveIntensity: 1.2 }),
    stem: std(0xe8e0c8),
    /** Hologram used for "temporal echoes" of objects absent in the current era. */
    echo: new THREE.LineBasicMaterial({
      color: 0x5fe8ff,
      transparent: true,
      opacity: 0.2, // a hint of what stands there in the other time, never brighter than he is
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  };
}

export type Materials = ReturnType<typeof makeMaterials>;

/** Soft radial sprite used by particles and glows. */
export function radialTexture(size = 64, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)'): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Vertical linear gradient used for god-ray shafts (bright top → transparent bottom). */
export function shaftTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d')!;
  const v = g.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(255,255,255,0.9)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 32, 128);
  const h = g.createLinearGradient(0, 0, 32, 0);
  h.addColorStop(0, 'rgba(0,0,0,1)');
  h.addColorStop(0.5, 'rgba(0,0,0,0)');
  h.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = h;
  g.fillRect(0, 0, 32, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
