import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Sculpted monster models (Meshy, text to 3D; see ASSET_MANIFEST.md), one GLB each in
 * `public/models/enemies/`. In metres, Y-up, facing +Z, standing at y = 0 (the wisp, the
 * drone and the fist are centred on the origin). They have no skeleton: the views move them.
 *
 * The procedural bodies stay as the fallback: a view shows them until its sculpt has
 * loaded, and keeps them if it cannot be loaded.
 */
export type SculptId = 'shadowling' | 'thornCrawler' | 'echoWisp' | 'crystalStalker' | 'chronariDrone' | 'riftHound' | 'memoryPhantom' | 'guardian-body' | 'guardian-fist' | 'warden-body';
export const SCULPT_IDS: readonly SculptId[] = ['shadowling', 'thornCrawler', 'echoWisp', 'crystalStalker', 'chronariDrone', 'riftHound', 'memoryPhantom', 'guardian-body', 'guardian-fist', 'warden-body'];

export const enemyModelPath = (id: SculptId): string => `models/enemies/${id}.glb`;

const cache = new Map<SculptId, Promise<THREE.Mesh>>();

/** Fetch and parse once. A failed load is not cached, so a later level can try again. */
export function loadSculpt(id: SculptId): Promise<THREE.Mesh> {
  let p = cache.get(id);
  if (!p) {
    p = new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${enemyModelPath(id)}`).then((g) => {
      let mesh: THREE.Mesh | null = null;
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh; });
      if (!mesh) throw new Error(`${id}: no mesh in the file`);
      return mesh;
    });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

/** Start fetching the models a level needs, so they are there before the first fight. */
export function preloadSculpts(ids: Iterable<string>): void {
  if (typeof document === 'undefined') return; // unit tests have no renderer
  for (const id of ids) if ((SCULPT_IDS as readonly string[]).includes(id)) void loadSculpt(id as SculptId).catch(() => undefined);
}

/** One copy of a model: shared geometry and textures, its own material. */
export class Sculpt {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.MeshStandardMaterial;
  private white = new THREE.Color('#ffffff');

  constructor(source: THREE.Mesh, name: string, /** How brightly its own colours shine in the dark. */ private rest = 0.35, tint?: string) {
    if (tint) this.white.set(tint);
    this.mat = (source.material as THREE.MeshStandardMaterial).clone();
    // The painted colours also light the model: eyes and crystals are bright, bodies dark.
    this.mat.emissiveMap = this.mat.map;
    this.mat.userData.fades = true;
    this.mat.metalness = Math.min(this.mat.metalness, 0.6);
    this.mesh = new THREE.Mesh(source.geometry, this.mat);
    source.matrixWorld.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale); // undo quantisation
    this.mesh.name = name;
    this.mesh.castShadow = true;
    this.set(1, 0, this.white);
  }

  /** `heat` 0..1 turns the glow to `hot` (the telegraph colour). */
  set(opacity: number, heat: number, hot: THREE.Color, dim = 1): void {
    const see = opacity < 0.999;
    if (this.mat.transparent !== see) {
      this.mat.transparent = see;
      this.mat.needsUpdate = true;
    }
    this.mat.opacity = opacity;
    this.mat.emissive.copy(this.white).lerp(hot, heat);
    this.mat.emissiveIntensity = (this.rest + 1.6 * heat) * dim;
    // the warning must show on dark bodies too: tint the surface itself
    this.mat.color.copy(this.white).lerp(hot, heat * 0.55);
  }

  dispose(): void {
    this.mat.dispose(); // geometry and textures are shared
  }
}

/** Load `id` and hand a copy to `use`; does nothing if it cannot be loaded or `alive` says no. */
export function withSculpt(id: SculptId, name: string, rest: number, alive: () => boolean, use: (s: Sculpt) => void, tint?: string): void {
  if (typeof document === 'undefined') return;
  loadSculpt(id).then((m) => { if (alive()) use(new Sculpt(m, name, rest, tint)); }, () => undefined);
}
