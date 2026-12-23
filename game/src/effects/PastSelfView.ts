import * as THREE from 'three';
import type { CharacterId } from '../config/characters';
import { VISUAL_SCALE } from '../characters/CharacterModel';
import { SculptedModel } from '../characters/SculptedModel';
import type { PastPose } from '../time/PastSelf';

const COLOR = { present: 0x2fd8ff, past: 0xffc04d };

/**
 * The echo of the player's best run: their own figure in light, a little behind the path so it never
 * covers the player, fading out when the two are close together.
 */
export class PastSelfView {
  readonly root = new THREE.Group();
  private mat = new THREE.MeshBasicMaterial({ color: COLOR.present, transparent: true, opacity: 0, fog: false });
  private models = new Map<CharacterId, SculptedModel | null>();
  private shown: CharacterId | null = null;
  private turn = 1;

  constructor(scene: THREE.Scene) {
    this.root.visible = false;
    this.root.name = 'past-self';
    scene.add(this.root);
  }

  get opacity(): number { return this.mat.opacity; }

  private model(id: CharacterId): SculptedModel | null {
    if (!this.models.has(id)) {
      this.models.set(id, null); // while loading (or if it cannot load) there is no figure, only the light at its feet
      SculptedModel.create(id).then((m) => {
        m.root.traverse((o) => { const s = o as THREE.Mesh; if (s.isMesh) { s.material = this.mat; s.castShadow = false; } });
        m.root.position.y = -0.8;
        m.root.scale.multiplyScalar(VISUAL_SCALE);
        m.root.rotation.y = Math.PI / 2;
        m.root.visible = false;
        this.root.add(m.root);
        this.models.set(id, m);
      }).catch(() => undefined);
    }
    return this.models.get(id) ?? null;
  }

  update(dt: number, pose: PastPose | null, player: THREE.Vector3): void {
    const near = pose ? Math.hypot(pose.x - player.x, pose.y - player.y) : 0;
    const want = pose ? 0.12 + 0.43 * Math.min(1, Math.max(0, near - 0.5) / 1.5) : 0;
    this.mat.opacity += (want - this.mat.opacity) * Math.min(1, dt * 6);
    this.root.visible = this.mat.opacity > 0.01;
    if (!pose) return;
    const m = this.model(pose.character);
    if (this.shown !== pose.character) {
      this.shown = pose.character;
      for (const x of this.models.values()) if (x) x.root.visible = x === m;
    }
    if (m) { m.root.visible = true; m.update(dt, pose.speed, pose.grounded); }
    this.mat.color.setHex(COLOR[pose.era]);
    this.root.position.set(pose.x, pose.y, player.z - 0.4);
    this.turn += (pose.facing - this.turn) * Math.min(1, dt * 14);
    this.root.rotation.y = THREE.MathUtils.lerp(-0.55, -Math.PI + 0.55, (1 - this.turn) / 2);
  }
}
