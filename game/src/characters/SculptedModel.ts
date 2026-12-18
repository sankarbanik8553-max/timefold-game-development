import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterId } from '../config/characters';
import { takePreloaded } from '../core/preload';

/** Where a character's GLB is served from (the single place this path is built). */
export function modelUrl(id: CharacterId): string {
  return `${import.meta.env.BASE_URL}models/characters/${id}.glb`;
}

/**
 * Sculpted, rigged character models (Meshy: portrait → full-body reference →
 * textured mesh → auto-rig + clips). One GLB per character in
 * `public/models/characters/<id>.glb`, ~13k triangles, 1024² WebP PBR textures,
 * clips `idle`, `walk`, `run`, `jump` (root motion already removed).
 *
 * Exported in metres, Y-up, feet at y = 0, facing +Z.
 */
export type SculptClip = 'idle' | 'walk' | 'run' | 'jump';

const cache = new Map<CharacterId, Promise<GLTF>>();
let loader: GLTFLoader | null = null;

function load(id: CharacterId): Promise<GLTF> {
  let p = cache.get(id);
  if (!p) {
    loader ??= new GLTFLoader();
    const gl = loader;
    const url = modelUrl(id);
    // bytes fetched by the loading screen are parsed directly; otherwise the loader fetches them
    const parked = takePreloaded(`model:${id}`);
    p = parked
      ? parked.then((buf) => (buf ? gl.parseAsync(buf, '') : gl.loadAsync(url)))
      : gl.loadAsync(url);
    // a failed load is not cached, so a later toggle can try again
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return p;
}

/** Walk/run clip speeds (m/s) the source animations were authored at. */
const WALK_SPEED = 1.5;
const RUN_SPEED = 4.2;

export class SculptedModel {
  readonly root = new THREE.Group();
  /** Bone the wrist gem / Time Core is attached to. */
  wrist: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<SculptClip, THREE.AnimationAction>();
  private current: SculptClip | null = null;

  private constructor(gltf: GLTF) {
    const model = cloneSkinned(gltf.scene);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = false;
        // skinned bounds come from the bind pose; animated limbs can leave them
        m.frustumCulled = false;
      }
      if (o.name === 'LeftHand') this.wrist = o;
    });
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const name = clip.name as SculptClip;
      const a = this.mixer.clipAction(clip);
      if (name === 'jump') a.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
      this.actions.set(name, a);
    }
    this.play('idle', 0);
  }

  /** Resolves when the model is downloaded and parsed (rejects if it cannot be loaded). */
  static whenLoaded(id: CharacterId): Promise<unknown> {
    return load(id);
  }

  static async create(id: CharacterId): Promise<SculptedModel> {
    return new SculptedModel(await load(id));
  }

  private play(name: SculptClip, fade: number): void {
    if (name === this.current) return;
    const next = this.actions.get(name);
    if (!next) return;
    const prev = this.current ? this.actions.get(this.current) : undefined;
    next.reset().setEffectiveWeight(1).play();
    if (prev && fade > 0) prev.crossFadeTo(next, fade, false);
    else prev?.stop();
    this.current = name;
  }

  update(dt: number, speed: number, grounded: boolean): void {
    if (!grounded) this.play('jump', 0.12);
    else if (speed < 0.35) this.play('idle', 0.25);
    else if (speed < 3.2) this.play('walk', 0.2);
    else this.play('run', 0.2);
    const walk = this.actions.get('walk');
    const run = this.actions.get('run');
    if (walk) walk.timeScale = THREE.MathUtils.clamp(speed / WALK_SPEED, 0.6, 2);
    if (run) run.timeScale = THREE.MathUtils.clamp(speed / RUN_SPEED, 0.7, 1.6);
    this.mixer.update(dt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}
