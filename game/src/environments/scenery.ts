import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lite } from '../effects/glowLight';
import { takePreloaded } from '../core/preload';
import { microDetail } from './microDetail';
import type { SurfaceKind, SurfaceSet } from './realism';

/**
 * Scanned scenery: photographed materials, rocks and plants from Poly Haven (CC0), prepared by
 * scripts/scenery (see docs/ASSET_MANIFEST.md). Loaded before a level is built. Whatever cannot
 * be loaded is simply missing here, and the builders fall back to the coded version of it.
 */
export type ScanKind = SurfaceKind | 'cliff' | 'paving' | 'wood' | 'snow';
export type ScanModel = 'rock0' | 'rock1' | 'rock2' | 'rock3' | 'stone0' | 'stone1' | 'stone2' | 'fern0' | 'fern1' | 'fern2'
  | 'weed0' | 'weed1' | 'flower0' | 'flower1' | 'stump' | 'log' | 'lamp' | 'cliff0' | 'cliff1' | 'cliff2' | 'boulder0';

export type ScanSkin = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

/** Which texture pair each model wears. */
const SKIN: Record<ScanModel, string> = {
  rock0: 'rockA', rock1: 'rockA', rock2: 'rockA', rock3: 'rockA', stone0: 'rockB', stone1: 'rockB', stone2: 'rockB',
  fern0: 'fern', fern1: 'fern', fern2: 'fern', weed0: 'weed', weed1: 'weed', flower0: 'flower', flower1: 'flower',
  stump: 'stump', log: 'log', lamp: 'lamp', cliff0: 'cliffA', cliff1: 'cliffB', cliff2: 'cliffC', boulder0: 'boulderA',
};
/** The mountain's own rocks lie in a file of their own, so that no other region has to load them. */
const inPeaks = (n: ScanModel) => /^(cliff|boulder)/.test(n);
const LEAFY = new Set(['fern', 'weed', 'flower']);

export interface SceneryNeeds {
  surfaces: readonly ScanKind[];
  models: readonly ScanModel[];
  /** Tree crowns, bushes and ivy; grass; distant trees. */
  cards: readonly ('leaves' | 'grass-cards' | 'trees' | 'firs')[];
}

/** Every file a region downloads, relative to the public folder. */
export function sceneryFiles(n: SceneryNeeds): string[] {
  const out = n.surfaces.flatMap((k) => [`scenery/${k}-color.webp`, `scenery/${k}-normal.webp`, `scenery/${k}-rough.webp`]);
  for (const c of n.cards) out.push(`scenery/${c}.webp`);
  if (n.models.some((m) => !inPeaks(m))) out.push('scenery/plants-rocks.glb');
  if (n.models.some(inPeaks)) out.push('scenery/peaks-rocks.glb');
  for (const s of new Set(n.models.map((m) => SKIN[m]))) {
    out.push(`scenery/${s}-color.webp`);
    if (!LEAFY.has(s)) out.push(`scenery/${s}-normal.webp`);
  }
  return out;
}

export class Scenery {
  readonly surfaces = new Map<ScanKind, SurfaceSet>();
  readonly cards = new Map<string, THREE.Texture>();
  private geo = new Map<string, THREE.BufferGeometry>();
  private skins = new Map<string, ScanSkin>();

  /** Geometry (standing on y = 0, real size in metres) and material of a scanned model. */
  model(name: ScanModel): { geo: THREE.BufferGeometry; mat: ScanSkin } | null {
    const geo = this.geo.get(name), mat = this.skins.get(SKIN[name]);
    return geo && mat ? { geo, mat } : null;
  }

  /** Colour the scanned rocks like the region's own stone. */
  tintRocks(c: THREE.ColorRepresentation): void {
    for (const s of ['rockA', 'rockB', 'cliffA', 'cliffB', 'cliffC', 'boulderA']) this.skins.get(s)?.color.set(c);
  }

  static async load(needs: SceneryNeeds, opts: { base: string; anisotropy: number }): Promise<Scenery> {
    const kit = new Scenery();
    const got = new Map<string, THREE.Texture>();
    const tex = async (file: string, color: boolean) => {
      try {
        const t = await loadTexture(opts.base, file, color, opts.anisotropy);
        got.set(file, t);
      } catch (err) {
        console.warn(`[scenery] ${file} unavailable; the coded version is used`, err);
      }
    };
    const files = sceneryFiles(needs);
    const jobs: Promise<void>[] = files.filter((f) => f.endsWith('.webp')).map((f) => tex(f, !/-(normal|rough)\.webp$/.test(f)));
    for (const file of files.filter((f) => f.endsWith('.glb'))) {
      jobs.push(loadModels(opts.base, file).then((m) => { for (const n of needs.models) if (m.has(n)) kit.geo.set(n, m.get(n)!); })
        .catch((err: unknown) => console.warn('[scenery] rocks and plants unavailable; the coded versions are used', err)));
    }
    await Promise.all(jobs);
    for (const k of needs.surfaces) {
      const map = got.get(`scenery/${k}-color.webp`), normalMap = got.get(`scenery/${k}-normal.webp`), roughnessMap = got.get(`scenery/${k}-rough.webp`);
      if (map && normalMap && roughnessMap) kit.surfaces.set(k, { map, normalMap, roughnessMap, normalStrength: 1 });
    }
    for (const c of needs.cards) {
      const t = got.get(`scenery/${c}.webp`);
      if (!t) continue;
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      kit.cards.set(c, t);
    }
    for (const s of new Set(needs.models.map((m) => SKIN[m]))) {
      const map = got.get(`scenery/${s}-color.webp`);
      if (!map) continue;
      const leafy = LEAFY.has(s);
      const look = { map, normalMap: leafy ? null : got.get(`scenery/${s}-normal.webp`) ?? null };
      const m: ScanSkin = lite() ? new THREE.MeshLambertMaterial(look) : new THREE.MeshStandardMaterial({ ...look, roughness: leafy ? 0.75 : 0.9 });
      if (leafy) { m.side = THREE.DoubleSide; m.alphaTest = 0.4; m.alphaToCoverage = true; softLeaves(m); }
      if (s === 'lamp' && m instanceof THREE.MeshStandardMaterial) { m.metalness = 0.5; m.roughness = 0.6; }
      if (!leafy) microDetail(m, { scale: 9, relief: 0.75, tone: 0.6, photo: /^(rock|cliff|boulder)/.test(s) && got.has('scenery/rock-color.webp') ? { map: got.get('scenery/rock-color.webp')!, scale: 3 } : undefined });
      kit.skins.set(s, m);
    }
    return kit;
  }
}

/** Leaves let light through: lit mostly from above on both sides, never black on the far one. */
function softLeaves(m: ScanSkin): void {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      normal = normalize(normal * 0.35 + (viewMatrix * vec4(0.0, 0.8, 0.45, 0.0)).xyz);
      nonPerturbedNormal = normal;`);
  };
  m.customProgramCacheKey = () => 'soft-leaves';
}

let current: Scenery | null = null;
/** The kit the level being built should use (null: coded scenery only). */
export const useScenery = (kit: Scenery | null): void => { current = kit; };
export const scenery = (): Scenery | null => current;

async function bytes(base: string, file: string): Promise<ArrayBuffer> {
  const buf = await (takePreloaded(`scenery:${file}`) ?? Promise.resolve(null));
  if (buf) return buf;
  const res = await fetch(base + file);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}

async function loadTexture(base: string, file: string, color: boolean, anisotropy: number): Promise<THREE.Texture> {
  const blob = new Blob([await bytes(base, file)], { type: 'image/webp' });
  const url = URL.createObjectURL(blob);
  try {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    // model skins follow the glTF rule (first row at the top)
    if (/scenery\/(rockA|rockB|cliffA|cliffB|cliffC|boulderA|fern|weed|flower|stump|log|lamp)-/.test(file)) t.flipY = false;
    return t;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadModels(base: string, file: string): Promise<Map<string, THREE.BufferGeometry>> {
  const gltf = await new GLTFLoader().parseAsync(await bytes(base, file), '');
  gltf.scene.updateMatrixWorld(true);
  const out = new Map<string, THREE.BufferGeometry>();
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // plain floats, so pieces can be joined with coded geometry
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
      const a = mesh.geometry.getAttribute(name);
      const f = new Float32Array(a.count * size);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) f[i * size + k] = a.getComponent(i, k);
      g.setAttribute(name, new THREE.BufferAttribute(f, size));
    }
    if (mesh.geometry.index) g.setIndex(mesh.geometry.index.clone());
    g.applyMatrix4(mesh.matrixWorld);
    out.set(mesh.name || mesh.parent!.name, g);
  });
  return out;
}
