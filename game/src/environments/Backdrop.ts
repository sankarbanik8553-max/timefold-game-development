import * as THREE from 'three';
import { takePreloaded } from '../core/preload';

/**
 * Painted far backdrop (one image per era) behind the 3D forest layers.
 *
 * Images: generated with ForgeGUI (see docs/ASSET_MANIFEST.md) and stored in
 * public/environments. Two stacked planes: the Present painting is opaque, the Past painting
 * fades in on top with the Time Shift blend, so the crossfade needs no custom shader and keeps
 * three.js colour management. The planes stay centred on the camera; their texture scrolls at a
 * fraction of the camera speed, which reads as very distant parallax.
 */
const DEPTH_Z = -92; // behind the farthest tree layer (-34…-48) and in front of the sky dome
const HEIGHT = 118; // covers the view at fov 58 (portrait) from ~104 m away
const ASPECT = 1376 / 768; // source images
const PARALLAX = 0.18; // fraction of camera movement the far forest appears to move
const MIRROR_SPAN = 1.0; // texture repeats per plane (mirrored, so edges never seam)

/** Vertical alpha ramp for alphaMap (three.js reads the green channel): opaque at the bottom, clear at the top. */
function mistRamp(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, 'rgb(235,235,235)');
  grad.addColorStop(0.3, 'rgb(170,170,170)');
  grad.addColorStop(1, 'rgb(0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  return t;
}

const MIST_Z = -43; // just in front of the far edge of the ground blocks (z −46)

/** Load one painting, using the loading screen's downloaded bytes when there are some. */
function loadPainting(baseUrl: string, file: string): Promise<THREE.Texture | null> {
  const url = `${baseUrl}environments/${file}`;
  const parked = takePreloaded(`env:${file}`);
  return (parked ?? Promise.resolve(null)).then((buf) => new Promise<THREE.Texture | null>((resolve) => {
    const src = buf ? URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' })) : url;
    new THREE.TextureLoader().load(
      src,
      (tex) => {
        if (buf) URL.revokeObjectURL(src);
        resolve(tex);
      },
      undefined,
      () => {
        if (buf) URL.revokeObjectURL(src);
        console.warn(`[backdrop] ${file} unavailable; showing the scene without it`);
        resolve(null);
      },
    );
  }));
}

export class Backdrop {
  readonly group = new THREE.Group();
  /** Fog-coloured band that dissolves the far edge of the ground into the painting. */
  readonly mist: THREE.Mesh;
  private mistMat: THREE.MeshBasicMaterial;
  private present: THREE.MeshBasicMaterial;
  private past: THREE.MeshBasicMaterial;
  private textures: THREE.Texture[] = [];
  private width = HEIGHT * ASPECT;
  private pending: Promise<void>[] = [];
  /** Resolves once both paintings have loaded (or failed and been left out). */
  get ready(): Promise<void> {
    return Promise.all(this.pending).then(() => undefined);
  }

  /** Are both paintings up? */
  get complete(): boolean {
    return this.textures.length === 2;
  }

  constructor(baseUrl: string, maxAnisotropy = 4, files = { present: 'backdrop-present.jpg', past: 'backdrop-past.jpg' }) {
    const geo = new THREE.PlaneGeometry(this.width, HEIGHT);
    const mk = (file: string, transparent: boolean) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        fog: false,
        depthWrite: false,
        transparent,
        opacity: transparent ? 0 : 1,
        // the painting is already graded; tone mapping would flatten its contrast
        toneMapped: false,
        visible: false, // shown once the texture has loaded
      });
      this.pending.push(loadPainting(baseUrl, file).then((tex) => {
        if (!tex) return; // painting unavailable: the 3D layers and fog still read as a far forest
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.repeat.set(MIRROR_SPAN, 1);
        tex.anisotropy = maxAnisotropy;
        mat.map = tex;
        mat.visible = true;
        mat.needsUpdate = true;
        this.textures.push(tex);
      }));
      return mat;
    };
    this.present = mk(files.present, false);
    this.past = mk(files.past, true);
    const a = new THREE.Mesh(geo, this.present);
    const b = new THREE.Mesh(geo, this.past);
    b.position.z = 0.05;
    a.renderOrder = -0.6;
    b.renderOrder = -0.5;
    a.frustumCulled = b.frustumCulled = false;
    this.group.add(a, b);
    this.group.position.z = DEPTH_Z;

    this.mistMat = new THREE.MeshBasicMaterial({
      color: 0x7fae9c,
      alphaMap: mistRamp(),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mist = new THREE.Mesh(new THREE.PlaneGeometry(260, 7), this.mistMat);
    this.mist.position.set(0, 1.5, MIST_Z); // spans y −2 … 5 (ground tops sit near y 0)
    this.mist.renderOrder = 1;
    this.mist.frustumCulled = false;
  }

  setMistColor(c: THREE.Color): void {
    this.mistMat.color.copy(c);
  }

  /** Slight dimming keeps the painting behind the 3D layers in tone (values ≤ 1). */
  setTint(present: number, past: number): void {
    this.present.color.setScalar(present);
    this.past.color.setScalar(past);
  }

  /** 0 = Present painting, 1 = Past painting. */
  setEraBlend(t: number): void {
    this.past.opacity = t;
    // fully covered: skip drawing the Present plane
    this.present.visible = !!this.present.map && t < 0.999;
  }

  update(camera: THREE.Vector3): void {
    this.group.position.x = camera.x;
    this.mist.position.x = camera.x;
    // vertical framing: the horizon follows the camera closely so the sky never shows a gap
    this.group.position.y = camera.y * 0.85 + 22;
    const offset = (camera.x * PARALLAX) / this.width;
    for (const t of this.textures) t.offset.x = offset;
  }

  dispose(): void {
    for (const t of this.textures) t.dispose();
    (this.group.children[0] as THREE.Mesh).geometry.dispose();
    this.mist.geometry.dispose();
    this.mistMat.alphaMap?.dispose();
  }
}
