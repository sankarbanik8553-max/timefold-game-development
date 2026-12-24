/**
 * Real-time 3D showcase for one character GLB (three.js). Loaded lazily by CharacterViewer so the map
 * pages never download three.js. Owns its renderer, camera, lights, plinth and animation mixer, and frees
 * every GPU resource on dispose / model change.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ViewMode = 'default' | 'closeup' | 'turntable';

interface Framing { target: THREE.Vector3; dist: number; height: number }
const FRAMING: Record<ViewMode, Framing> = {
  default: { target: new THREE.Vector3(0, 0.78, 0), dist: 4.6, height: 1.0 },
  turntable: { target: new THREE.Vector3(0, 0.78, 0), dist: 4.6, height: 1.0 },
  closeup: { target: new THREE.Vector3(0, 1.5, 0), dist: 1.15, height: 1.58 },
};

export class ModelStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  private clock = new THREE.Clock();
  private loader = new GLTFLoader();
  private pivot = new THREE.Group();
  private model: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private idle: THREE.AnimationAction | null = null;
  private talkAction: THREE.AnimationAction | null = null;
  private rim: THREE.PointLight;
  private ring: THREE.Mesh;
  private mode: ViewMode = 'default';
  private yaw = 0;
  private yawVel = 0;
  private dragX: number | null = null;
  private loadToken = 0;
  private camPos = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private resizeObs: ResizeObserver;
  private disposed = false;

  constructor(private host: HTMLElement, private reducedMotion: boolean) {
    // Throws when WebGL is unavailable; the caller keeps the portrait in that case.
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const cv = this.renderer.domElement;
    cv.className = 'stage-canvas';
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);

    this.scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x1a1408, 1.1));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(1.7, 2.9, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.5; key.shadow.camera.right = 1.5; key.shadow.camera.top = 2.2; key.shadow.camera.bottom = -0.5;
    key.shadow.bias = -0.0005;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xd6e0ff, 1.7); // soft light on the shaded side of the face
    fill.position.set(-2, 1.7, 3.2);
    this.scene.add(fill);
    this.rim = new THREE.PointLight(0xffffff, 6, 8, 1.6);
    this.rim.position.set(0, 2.1, -1.6);
    this.scene.add(this.rim);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.8, 0.12, 64),
      new THREE.MeshStandardMaterial({ color: 0x141a2e, metalness: 0.6, roughness: 0.45 }),
    );
    plinth.position.y = -0.06;
    plinth.receiveShadow = true;
    this.scene.add(plinth);
    this.ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xe2bd62 }),
    );
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.001;
    this.scene.add(this.ring);
    this.scene.add(this.pivot);

    const f = FRAMING.default;
    this.camTarget.copy(f.target);
    this.camPos.set(0, f.height, f.dist);

    cv.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  /** Loads a GLB, replacing the current model. Resolves with the clip names; rejects on a load error. */
  async load(url: string, accent: string): Promise<string[]> {
    const token = ++this.loadToken;
    const gltf = await this.loader.loadAsync(url);
    if (token !== this.loadToken || this.disposed) { disposeObject(gltf.scene); throw new DOMException('superseded', 'AbortError'); }
    this.clearModel();
    const root = gltf.scene;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; }
    });
    this.pivot.add(root);
    this.model = root;
    this.yaw = 0; this.yawVel = 0;
    const accentColor = new THREE.Color(accent);
    this.rim.color.copy(accentColor);
    (this.ring.material as THREE.MeshBasicMaterial).color.copy(accentColor).lerp(new THREE.Color(0xe2bd62), 0.35);

    this.mixer = new THREE.AnimationMixer(root);
    const clip = (n: string) => gltf.animations.find((a) => a.name.toLowerCase() === n);
    const idle = clip('idle') ?? gltf.animations[0];
    const talk = clip('talk');
    this.idle = idle ? this.mixer.clipAction(idle) : null;
    this.talkAction = talk ? this.mixer.clipAction(talk) : null;
    this.idle?.play();
    return gltf.animations.map((a) => a.name);
  }

  get canTalk() { return this.talkAction !== null; }

  /** Cross-fades between idle and the talk gesture clip (only models with a talk clip). */
  talk(on: boolean): void {
    if (!this.idle || !this.talkAction) return;
    const from = on ? this.idle : this.talkAction;
    const to = on ? this.talkAction : this.idle;
    if (to.isRunning() && to.getEffectiveWeight() > 0.99) return;
    to.reset().setEffectiveWeight(1).play();
    from.crossFadeTo(to, 0.35, false);
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    if (this.reducedMotion) this.snapCamera();
  }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    this.clearModel();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private clearModel(): void {
    this.mixer?.stopAllAction();
    if (this.model) { this.mixer?.uncacheRoot(this.model); this.pivot.remove(this.model); disposeObject(this.model); }
    this.model = null; this.mixer = null; this.idle = null; this.talkAction = null;
  }

  private snapCamera(): void {
    const f = FRAMING[this.mode];
    this.camTarget.copy(f.target);
    this.camPos.set(0, f.height, f.dist);
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Narrow stages: pull back so the whole figure stays in frame.
    this.camera.fov = w / h < 0.8 ? 38 : 30;
    this.camera.updateProjectionMatrix();
  }

  private onDown = (e: PointerEvent) => { this.dragX = e.clientX; this.yawVel = 0; };
  private onMove = (e: PointerEvent) => {
    if (this.dragX === null) return;
    const dx = e.clientX - this.dragX;
    this.dragX = e.clientX;
    this.yaw += dx * 0.012;
    this.yawVel = dx * 0.012;
  };
  private onUp = () => { this.dragX = null; };

  private tick = () => {
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.mixer?.update(dt);
    if (this.dragX === null) {
      if (this.mode === 'turntable') this.yaw += dt * 0.6;
      else { this.yaw += this.yawVel; this.yawVel *= 0.9; }
    }
    this.pivot.rotation.y = this.yaw;
    const f = FRAMING[this.mode];
    const k = this.reducedMotion ? 1 : 1 - Math.pow(0.002, dt);
    this.camTarget.lerp(f.target, k);
    this.camPos.lerp(new THREE.Vector3(0, f.height, f.dist), k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    this.renderer.render(this.scene, this.camera);
  };
}

function disposeObject(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat) continue;
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
}
