/**
 * The lobby's real-time 3D characters (three.js), loaded lazily by LobbyPage.
 *
 * Only the selected character is shown, large in the middle. Another party member's model is
 * downloaded when they are chosen, then kept.
 * The place around them is a picture (public/ui/lobby-bg.webp) behind this transparent canvas, so a
 * phone only draws the characters, their shadow, their light and some drifting motes.
 *
 * Quality levels: low = no shadows, pixel ratio 1; medium = shadows, ratio 1.5; high = ratio 2.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { additive, PowerFx } from '../characters/PowerFx';
import { characterDepth } from '../characters/characterDepth';

export type Quality = 'low' | 'medium' | 'high';

export interface LobbyCharacter {
  id: string;
  name: string;
  accent: string;
  url: string;
}

export interface LobbyEvents {
  /** The hero was tapped (not dragged). */
  onPick(id: string): void;
  /** A model finished loading (ok=false: failed; a pillar of light stays in its place). */
  onModel(id: string, ok: boolean, clips: string[]): void;
  /** Share of the first character's model downloaded so far, 0..1. */
  onProgress(share: number): void;
}

interface Actor {
  c: LobbyCharacter;
  group: THREE.Group;
  pivot: THREE.Group;
  hit: THREE.Mesh;
  aura: THREE.Mesh;
  sparks: THREE.Points;
  pillar: THREE.Mesh;
  model: THREE.Object3D | null;
  fx: PowerFx;
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  idle: THREE.AnimationAction | null;
  /** Per clip: the turn that makes it face the player on average. */
  current: THREE.AnimationAction | null;
  yaw: number;
  loading: boolean;
}

const TAU = Math.PI * 2;
/** Characters are shown larger than life so they read clearly on a phone. */
const HERO_SCALE = 1.5;
const HERO_Z = 0.9;
/** Left alone, the hero shows their power now and then: seconds until the first time, and between. */
const SHOW_FIRST = 7, SHOW_EVERY = 16;

export class LobbyStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  private clock = new THREE.Clock();
  private loader = new GLTFLoader();
  private actors = new Map<string, Actor>();
  private heroId = '';
  private heroLight: THREE.PointLight;
  private keyLight: THREE.DirectionalLight;
  private particles: THREE.Points | null = null;
  private particleSpeed: Float32Array = new Float32Array(0);
  private mirror: THREE.WebGLRenderTarget | null = null;
  private mirrorQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  private place: THREE.WebGLRenderTarget | null = null;
  private zoom = 0;
  private zoomTarget = 0;
  private aspect = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private downAt: { x: number; y: number; t: number } | null = null;
  private dragging = false;
  private pinchDist = 0;
  private yawVel = 0;
  private untilShow = SHOW_FIRST;
  private raycaster = new THREE.Raycaster();
  private resizeObs: ResizeObserver;
  private disposed = false;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();

  constructor(
    private host: HTMLElement,
    private quality: Quality,
    private reducedMotion: boolean,
    private events: LobbyEvents,
  ) {
    // Throws when WebGL is unavailable; LobbyPage shows a message and keeps every button working.
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: quality !== 'low', powerPreference: quality === 'low' ? 'low-power' : 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const cv = this.renderer.domElement;
    cv.className = 'lobby-canvas';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.touchAction = 'none';
    host.appendChild(cv);

    // ---- lights
    const fill = new THREE.HemisphereLight(0xdfe9ec, 0x6a6058, 1.5);
    this.scene.add(fill);
    if (quality !== 'low') this.lightFromPlace(fill);
    this.keyLight = new THREE.DirectionalLight(0xffe7c2, 2.3);
    this.keyLight.position.set(4.5, 6.5, 5);
    this.keyLight.castShadow = quality !== 'low';
    this.keyLight.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
    // only the character casts a shadow: a tight frame around them shows folds, straps and hair on the body too
    Object.assign(this.keyLight.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 });
    this.keyLight.target.position.set(0, 1.2, HERO_Z);
    this.scene.add(this.keyLight.target);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.012;
    this.keyLight.shadow.radius = 2.5;
    this.scene.add(this.keyLight);
    // the picture's warm Past (right) and misty Present (left) edge the characters
    const back = new THREE.DirectionalLight(0xffc27a, 2.2);
    back.position.set(5, 5, -9);
    const dusk = new THREE.DirectionalLight(0x8fe0e0, 1.7);
    dusk.position.set(-5, 5, -9); // well behind: nothing stops this light, and it must not reach the face
    this.scene.add(dusk);
    this.scene.add(back);
    this.heroLight = new THREE.PointLight(0xffe2c4, 2.6, 9, 1.4); // soft warm light on the face
    this.heroLight.position.set(0.8, 2.6, HERO_Z + 2.5);
    this.scene.add(this.heroLight);
    this.buildGround();
    this.buildParticles();

    cv.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    cv.addEventListener('wheel', this.onWheel, { passive: false });
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(this.tick);
  }

  // ================================================================== public API

  /** Everyone who can be chosen. Only the selected character is loaded and shown. */
  setRoster(chars: LobbyCharacter[], heroId: string): void {
    for (const c of chars) this.actors.set(c.id, this.makeActor(c));
    this.show(heroId);
  }

  /** Swap the selected character: the one before leaves, the new one steps out of the light. */
  setHero(id: string): void {
    if (id !== this.heroId && this.actors.has(id)) this.show(id);
  }

  private show(id: string): void {
    this.heroId = id;
    this.untilShow = SHOW_FIRST;
    for (const a of this.actors.values()) a.fx.stop();
    for (const a of this.actors.values()) a.group.visible = a.c.id === id;
    this.host.dataset.shown = [...this.actors.values()].filter((a) => a.group.visible).map((a) => a.c.id).join(' ');
    const a = this.actors.get(id);
    if (!a) return;
    a.yaw = this.yawVel = 0;
    if (!this.reducedMotion) a.group.scale.setScalar(HERO_SCALE * 0.9);
    this.heroLight.color.set(0xffe2c4).lerp(new THREE.Color(a.c.accent), 0.12);
    void this.loadModel(id);
  }

  clipsOf(id: string): string[] { return [...(this.actors.get(id)?.actions.keys() ?? [])]; }

  /** Plays one of a character's animation clips once (twice for loops), then returns to idle. */
  playClip(id: string, name: string): void {
    const a = this.actors.get(id);
    const to = a?.actions.get(name);
    if (!a || !to || !a.mixer) return;
    if (to === a.idle) { this.fadeTo(a, a.idle); return; }
    to.reset();
    const once = name === 'jump' || name === 'power';
    to.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : 2);
    to.clampWhenFinished = true;
    this.fadeTo(a, to);
    a.fx.stop();
    if (name === 'power' && !this.reducedMotion) a.fx.play();
    this.untilShow = SHOW_EVERY;
  }

  /** What the hero does while saying a line: their signature move, or a talking gesture. */
  perform(move: 'power' | 'talk'): void { this.playClip(this.heroId, move); }

  /** The line is over: a gesture stops, a signature move is allowed to finish. */
  rest(): void {
    const a = this.actors.get(this.heroId);
    if (a?.idle && a.current === a.actions.get('talk')) this.fadeTo(a, a.idle);
  }

  zoomBy(step: number): void { this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget + step, 0, 1); }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    for (const a of this.actors.values()) { a.fx.dispose(); a.mixer?.stopAllAction(); if (a.model) a.mixer?.uncacheRoot(a.model); }
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.mirror?.dispose();
    this.place?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ================================================================== scene

  /** Light and reflections taken from the picture of the place, so the character stands in it and not in front of it. */
  private lightFromPlace(fill: THREE.HemisphereLight): void {
    new THREE.TextureLoader().load('./ui/lobby-bg.webp', (t) => {
      if (this.disposed) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace;
      t.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.place = pmrem.fromEquirectangular(t);
      pmrem.dispose();
      t.dispose();
      this.scene.environment = this.place.texture;
      this.scene.environmentIntensity = 0.9;
      fill.intensity = 0.55;
    });
  }

  /** The floor is in the picture; this only catches the characters' shadows and, on wet stone, their reflection. */
  private buildGround(): void {
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), new THREE.MeshBasicMaterial({ map: dotTexture(), color: 0x05080c, transparent: true, opacity: 0.75, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0, 0.008, HERO_Z);
    this.scene.add(contact);
    if (this.quality !== 'low') {
      this.mirror = new THREE.WebGLRenderTarget(2, 2, { samples: 0 });
      this.mirrorQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { tex: { value: this.mirror.texture }, feet: { value: 0.2 } }, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        // stretched a little by the ripples of the wet stone, gone within a short way from the feet
        fragmentShader: `uniform sampler2D tex; uniform float feet; varying vec2 vUv;
          void main(){
            float d = max(0.0, feet - vUv.y);
            vec2 uv = vUv + vec2(sin(vUv.y * 260.0) * 0.0016 * (1.0 + d * 12.0), 0.0);
            vec4 c = (texture2D(tex, uv) * 2.0 + texture2D(tex, uv + vec2(0.0, 0.006)) + texture2D(tex, uv - vec2(0.0, 0.006))) * 0.25;
            gl_FragColor = vec4(c.rgb / max(c.a, 0.001), c.a * 0.5 * (1.0 - smoothstep(0.0, 0.17, d)) * step(vUv.y, feet + 0.05));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }));
      this.mirrorQuad.frustumCulled = false;
      this.mirrorQuad.renderOrder = -5;
      this.scene.add(this.mirrorQuad);
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.ShadowMaterial({ color: 0x0a0a1e, opacity: 0.5 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  private makeActor(c: LobbyCharacter): Actor {
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    group.add(pivot);
    group.position.z = HERO_Z;
    group.scale.setScalar(HERO_SCALE);
    group.visible = false;
    const accent = new THREE.Color(c.accent);

    // invisible hit volume for taps
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.9, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.95;
    group.add(hit);

    // floor aura in the character's colour
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({
      map: ringTexture(), color: accent, ...additive, opacity: 0.16,
    }));
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.012;
    group.add(aura);

    // orbiting sparks
    const n = 18;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, r = 0.55 + Math.random() * 0.25;
      pos.set([Math.cos(a) * r, 0.2 + Math.random() * 1.6, Math.sin(a) * r], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({
      size: 0.05, map: dotTexture(), color: accent, ...additive, opacity: 0.55,
    }));
    group.add(sparks);

    // light pillar: shown until the model arrives, and kept for characters not loaded on low quality
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 24, 1, true), new THREE.MeshBasicMaterial({
      map: pillarTexture(), color: accent, ...additive, side: THREE.DoubleSide,
    }));
    pillar.position.y = 0.9;
    group.add(pillar);

    this.scene.add(group);
    return {
      c, group, pivot, hit, aura, sparks, pillar, model: null, fx: new PowerFx(pivot, this.quality === 'low' ? 0.5 : 1), mixer: null, actions: new Map(), idle: null, current: null,
      yaw: 0, loading: false,
    };
  }

  private async loadModel(id: string): Promise<void> {
    const a = this.actors.get(id);
    if (!a || a.model || a.loading || this.disposed) return;
    a.loading = true;
    try {
      const gltf = await this.loader.loadAsync(a.c.url, (e) => {
        if (e.total > 0) this.events.onProgress(Math.min(1, e.loaded / e.total));
      });
      if (this.disposed) { disposeTree(gltf.scene); return; }
      const root = gltf.scene;
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = this.quality !== 'low';
        if (this.quality !== 'low') for (const mat of Array.isArray(m.material) ? m.material : [m.material]) characterDepth(mat, true);
      });
      a.pivot.add(root);
      a.model = root;
      a.fx.bind(id, a.c.accent, root);
      a.pillar.visible = false;
      a.mixer = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) {
        a.actions.set(clip.name.toLowerCase(), a.mixer.clipAction(clip));
      }
      a.idle = a.actions.get('idle') ?? a.mixer.clipAction(gltf.animations[0]) ?? null;
      if (a.idle) {
        a.idle.play();
        a.current = a.idle;
      }
      a.mixer.addEventListener('finished', () => { if (a.idle) this.fadeTo(a, a.idle); });
      this.events.onModel(id, true, [...a.actions.keys()]);
    } catch (e) {
      if (!this.disposed) { console.warn(`[lobby] ${id} model failed to load`, e); this.events.onModel(id, false, []); }
    } finally { a.loading = false; }
  }

  private fadeTo(a: Actor, to: THREE.AnimationAction): void {
    const from = a.current;
    if (from === to) return;
    to.enabled = true;
    to.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (from) from.crossFadeTo(to, 0.3, false);
    a.current = to;
  }

  private buildParticles(): void {
    const n = this.quality === 'low' ? 50 : 110;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    this.particleSpeed = new Float32Array(n);
    const palette = [new THREE.Color(0x7ff0ff), new THREE.Color(0xffd98a), new THREE.Color(0xc59bff)];
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 14, Math.random() * 6, -6 + Math.random() * 9], i * 3);
      const c = palette[i % 3];
      col.set([c.r, c.g, c.b], i * 3);
      this.particleSpeed[i] = 0.15 + Math.random() * 0.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.045, map: dotTexture(), vertexColors: true, ...additive, opacity: 0.5,
    }));
    this.scene.add(this.particles);
  }

  // ================================================================== frame

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    const pr = this.renderer.getPixelRatio() / 2;
    this.mirror?.setSize(Math.max(2, Math.round(w * pr)), Math.max(2, Math.round(h * pr)));
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Camera framing for the current aspect, blended toward a close-up of the hero by `zoom`. */
  private frame(dt: number): void {
    const portrait = this.aspect < 1.05;
    // The whole character, head just under the top bar and feet on the floor of the picture. The camera is level, as in the painting.
    const seen = portrait ? 5.5 : 3.75; // metres of height at the character
    const dist = 8;
    const top = 2.72 + seen * (portrait ? 0.19 : 0.12);
    const mid = top - seen / 2;
    const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(seen / 2 / dist));
    const farPos = new THREE.Vector3(0, mid + 0.15, 0.9 + dist);
    const farLook = new THREE.Vector3(0, mid, 0.9);
    const nearPos = new THREE.Vector3(0, 2.35, 5.4);
    const nearLook = new THREE.Vector3(0, 2.05, 0.9);
    const k = this.reducedMotion ? 1 : 1 - Math.pow(0.004, dt);
    this.zoom += (this.zoomTarget - this.zoom) * k;
    const z = this.zoom;
    this.camPos.lerpVectors(farPos, nearPos, z);
    this.camLook.lerpVectors(farLook, nearLook, z);
    if (!this.reducedMotion) {
      const t = this.clock.elapsedTime;
      this.camPos.x += Math.sin(t * 0.13) * 0.12 * (1 - z);
      this.camPos.y += Math.sin(t * 0.21) * 0.03;
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    const fov = THREE.MathUtils.lerp(vfov, portrait ? 34 : 24, z);
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  private tick = () => {
    if (document.hidden || this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const motion = this.reducedMotion ? 0.15 : 1;

    if (this.particles) {
      const p = this.particles.geometry.attributes.position as THREE.BufferAttribute;
      const arr = p.array as Float32Array;
      for (let i = 0; i < this.particleSpeed.length; i++) {
        arr[i * 3 + 1] += this.particleSpeed[i] * dt * motion;
        arr[i * 3] += Math.sin(t + i) * 0.002 * motion;
        if (arr[i * 3 + 1] > 6) arr[i * 3 + 1] = 0;
      }
      p.needsUpdate = true;
    }

    const a = this.actors.get(this.heroId);
    if (a) {
      const lerpK = this.reducedMotion ? 1 : 1 - Math.pow(0.02, dt);
      a.mixer?.update(dt);
      a.fx.update(dt);
      this.untilShow -= dt;
      if (this.untilShow <= 0 && !this.dragging && !this.reducedMotion && a.model && a.current === a.idle) this.playClip(a.c.id, 'power');
      if (!this.dragging) { a.yaw += this.yawVel; this.yawVel *= 0.92; }
      a.pivot.rotation.y = a.yaw;
      a.group.scale.setScalar(THREE.MathUtils.lerp(a.group.scale.x, HERO_SCALE, lerpK));
      a.sparks.rotation.y += dt * 0.9 * motion;
      (a.aura.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(t * 2) * 0.03 * motion;
      a.aura.rotation.z += dt * 0.3 * motion;
      if (a.pillar.visible) (a.pillar.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3) * 0.2;
    }

    this.frame(dt);
    this.reflect(a);
    this.renderer.render(this.scene, this.camera);
  };

  /** Draws the hero upside down into a half-size picture that the floor shows faintly. */
  private reflect(a: Actor | undefined): void {
    const { mirror, mirrorQuad } = this;
    if (!mirror || !mirrorQuad) return;
    mirrorQuad.visible = !!a?.model;
    if (!a?.model) return;
    const hidden = this.scene.children.filter((o) => o.visible && o !== a.group && !(o as THREE.Light).isLight);
    const extras = a.group.children.filter((o) => o.visible && o !== a.pivot);
    for (const o of [...hidden, ...extras]) o.visible = false;
    a.group.scale.y *= -1;
    const auto = this.renderer.shadowMap.autoUpdate;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(mirror);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.shadowMap.autoUpdate = auto;
    a.group.scale.y *= -1;
    for (const o of [...hidden, ...extras]) o.visible = true;
    const feet = new THREE.Vector3(0, 0, HERO_Z).project(this.camera);
    mirrorQuad.material.uniforms.feet.value = feet.y * 0.5 + 0.5;
  }

  // ================================================================== input

  private onDown = (e: PointerEvent) => {
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) { this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; this.dragging = false; this.yawVel = 0; }
    if (this.pointers.size === 2) { this.pinchDist = this.pointerSpread(); this.downAt = null; }
  };

  private onMove = (e: PointerEvent) => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) {
      // hover cursor
      if (e.target === this.renderer.domElement) this.renderer.domElement.style.cursor = this.pick(e.clientX, e.clientY) ? 'pointer' : 'grab';
      return;
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const d = this.pointerSpread();
      if (this.pinchDist > 0) this.zoomBy((d - this.pinchDist) / 300);
      this.pinchDist = d;
      return;
    }
    if (this.downAt && !this.dragging && Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) > 6) this.dragging = true;
    if (this.dragging) {
      const hero = this.actors.get(this.heroId);
      const dx = (e.clientX - prev.x) * 0.012;
      if (hero) hero.yaw += dx;
      this.yawVel = dx;
    }
  };

  private onUp = (e: PointerEvent) => {
    const had = this.pointers.delete(e.pointerId);
    if (!had) return;
    if (this.downAt && !this.dragging && e.type === 'pointerup') {
      const id = this.pick(e.clientX, e.clientY);
      if (id) this.events.onPick(id);
    }
    if (this.pointers.size === 0) { this.dragging = false; this.downAt = null; this.pinchDist = 0; }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(-e.deltaY / 900);
  };

  private pointerSpread(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  private pick(cx: number, cy: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hero = this.actors.get(this.heroId);
    return hero && this.raycaster.intersectObject(hero.hit, false).length > 0 ? this.heroId : null;
  }
}

// ================================================================== materials & canvas textures

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ringTexture() {
  return canvasTex(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 40, 128, 128, 126);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.55, 'rgba(255,255,255,0.15)');
    grd.addColorStop(0.8, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.86, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); g.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106); g.stroke(); }
  });
}

function dotTexture() {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}

function pillarTexture() {
  return canvasTex(64, 256, (g) => {
    const grd = g.createLinearGradient(0, 256, 0, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  });
}

function disposeTree(root: THREE.Object3D): void {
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
