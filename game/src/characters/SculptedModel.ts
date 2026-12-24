import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterId } from '../config/characters';
import type { SwingPose } from './WeaponModel';
import { takePreloaded } from '../core/preload';

/** Where a character's GLB is served from (the single place this path is built). */
export function modelUrl(id: CharacterId): string {
  return `${import.meta.env.BASE_URL}models/characters/${id}.glb`;
}

/**
 * Sculpted, rigged character models (realistic full-body reference → textured mesh
 * → auto-rig + clips, finished by `scripts/characters/`: the whole face is welded to
 * the head bone and every clip keeps the head level). One GLB per character in
 * `public/models/characters/<id>.glb`, ~26k triangles (11k of them the head), WebP PBR
 * textures, clips `idle`, `walk`, `run`, `jump`, `talk` (root motion already removed).
 *
 * Exported in metres, Y-up, feet at y = 0, facing +Z.
 */
export type SculptClip = 'idle' | 'walk' | 'run' | 'jump';

const UP = new THREE.Vector3(0, 1, 0);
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

/** The forest is dim and lit from behind: a little of the model's own colour keeps faces and clothes readable. */
function fillLight(mat: THREE.MeshStandardMaterial): void {
  if (!mat.map || mat.emissiveMap) return; // shared by every copy of the model, so set once
  mat.emissiveMap = mat.map;
  mat.emissive.set(0xffffff);
  mat.emissiveIntensity = 0.32;
  mat.metalness = 0.35; // no reflections to mirror here, so full metal would only turn black
  mat.needsUpdate = true;
}

/** Walk/run clip speeds (m/s) the source animations were authored at. */
const WALK_SPEED = 1.5;
const RUN_SPEED = 5.4;

export class SculptedModel {
  readonly root = new THREE.Group();
  /** Bone the wrist gem / Time Core is attached to. */
  wrist: THREE.Object3D | null = null;
  private bones = new Map<string, THREE.Object3D>();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<SculptClip, THREE.AnimationAction>();
  private current: SculptClip | null = null;
  private readonly model: THREE.Object3D;
  /** Speed a moment ago; the gap to the speed now is how hard the hero is pushing off or braking. */
  private trailing = 0;

  private constructor(gltf: GLTF) {
    const model = cloneSkinned(gltf.scene);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = false;
        // skinned bounds come from the bind pose; animated limbs can leave them
        m.frustumCulled = false;
        fillLight(m.material as THREE.MeshStandardMaterial);
      }
      if (o.name === 'LeftHand') this.wrist = o;
      if ((o as THREE.Bone).isBone) this.bones.set(o.name, o);
    });
    this.model = model;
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
    // walk and run carry on in step: the same foot stays forward through the change
    if (prev && (name === 'run' || name === 'walk') && (this.current === 'run' || this.current === 'walk')) {
      next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
    }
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
    if (run) run.timeScale = THREE.MathUtils.clamp(speed / RUN_SPEED, 0.75, 1.5);
    // lean into the start of a run and back when stopping
    this.trailing += (speed - this.trailing) * Math.min(1, dt * 5);
    const lean = grounded ? THREE.MathUtils.clamp((speed - this.trailing) * 0.045, -0.12, 0.2) : 0;
    this.model.rotation.x += (lean - this.model.rotation.x) * Math.min(1, dt * 12);
    this.mixer.update(dt);
  }

  bone(name: string): THREE.Object3D | null {
    return this.bones.get(name) ?? null;
  }

  /**
   * Lay an attack over the running clip (the rig has no attack clip of its own). Each arm is
   * aimed: `right`/`left` radians up from hanging down, in the plane the character faces.
   * `side` is the model's own right-hand direction in the world.
   */
  poseSwing(p: SwingPose, forward: THREE.Vector3): void {
    if (p.weight <= 0) return;
    this.root.updateWorldMatrix(true, true);
    const chest = this.bones.get('Spine02') ?? this.bones.get('Spine01');
    if (chest) this.turn(chest, UP, p.twist * p.weight);
    this.aimArm('Right', p.right, p.bend, p.weight, forward);
    if (p.left > 0) this.aimArm('Left', p.left, p.bend, p.weight * 0.9, forward);
  }

  /** Point a held weapon (its +Y) `angle` radians up from hanging down, over the way the hand holds it. */
  aimWeapon(w: THREE.Object3D, rest: THREE.Quaternion, angle: number, weight: number, forward: THREE.Vector3): void {
    w.quaternion.copy(rest);
    if (weight <= 0) return;
    w.updateWorldMatrix(true, false);
    const now = new THREE.Vector3(0, 1, 0).applyQuaternion(w.getWorldQuaternion(new THREE.Quaternion()));
    const want = new THREE.Vector3(0, -Math.cos(angle), 0).addScaledVector(forward, Math.sin(angle));
    this.rotateWorld(w, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(now, want), weight));
  }

  /** Turn the upper arm toward the raised direction, then the forearm toward it less the bend. */
  private aimArm(side: 'Left' | 'Right', raise: number, bend: number, weight: number, forward: THREE.Vector3): void {
    const [arm, fore, hand] = [`${side}Arm`, `${side}ForeArm`, `${side}Hand`].map((n) => this.bones.get(n));
    if (!arm || !fore || !hand) return;
    const dir = (a: number) => new THREE.Vector3(0, -Math.cos(a), 0).addScaledVector(forward, Math.sin(a));
    this.aim(arm, fore, dir(raise - bend * 0.35), weight);
    this.aim(fore, hand, dir(raise + bend * 0.65), weight);
  }

  private aim(bone: THREE.Object3D, child: THREE.Object3D, want: THREE.Vector3, weight: number): void {
    const a = bone.getWorldPosition(new THREE.Vector3());
    const now = child.getWorldPosition(new THREE.Vector3()).sub(a).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(now, want.normalize());
    this.rotateWorld(bone, new THREE.Quaternion().slerp(q, weight));
  }

  private turn(bone: THREE.Object3D, axis: THREE.Vector3, angle: number): void {
    this.rotateWorld(bone, new THREE.Quaternion().setFromAxisAngle(axis, angle));
  }

  /** Apply a rotation given in world space to a bone, and refresh what hangs on it. */
  private rotateWorld(bone: THREE.Object3D, q: THREE.Quaternion): void {
    const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    bone.updateWorldMatrix(false, true);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}
