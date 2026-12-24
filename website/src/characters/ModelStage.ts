/**
 * Real-time 3D showcase for one character GLB (three.js). Loaded lazily by CharacterViewer so the map
 * pages never download three.js. Owns its renderer, camera, lights and animation mixer, and frees
 * every GPU resource on dispose / model change.
 */
import { characterDepth } from './characterDepth';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PowerFx } from './PowerFx';

export type ViewMode = 'default' | 'closeup';

interface Framing { target: THREE.Vector3; dist: number; height: number }
const FRAMING: Record<ViewMode, Framing> = {
  default: { target: new THREE.Vector3(0, 1.02, 0), dist: 4.6, height: 1.25 },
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
  private powerAction: THREE.AnimationAction | null = null;
  private current: THREE.AnimationAction | null = null;
  private fx: PowerFx;
  private rim: THREE.PointLight;
  private place: THREE.WebGLRenderTarget | null = null;
  private mode: ViewMode = 'default';
  private yaw = 0;
  private yawVel = 0;
  private dragX: number | null = null;
  private downAt: { x: number; y: number; t: number } | null = null;
  private loadToken = 0;
  private camPos = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private resizeObs: ResizeObserver;
  private disposed = false;

  constructor(private host: HTMLElement, private reducedMotion: boolean, private onTap: () => void = () => {}) {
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

    const sky = new THREE.HemisphereLight(0xdfe9ec, 0x3a3028, 1.3);
    this.scene.add(sky);
    this.lightFromPlace(sky);
    const key = new THREE.DirectionalLight(0xfff1d6, 2.4);
    key.position.set(-2.2, 3.6, 3.4); // from the left, so the shadow falls long to the right
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 2.5;
    key.shadow.camera.left = -2.5; key.shadow.camera.right = 2.5; key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -2;
    key.shadow.bias = -0.0005;
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xd6e0ff, 0.75); // soft light on the shaded side of the face
    fill.position.set(2, 1.7, 3.2);
    this.scene.add(fill);
    this.rim = new THREE.PointLight(0xffffff, 4, 8, 1.6);
    this.rim.position.set(0, 2.1, -1.6);
    this.scene.add(this.rim);

    // no pedestal: the hero stands on the ground of the scene, and only the shadow is drawn
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.ShadowMaterial({ color: 0x05060f, opacity: 0.55 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.scene.add(this.pivot);
    this.fx = new PowerFx(this.pivot);

    const f = FRAMING.default;
    this.camTarget.copy(f.target);
    this.camPos.set(0, f.height, f.dist);

    cv.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  /** The same light and reflections as the lobby, taken from the picture of the place. */
  private lightFromPlace(sky: THREE.HemisphereLight): void {
    new THREE.TextureLoader().load('./ui/lobby-bg.webp', (t) => {
      if (this.disposed) { t.dispose(); return; }
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.place = pmrem.fromEquirectangular(t);
      this.scene.environment = this.place.texture;
      this.scene.environmentIntensity = 0.85;
      sky.intensity = 0.4;
      pmrem.dispose();
      t.dispose();
    });
  }

  /** Loads a GLB, replacing the current model. Resolves with the clip names; rejects on a load error. */
  async load(id: string, url: string, accent: string): Promise<string[]> {
    const token = ++this.loadToken;
    const gltf = await this.loader.loadAsync(url);
    if (token !== this.loadToken || this.disposed) { disposeObject(gltf.scene); throw new DOMException('superseded', 'AbortError'); }
    this.clearModel();
    const root = gltf.scene;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; characterDepth(m.material as THREE.Material, true); }
    });
    this.pivot.add(root);
    this.model = root;
    this.fx.bind(id, accent, root);
    this.yaw = 0; this.yawVel = 0;
    const accentColor = new THREE.Color(accent);
    this.rim.color.copy(accentColor);

    this.mixer = new THREE.AnimationMixer(root);
    const clip = (n: string) => gltf.animations.find((a) => a.name.toLowerCase() === n);
    const idle = clip('idle') ?? gltf.animations[0];
    const talk = clip('talk');
    this.idle = idle ? this.mixer.clipAction(idle) : null;
    this.talkAction = talk ? this.mixer.clipAction(talk) : null;
    const power = clip('power');
    this.powerAction = power ? this.mixer.clipAction(power) : null;
    this.mixer.addEventListener('finished', () => this.fadeTo(this.idle));
    this.idle?.play();
    this.current = this.idle;
    return gltf.animations.map((a) => a.name);
  }

  /** What the hero does while saying a line: their signature move with its effects, or a talking gesture. */
  perform(move: 'power' | 'talk'): void {
    const to = move === 'power' ? this.powerAction : this.talkAction;
    if (!to) return;
    to.reset();
    to.setLoop(move === 'power' ? THREE.LoopOnce : THREE.LoopRepeat, move === 'power' ? 1 : Infinity);
    to.clampWhenFinished = true;
    this.fadeTo(to);
    this.fx.stop();
    if (move === 'power' && !this.reducedMotion) this.fx.play();
  }

  /** The line is over: a gesture stops, a signature move is allowed to finish. */
  rest(): void { if (this.current === this.talkAction) this.fadeTo(this.idle); }

  private fadeTo(to: THREE.AnimationAction | null): void {
    const from = this.current;
    if (!to || from === to) return;
    to.enabled = true;
    to.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    from?.crossFadeTo(to, 0.3, false);
    this.current = to;
  }

  setMode(mode: ViewMode): void {
    this.mode = mode;
    if (this.reducedMotion) this.snapCamera();
  }

  dispose(): void {
    this.disposed = true;
    this.fx.dispose();
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.clearModel();
    disposeObject(this.scene);
    this.place?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private clearModel(): void {
    this.mixer?.stopAllAction();
    if (this.model) { this.mixer?.uncacheRoot(this.model); this.pivot.remove(this.model); disposeObject(this.model); }
    this.model = null; this.mixer = null; this.idle = null; this.talkAction = null; this.powerAction = null; this.current = null;
    this.fx.stop();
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
    this.camera.fov = w / h < 0.7 ? 38 : 30;
    this.camera.updateProjectionMatrix();
  }

  private onDown = (e: PointerEvent) => { this.dragX = e.clientX; this.yawVel = 0; this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  private onMove = (e: PointerEvent) => {
    if (this.dragX === null) return;
    const dx = e.clientX - this.dragX;
    this.dragX = e.clientX;
    this.yaw += dx * 0.012;
    this.yawVel = dx * 0.012;
  };
  private onUp = (e: PointerEvent) => {
    const d = this.downAt;
    this.dragX = null;
    this.downAt = null;
    // a tap anywhere on the hero's stage; a longer or moving press only turns them
    if (d && e.type === 'pointerup' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10 && performance.now() - d.t < 500) this.onTap();
  };

  private tick = () => {
    if (document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.mixer?.update(dt);
    this.fx.update(dt);
    if (this.dragX === null) {
      this.yaw += this.yawVel; this.yawVel *= 0.9;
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
