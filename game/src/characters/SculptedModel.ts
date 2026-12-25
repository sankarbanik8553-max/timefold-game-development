import { closeHand } from './handGrip';
import { characterDepth } from './characterDepth';
import { lite } from '../effects/glowLight';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CharacterId } from '../config/characters';
import type { SwingPose } from './WeaponModel';
import { takePreloaded } from '../core/preload';
import { PowerFx } from './PowerFx';
import { AIR_GRACE, ClipBlend, gait } from './clipBlend';
import { Leap } from './leap';

/** Where a character's GLB is served from (the single place this path is built). */
export function modelUrl(id: CharacterId): string {
  return `${import.meta.env.BASE_URL}models/characters/${id}.glb`;
}

/**
 * Sculpted, rigged character models (realistic full-body reference → textured mesh
 * → auto-rig + clips, finished by `scripts/characters/`: the whole face is welded to
 * the head bone and every clip keeps the head level). One GLB per character in
 * `public/models/characters/<id>.glb`, ~26k triangles (11k of them the head), WebP PBR
 * textures, clips `idle` (the hero's own stance), `walk`, `run`, `jump`, `talk`, `power` (their
 * signature move; `cast` plays it over whatever the legs are doing). Root motion already removed.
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

const fill = (): number => (lite() ? 0.24 : 0.16);
/** The forest is dim and lit from behind: a little of the model's own colour keeps faces and clothes readable. */
function fillLight(mat: THREE.MeshStandardMaterial): void {
  if (!mat.map || mat.emissiveMap) return; // shared by every copy of the model, so set once
  characterDepth(mat, !lite(), 1);
  mat.emissiveMap = mat.map;
  mat.emissive.set(0xffffff);
  mat.emissiveIntensity = fill();
  mat.metalness = 0.35; // no reflections to mirror here, so full metal would only turn black
  mat.needsUpdate = true;
}

/** Walk/run clip speeds (m/s) the source animations were authored at. */
const WALK_SPEED = 1.5;
const RUN_SPEED = 5.4;

/** The part of the signature move shown when a power is used in play: seconds into the clip, and how fast. */
export const CAST: Record<CharacterId, { from: number; to: number; rate: number }> = {
  aaron: { from: 0.55, to: 2.5, rate: 1.7 },
  aerin: { from: 0.5, to: 3.1, rate: 1.7 },
  kael: { from: 0.7, to: 2.9, rate: 1.6 },
  nyra: { from: 0.4, to: 2.6, rate: 1.7 },
};
const ABOVE_THE_WAIST = /^(Spine|neck|Head|Left(Shoulder|Arm|ForeArm|Hand)|Right(Shoulder|Arm|ForeArm|Hand))/i;
/** Heavy enough to win over the legs' clip on the bones both move. */
const CAST_WEIGHT = 9;
/** Standing still this long, the hero tries out their power, quietly. */
const RESTLESS = 11;

export class SculptedModel {
  readonly root = new THREE.Group();
  /** Bone the wrist gem / Time Core is attached to. */
  wrist: THREE.Object3D | null = null;
  private bones = new Map<string, THREE.Object3D>();
  private mixer: THREE.AnimationMixer;
  private actions = new Map<SculptClip, THREE.AnimationAction>();
  private blend!: ClipBlend<SculptClip>;
  private air = 0;
  private leap = new Leap();
  /** Bones turned over the clips this frame, as the clips had them. */
  private laid = new Map<THREE.Object3D, THREE.Quaternion>();
  private hurt = 0;
  private readonly model: THREE.Object3D;
  /** Speed a moment ago; the gap to the speed now is how hard the hero is pushing off or braking. */
  private trailing = 0;
  private power: THREE.AnimationAction | null = null;
  private castT = -1;
  private still = 0;
  private fx: PowerFx | null = null;

  private constructor(gltf: GLTF, private readonly id: CharacterId) {
    const model = cloneSkinned(gltf.scene);
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = !lite(); // an arm shades the coat, a strap shades the chest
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
      if (clip.name === 'power') {
        const upper = new THREE.AnimationClip('cast', clip.duration, clip.tracks.filter((t) => ABOVE_THE_WAIST.test(t.name)));
        this.power = this.mixer.clipAction(upper);
        continue;
      }
      const name = clip.name as SculptClip;
      const a = this.mixer.clipAction(clip);
      if (name === 'jump') a.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true;
      this.actions.set(name, a);
    }
    this.blend = new ClipBlend(this.actions.keys());
    for (const a of this.actions.values()) a.setEffectiveWeight(0);
    this.play('idle', 0);
  }

  /** Resolves when the model is downloaded and parsed (rejects if it cannot be loaded). */
  static whenLoaded(id: CharacterId): Promise<unknown> {
    return load(id);
  }

  /** Load a hero and hand their pictures to the graphics chip, so showing them later costs nothing. */
  static async prepare(id: CharacterId, renderer: THREE.WebGLRenderer): Promise<void> {
    const g = await load(id);
    g.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m) for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) renderer.initTexture(t);
    });
  }

  static async create(id: CharacterId): Promise<SculptedModel> {
    return new SculptedModel(await load(id), id);
  }

  private play(name: SculptClip, fade: number): void {
    const was = this.blend.current;
    if (!this.blend.go(name, fade)) return;
    const next = this.actions.get(name)!;
    const prev = was ? this.actions.get(was) : undefined;
    // a clip that is still fading out carries on from where it is; only a finished one starts again
    if (this.blend.of(name) < 0.02) {
      next.reset().play();
      // walk and run carry on in step: the same foot stays forward through the change
      if (prev && (name === 'run' || name === 'walk') && (was === 'run' || was === 'walk')) {
        next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      }
    }
  }

  /** Use the hero's power: the signature move from the waist up, with its effects in `color` (none: the move alone). */
  cast(color?: number): void {
    if (!this.power) return;
    const c = CAST[this.id];
    this.castT = c.from;
    this.still = 0;
    this.power.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(0).play();
    this.power.clampWhenFinished = true;
    this.power.timeScale = 0; // stepped below, so it always starts and stops where it should
    this.fx?.stop();
    if (color === undefined) return;
    this.fx ??= new PowerFx(this.root, 0.6, false);
    this.fx.bind(this.id, `#${color.toString(16).padStart(6, '0')}`, this.model);
    this.fx.play(c.from, c.rate);
  }

  /** The signature move is being shown. */
  get casting(): boolean { return this.castT >= 0; }

  private stepCast(dt: number): void {
    if (!this.power || this.castT < 0) return;
    const c = CAST[this.id];
    this.castT += dt * c.rate;
    const shown = Math.min((this.castT - c.from) / 0.25, (c.to - this.castT) / 0.45, 1);
    if (shown <= 0) { this.castT = -1; this.power.stop(); return; }
    this.power.time = this.castT;
    this.power.setEffectiveWeight(CAST_WEIGHT * shown ** 3);
  }

  update(dt: number, speed: number, grounded: boolean, vy = 0): void {
    // what was laid over the clips last frame comes off first
    for (const [b, q] of this.laid) b.quaternion.copy(q);
    this.laid.clear();
    this.leap.step(dt, grounded, vy, speed);
    this.air = grounded ? 0 : this.air + dt;
    if (grounded) this.play(gait(speed, this.blend.current), 0.2);
    this.blend.step(dt);
    for (const [name, a] of this.actions) {
      const w = this.blend.of(name);
      a.setEffectiveWeight(w);
      if (w === 0 && a.isRunning()) a.stop();
    }
    const walk = this.actions.get('walk');
    const run = this.actions.get('run');
    // nothing to push against in the air: the stride stops where it was
    const stride = this.air > AIR_GRACE ? 0 : 1;
    if (walk) walk.timeScale = stride * THREE.MathUtils.clamp(speed / WALK_SPEED, 0.6, 2);
    if (run) run.timeScale = stride * THREE.MathUtils.clamp(speed / RUN_SPEED, 0.75, 1.5);
    // lean into the start of a run and back when stopping
    this.trailing += (speed - this.trailing) * Math.min(1, dt * 5);
    const lean = grounded ? THREE.MathUtils.clamp((speed - this.trailing) * 0.045, -0.12, 0.2) : 0;
    this.model.rotation.x += (lean - this.model.rotation.x) * Math.min(1, dt * 12);
    this.still = grounded && speed < 0.1 && !this.casting ? this.still + dt : 0;
    if (this.still > RESTLESS) this.cast();
    this.stepCast(dt);
    this.mixer.update(dt);
    this.fx?.update(dt);
  }

  /** The body of a jump, laid over the clips: it follows how fast he really rises or falls (`leap.ts`). */
  poseJump(forward: THREE.Vector3): void {
    const p = this.leap.pose();
    this.model.position.y = -p.dip;
    if (p.weight <= 0.001) return;
    this.still = 0;
    this.root.updateWorldMatrix(true, true);
    const across = new THREE.Vector3().crossVectors(UP, forward);
    const down = (a: number, out = 0) => new THREE.Vector3(0, -Math.cos(a), 0).addScaledVector(forward, Math.sin(a)).addScaledVector(across, out);
    const chest = this.bones.get('Spine01') ?? this.bones.get('Spine02');
    if (chest) this.turn(chest, across, p.lean * p.weight);
    for (const [side, leg, arm, out] of [['Left', p.legs[0], p.arms[0], 1], ['Right', p.legs[1], p.arms[1], -1]] as const) {
      const [thigh, shin, foot] = [`${side}UpLeg`, `${side}Leg`, `${side}Foot`].map((n) => this.bones.get(n));
      if (thigh && shin && foot) {
        const flat = foot.getWorldQuaternion(new THREE.Quaternion());
        this.aim(thigh, shin, down(leg.thigh, out * 0.06), p.weight);
        this.aim(shin, foot, down(leg.thigh - leg.knee, out * 0.03), p.weight);
        const now = foot.getWorldQuaternion(new THREE.Quaternion());
        // on the ground the sole stays flat; in the air the toes hang a little
        this.rotateWorld(foot, flat.multiply(now.invert()).slerp(new THREE.Quaternion(), p.dip > 0 ? 0 : 0.6));
      }
      if (this.casting) continue;
      const [upper, fore, hand] = [`${side}Arm`, `${side}ForeArm`, `${side}Hand`].map((n) => this.bones.get(n));
      if (upper && fore && hand) {
        this.aim(upper, fore, down(arm.raise, out * arm.out), p.weight);
        this.aim(fore, hand, down(arm.raise + arm.bend, out * arm.out * 0.5), p.weight);
      }
    }
  }

  /** Just hit: a soft red glow that fades out over the moment of mercy (0: none). */
  setHurt(left: number, time: number): void {
    if (left <= 0 && this.hurt <= 0) return;
    this.hurt = left;
    const k = left > 0 ? Math.min(1, left * 2.5) * (0.62 + 0.38 * Math.cos(time * 14)) : 0;
    this.model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m?.emissiveMap) return;
      m.emissive.setRGB(1 + k * 1.6, 1 - k * 0.45, 1 - k * 0.5);
      m.emissiveIntensity = fill() * (1 + k);
    });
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
    this.still = 0;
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

  private open: { mesh: THREE.SkinnedMesh; geometry: THREE.BufferGeometry } | null = null;

  /**
   * Close these hands round a handle of this radius (metres), or open them again (no sides).
   * Returns the middle of the handle in each hand's bone space.
   */
  closeHands(sides: readonly ('Left' | 'Right')[], handle: number): Partial<Record<'Left' | 'Right', THREE.Vector3>> {
    if (!this.open) {
      this.model.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !this.open) this.open = { mesh: m, geometry: m.geometry }; });
    }
    const at: Partial<Record<'Left' | 'Right', THREE.Vector3>> = {};
    if (!this.open) return at;
    const { mesh, geometry } = this.open;
    let shape = geometry;
    for (const side of sides) {
      const bone = this.bones.get(`${side}Hand`);
      if (!bone) continue;
      const grip = closeHand(mesh, bone.name, handle / new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x, shape);
      if (!grip) continue;
      if (shape !== geometry) shape.dispose();
      shape = grip.geometry;
      at[side] = grip.at;
    }
    if (mesh.geometry !== geometry && mesh.geometry !== shape) mesh.geometry.dispose();
    mesh.geometry = shape;
    return at;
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
    if (!this.laid.has(bone)) this.laid.set(bone, bone.quaternion.clone());
    const parent = bone.parent!.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    bone.updateWorldMatrix(false, true);
  }

  dispose(): void {
    this.fx?.dispose();
    this.mixer.stopAllAction();
    this.root.removeFromParent();
  }
}
