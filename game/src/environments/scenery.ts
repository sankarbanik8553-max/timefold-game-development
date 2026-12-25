import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lite } from '../effects/glowLight';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { takePreloaded } from '../core/preload';
import { mossy } from './forestFloor';
import { microDetail } from './microDetail';
import type { SurfaceKind, SurfaceSet } from './realism';

/**
 * Scanned scenery: photographed materials, rocks and plants from Poly Haven (CC0), prepared by
 * scripts/scenery (see docs/ASSET_MANIFEST.md). Loaded before a level is built. Whatever cannot
 * be loaded is simply missing here, and the builders fall back to the coded version of it.
 */
export type ScanKind = SurfaceKind | 'cliff' | 'paving' | 'wood' | 'snow' | 'litter' | 'path';
export type ScanModel = 'rock0' | 'rock1' | 'rock2' | 'rock3' | 'stone0' | 'stone1' | 'stone2' | 'fern0' | 'fern1' | 'fern2'
  | 'oakTrunk' | 'oakLimbs' | 'oldTrunk' | 'oldLimbs' | 'bentTrunk' | 'bentLimbs' | 'stump2' | 'log2' | 'branch0' | 'branch1' | 'branch2' | 'bark0' | 'bark1'
  | 'weed0' | 'weed1' | 'flower0' | 'flower1' | 'stump' | 'log' | 'lamp' | 'cliff0' | 'cliff1' | 'cliff2' | 'boulder0';

type CardSheet = 'leaves' | 'grass-cards' | 'trees' | 'firs' | 'brush';

export type ScanSkin = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

/** Which texture pair each model wears. */
const SKIN: Record<ScanModel, string> = {
  rock0: 'rockA', rock1: 'rockA', rock2: 'rockA', rock3: 'rockA', stone0: 'rockB', stone1: 'rockB', stone2: 'rockB',
  fern0: 'fern', fern1: 'fern', fern2: 'fern', weed0: 'weed', weed1: 'weed', flower0: 'flower', flower1: 'flower',
  stump: 'stump', log: 'log', lamp: 'lamp', 
  oakTrunk: 'oakTrunk', oakLimbs: 'oakLimbs', oldTrunk: 'oldTrunk', oldLimbs: 'oldLimbs', bentTrunk: 'bentTrunk', bentLimbs: 'bentLimbs',
  stump2: 'stump2', log2: 'log2', branch0: 'branch', branch1: 'branch', branch2: 'branch', bark0: 'barkbits', bark1: 'barkbits',
  cliff0: 'cliffA', cliff1: 'cliffB', cliff2: 'cliffC', boulder0: 'boulderA',
};
/** The mountain's own rocks lie in a file of their own, so that no other region has to load them. */
const inPeaks = (n: ScanModel) => /^(cliff|boulder)/.test(n);
const isTree = (n: ScanModel) => /(Trunk|Limbs)$/.test(n);
/** What the plain set has too, and the fine set brings again with more detail. */
const FINER = /^(rock\d|stone\d|fern\d|stump|log)$/;
const ONLY_FINE = /^(stump2|log2|branch\d|bark\d)$/;
/** Pictures that exist in the fine set (public/scenery/hd, four times the detail, kept packed on the graphics chip). */
const FINE_SHEETS = new Set(['leaves', 'grass-cards', 'trees', 'brush']);
const FINE_SKINS = new Set(['rockA', 'rockB', 'fern', 'stump', 'log', 'stump2', 'log2', 'branch', 'barkbits', 'oakTrunk', 'oakLimbs', 'oldTrunk', 'oldLimbs', 'bentTrunk', 'bentLimbs']);
const LEAFY = new Set(['fern', 'weed', 'flower']);

export interface SceneryNeeds {
  surfaces: readonly ScanKind[];
  models: readonly ScanModel[];
  /** Tree crowns, bushes and ivy; grass; distant trees. */
  cards: readonly CardSheet[];
  /** What the fine set adds to this region. */
  fine?: Partial<Pick<SceneryNeeds, 'surfaces' | 'models' | 'cards'>>;
}

/** Every file a region downloads, relative to the public folder. */
export function sceneryFiles(n: SceneryNeeds, fine = false): string[] {
  if (fine) {
    const all = withFine(n);
    const hd = all.surfaces.flatMap((k) => [`scenery/hd/${k}-color.ktx2`, `scenery/hd/${k}-normal.ktx2`, `scenery/hd/${k}-rough.ktx2`]);
    for (const c of all.cards) hd.push(...(FINE_SHEETS.has(c) ? [`scenery/hd/${c}.ktx2`, `scenery/hd/${c}-normal.ktx2`] : [`scenery/${c}.webp`]));
    if (all.models.some((m) => !inPeaks(m) && !isTree(m) && !FINER.test(m) && !ONLY_FINE.test(m))) hd.push('scenery/plants-rocks.glb');
    if (all.models.some(inPeaks)) hd.push('scenery/peaks-rocks.glb');
    if (all.models.some((m) => FINER.test(m) || ONLY_FINE.test(m))) hd.push('scenery/hd/land.glb');
    if (all.models.some(isTree)) hd.push('scenery/hd/trees.glb');
    for (const s of new Set(all.models.map((m) => SKIN[m]))) {
      if (FINE_SKINS.has(s)) hd.push(`scenery/hd/${s}-color.ktx2`, `scenery/hd/${s}-normal.ktx2`);
      else { hd.push(`scenery/${s}-color.webp`); if (!LEAFY.has(s)) hd.push(`scenery/${s}-normal.webp`); }
    }
    return hd;
  }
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

const withFine = (n: SceneryNeeds): SceneryNeeds => ({
  surfaces: [...n.surfaces, ...n.fine?.surfaces ?? []], models: [...n.models, ...n.fine?.models ?? []], cards: [...n.cards, ...n.fine?.cards ?? []],
});

export class Scenery {
  /** The fine set is in use. */
  fine = false;
  /** Which way the leaves on a card face (fine set only). */
  readonly cardNormals = new Map<string, THREE.Texture>();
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

  static async load(asked: SceneryNeeds, opts: { base: string; anisotropy: number; fine?: THREE.WebGLRenderer | null }): Promise<Scenery> {
    const kit = new Scenery();
    kit.fine = Boolean(opts.fine);
    const needs = kit.fine ? withFine(asked) : asked;
    const ktx = opts.fine ? new KTX2Loader().setTranscoderPath(`${opts.base}basis/`).detectSupport(opts.fine) : null;
    const got = new Map<string, THREE.Texture>();
    const tex = async (file: string, color: boolean) => {
      try {
        const t = file.endsWith('.ktx2') ? await loadPacked(ktx!, opts.base, file, color, opts.anisotropy) : await loadTexture(opts.base, file, color, opts.anisotropy);
        got.set(file, t);
      } catch (err) {
        console.warn(`[scenery] ${file} unavailable; the coded version is used`, err);
      }
    };
    const files = sceneryFiles(asked, kit.fine);
    const at = (name: string) => got.get(`scenery/hd/${name}.ktx2`) ?? got.get(`scenery/${name}.webp`);
    const geos = new Map<string, Map<string, THREE.BufferGeometry>>();
    const jobs: Promise<void>[] = files.filter((f) => !f.endsWith('.glb')).map((f) => tex(f, !/-(normal|rough)\.\w+$/.test(f)));
    for (const file of files.filter((f) => f.endsWith('.glb'))) {
      jobs.push(loadModels(opts.base, file).then((m) => { geos.set(file, m); })
        .catch((err: unknown) => console.warn('[scenery] rocks and plants unavailable; the coded versions are used', err)));
    }
    await Promise.all(jobs);
    ktx?.dispose();
    // in the order asked for, so the finer shapes come last and win
    for (const file of files) for (const n of needs.models) { const g = geos.get(file)?.get(n); if (g) kit.geo.set(n, g); }
    for (const k of needs.surfaces) {
      const map = at(`${k}-color`), normalMap = at(`${k}-normal`), roughnessMap = at(`${k}-rough`);
      if (map && normalMap && roughnessMap) kit.surfaces.set(k, { map, normalMap, roughnessMap, normalStrength: 1 });
    }
    for (const c of needs.cards) {
      const t = at(c), n = got.get(`scenery/hd/${c}-normal.ktx2`);
      if (!t) continue;
      if (n) { n.wrapS = n.wrapT = THREE.ClampToEdgeWrapping; kit.cardNormals.set(c, n); }
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      kit.cards.set(c, t);
    }
    for (const s of new Set(needs.models.map((m) => SKIN[m]))) {
      const map = at(`${s}-color`);
      if (!map) continue;
      const leafy = LEAFY.has(s);
      const look = { map, normalMap: leafy && !kit.fine ? null : at(`${s}-normal`) ?? null };
      const m: ScanSkin = lite() ? new THREE.MeshLambertMaterial(look) : new THREE.MeshStandardMaterial({ ...look, roughness: leafy ? 0.75 : 0.9 });
      if (leafy) { m.side = THREE.DoubleSide; m.alphaTest = 0.4; m.alphaToCoverage = true; softLeaves(m); }
      if (/(Trunk|Limbs)$/.test(s) || s === 'stump2' || s === 'log2') mossy(m, s.endsWith('Trunk') ? 1.5 : s.endsWith('Limbs') ? 0.01 : 0.35);
      if (s === 'lamp' && m instanceof THREE.MeshStandardMaterial) { m.metalness = 0.5; m.roughness = 0.6; }
      if (!leafy) microDetail(m, { scale: 9, relief: 0.75, tone: 0.6, photo: /^(rock|cliff|boulder)/.test(s) && at('rock-color') ? { map: at('rock-color')!, scale: 3 } : undefined });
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

/** A picture the graphics chip keeps packed: a quarter of the memory, and nothing to unpack while playing. */
async function loadPacked(loader: KTX2Loader, base: string, file: string, color: boolean, anisotropy: number): Promise<THREE.Texture> {
  const buf = await bytes(base, file);
  const t = await new Promise<THREE.Texture>((done, fail) => { void loader.parse(buf, done, fail); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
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
