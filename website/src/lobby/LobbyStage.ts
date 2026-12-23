/**
 * The Chrono Sanctum: the lobby's real-time 3D scene (three.js), loaded lazily by LobbyPage.
 *
 * A circular central platform holds the selected character; the rest of the roster stands on
 * surrounding pedestals. Behind them the Chrono Engine turns, framed by ruined columns, arches,
 * banners, floating islands and waterfalls under a night sky. Everything except the character
 * models (Meshy GLBs) is built here from geometry and canvas textures, so there are no image backdrops.
 *
 * Quality levels: low (phones that struggle) = no shadows, pixel ratio 1, locked characters shown as
 * light pillars only; medium = hero shadow, no post-processing; high = shadows, mirror floor and bloom.
 */
import { currentScale } from '../services/display/scale';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type Quality = 'low' | 'medium' | 'high';

export interface LobbyCharacter {
  id: string;
  name: string;
  accent: string;
  url: string;
  owned: boolean;
}

export interface LobbyEvents {
  /** A character was tapped in the scene. */
  onPick(id: string): void;
  /** A model finished loading (ok=false: failed; its pedestal keeps a light pillar). */
  onModel(id: string, ok: boolean, clips: string[]): void;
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
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  idle: THREE.AnimationAction | null;
  current: THREE.AnimationAction | null;
  slot: number;
  label: HTMLElement | null;
  yaw: number;
}

interface Slot { pos: THREE.Vector3; face: number }

const TAU = Math.PI * 2;
/** Characters are shown larger than life so they read clearly on a phone. */
const HERO_SCALE = 1.5;
const SIDE_SCALE = 1.3;

export class LobbyStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
  private clock = new THREE.Clock();
  private loader = new GLTFLoader();
  private composer: EffectComposer | null = null;
  private actors = new Map<string, Actor>();
  private slots: Slot[] = [];
  private heroId = '';
  private heroLight: THREE.PointLight;
  private keyLight: THREE.DirectionalLight;
  private spinners: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = [];
  private bobbers: { obj: THREE.Object3D; base: number; amp: number; speed: number; phase: number }[] = [];
  private scrollTex: THREE.Texture[] = [];
  private particles: THREE.Points | null = null;
  private particleSpeed: Float32Array = new Float32Array(0);
  private zoom = 0;
  private zoomTarget = 0;
  private aspect = 1;
  private pointers = new Map<number, { x: number; y: number }>();
  private downAt: { x: number; y: number; t: number } | null = null;
  private dragging = false;
  private pinchDist = 0;
  private yawVel = 0;
  private raycaster = new THREE.Raycaster();
  private resizeObs: ResizeObserver;
  private disposed = false;
  private heroPlate: HTMLElement | null = null;
  private tmp = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();

  constructor(
    private host: HTMLElement,
    private quality: Quality,
    private reducedMotion: boolean,
    private events: LobbyEvents,
  ) {
    // Throws when WebGL is unavailable; LobbyPage shows a message and keeps every button working.
    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: quality === 'low' ? 'low-power' : 'high-performance' });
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

    this.scene.fog = new THREE.FogExp2(0x0b1a48, 0.011);
    this.scene.background = new THREE.Color(0x050b22);

    // ---- lights
    this.scene.add(new THREE.HemisphereLight(0x9fc0ff, 0x1a1030, 1.0));
    this.keyLight = new THREE.DirectionalLight(0xffe7c2, 2.3);
    this.keyLight.position.set(3, 7, 7);
    this.keyLight.castShadow = quality !== 'low';
    this.keyLight.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
    Object.assign(this.keyLight.shadow.camera, { left: -8, right: 8, top: 6, bottom: -4, near: 1, far: 25 });
    this.keyLight.shadow.bias = -0.0006;
    this.scene.add(this.keyLight);
    const back = new THREE.DirectionalLight(0x6aa8ff, 1.3);
    back.position.set(-4, 5, -8);
    this.scene.add(back);
    this.heroLight = new THREE.PointLight(0x46e3ff, 9, 7, 1.7);
    this.heroLight.position.set(0, 2.4, 1.8);
    this.scene.add(this.heroLight);
    const engineLight = new THREE.PointLight(0x58d8ff, 30, 26, 1.5);
    engineLight.position.set(0, 6, -9);
    this.scene.add(engineLight);

    this.buildSky();
    this.buildFloor();
    this.buildCentralPlatform();
    this.buildChronoEngine();
    this.buildArchitecture();
    this.buildIslands();
    this.buildFoliage();
    this.buildParticles();

    if (quality === 'high') {
      try {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.75, 0.55, 0.78));
        this.composer.addPass(new OutputPass());
      } catch {
        this.composer = null;
      }
    }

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

  /** Places the roster (first call) and loads every model in turn, the selected character first. */
  setRoster(chars: LobbyCharacter[], heroId: string): void {
    this.heroId = heroId;
    const others = chars.filter((c) => c.id !== heroId);
    this.layoutSlots(others.length);
    const order = [chars.find((c) => c.id === heroId)!, ...others].filter(Boolean);
    order.forEach((c, i) => {
      const a = this.makeActor(c, i);
      this.actors.set(c.id, a);
      a.group.position.copy(this.slots[i].pos);
    });
    // Hero first, then the rest two at a time. Low quality: locked characters stay light pillars,
    // so weak phones download only the party.
    const rest = order.slice(1).filter((c) => this.quality !== 'low' || c.owned);
    for (const c of order.slice(1)) if (!rest.includes(c)) this.events.onModel(c.id, false, []);
    void this.loadModel(order[0].id).then(async () => {
      const lanes = [0, 1].map(async (lane) => { for (let i = lane; i < rest.length; i += 2) await this.loadModel(rest[i].id); });
      await Promise.all(lanes);
    });
    this.applyHeroLook();
  }

  /** Swap the selected character onto the central platform (the previous one takes their pedestal). */
  setHero(id: string): void {
    if (id === this.heroId) return;
    const next = this.actors.get(id), prev = this.actors.get(this.heroId);
    if (!next || !prev) return;
    prev.slot = next.slot;
    next.slot = 0;
    this.heroId = id;
    next.yaw = 0;
    this.applyHeroLook();
    if (this.reducedMotion) for (const a of this.actors.values()) a.group.position.copy(this.slots[a.slot].pos);
  }

  /** HTML name chips follow their character on screen. */
  setLabel(id: string, el: HTMLElement | null): void {
    const a = this.actors.get(id);
    if (a) a.label = el;
  }

  setHeroPlate(el: HTMLElement | null): void { this.heroPlate = el; }

  clipsOf(id: string): string[] { return [...(this.actors.get(id)?.actions.keys() ?? [])]; }

  /** Plays one of a character's animation clips once (twice for loops), then returns to idle. */
  playClip(id: string, name: string): void {
    const a = this.actors.get(id);
    const to = a?.actions.get(name);
    if (!a || !to || !a.mixer) return;
    if (to === a.idle) { this.fadeTo(a, a.idle); return; }
    to.reset();
    to.setLoop(name === 'jump' ? THREE.LoopOnce : THREE.LoopRepeat, name === 'jump' ? 1 : 2);
    to.clampWhenFinished = true;
    this.fadeTo(a, to);
  }

  zoomBy(step: number): void { this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget + step, 0, 1); }

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.resizeObs.disconnect();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    for (const a of this.actors.values()) { a.mixer?.stopAllAction(); if (a.model) a.mixer?.uncacheRoot(a.model); }
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
      if (o instanceof Reflector) o.getRenderTarget().dispose();
    });
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ================================================================== layout

  /** Pedestal positions: one arc on wide screens, two staggered rows on tall (portrait) screens. */
  private layoutSlots(n: number): void {
    this.slots = [{ pos: new THREE.Vector3(0, 0.36, 0.9), face: 0 }];
    const portrait = this.aspect < 1.05;
    const half = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      // fill from the centre outwards: left, right, left, right…
      const side = i % 2 === 0 ? -1 : 1;
      const rank = Math.floor(i / 2); // 0 = nearest the centre
      let x: number, z: number;
      if (portrait) {
        x = side * (1.4 + rank * 0.7);
        z = -2.0 - (rank % 2) * 1.1 - rank * 0.15;
      } else {
        const t = (rank + 1) / Math.max(1, half);
        x = side * (2.0 + rank * 1.55);
        z = -2.1 + t * t * 1.7 - (rank === 0 ? 0.3 : 0);
      }
      this.slots.push({ pos: new THREE.Vector3(x, 0, z), face: -x * 0.09 });
    }
    this.buildPedestals();
  }

  private pedestals: THREE.Object3D[] = [];
  private buildPedestals(): void {
    for (const p of this.pedestals) { this.scene.remove(p); disposeTree(p); }
    this.pedestals = [];
    const stone = this.stoneMaterial(0x232b45);
    for (let i = 1; i < this.slots.length; i++) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.22, 40), stone);
      base.position.y = 0.11;
      base.receiveShadow = true;
      g.add(base);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 6, 60), new THREE.MeshBasicMaterial({ color: 0xe2bd62 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.221;
      g.add(rim);
      g.position.copy(this.slots[i].pos);
      this.slots[i].pos.y = 0.22;
      this.scene.add(g);
      this.pedestals.push(g);
    }
  }

  private makeActor(c: LobbyCharacter, slot: number): Actor {
    const group = new THREE.Group();
    const pivot = new THREE.Group();
    group.add(pivot);
    const accent = new THREE.Color(c.accent);

    // invisible hit volume for taps
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.9, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.95;
    hit.userData.actor = c.id;
    group.add(hit);

    // floor aura in the character's colour
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({
      map: ringTexture(), color: accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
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
      size: 0.07, map: dotTexture(), color: accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    group.add(sparks);

    // light pillar: shown until the model arrives, and kept for characters not loaded on low quality
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 24, 1, true), new THREE.MeshBasicMaterial({
      map: pillarTexture(), color: accent, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    pillar.position.y = 0.9;
    group.add(pillar);

    this.scene.add(group);
    return {
      c, group, pivot, hit, aura, sparks, pillar, model: null, mixer: null, actions: new Map(), idle: null, current: null,
      slot, label: null, yaw: 0,
    };
  }

  private async loadModel(id: string): Promise<void> {
    const a = this.actors.get(id);
    if (!a || this.disposed) return;
    try {
      const gltf = await this.loader.loadAsync(a.c.url);
      if (this.disposed) { disposeTree(gltf.scene); return; }
      const root = gltf.scene;
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        m.castShadow = this.quality !== 'low';
        if (!a.c.owned) m.material = echoMaterial(m.material as THREE.Material, new THREE.Color(a.c.accent));
      });
      a.pivot.add(root);
      a.model = root;
      a.pillar.visible = false;
      a.mixer = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) a.actions.set(clip.name.toLowerCase(), a.mixer.clipAction(clip));
      a.idle = a.actions.get('idle') ?? a.mixer.clipAction(gltf.animations[0]) ?? null;
      if (a.idle) {
        a.idle.play();
        a.idle.time = Math.random() * a.idle.getClip().duration;
        a.current = a.idle;
      }
      a.mixer.addEventListener('finished', () => { if (a.idle) this.fadeTo(a, a.idle); });
      this.events.onModel(id, true, [...a.actions.keys()]);
    } catch (e) {
      if (!this.disposed) { console.warn(`[lobby] ${id} model failed to load`, e); this.events.onModel(id, false, []); }
    }
  }

  private fadeTo(a: Actor, to: THREE.AnimationAction): void {
    const from = a.current;
    if (from === to) return;
    to.enabled = true;
    to.setEffectiveTimeScale(1).setEffectiveWeight(1).play();
    if (from) from.crossFadeTo(to, 0.3, false);
    a.current = to;
  }

  private applyHeroLook(): void {
    const hero = this.actors.get(this.heroId);
    if (!hero) return;
    this.heroLight.color.set(hero.c.accent);
    this.centerGlow?.color.set(hero.c.accent).lerp(new THREE.Color(0x46e3ff), 0.45);
  }

  // ================================================================== environment

  private stoneMaterial(tint: number): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({ color: tint, map: stoneTexture(), roughness: 0.82, metalness: 0.08 });
  }

  private buildSky(): void {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x030716) }, mid: { value: new THREE.Color(0x0d2466) }, low: { value: new THREE.Color(0x3d55c8) }, glow: { value: new THREE.Color(0x8a5cff) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 glow; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = mix(mid, top, smoothstep(0.08, 0.75, h)); c = mix(low, c, smoothstep(-0.05, 0.22, h));
        c += glow * 0.35 * exp(-pow((h - 0.06) * 7.0, 2.0)) * (0.6 + 0.4 * sin(vP.x * 3.0));
        gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.scene.add(sky);
    // stars
    const n = this.quality === 'low' ? 500 : 1400;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * TAU, v = 0.08 + Math.random() * 0.9;
      const r = 160;
      p.set([Math.cos(u) * Math.cos(v * 1.4) * r, Math.sin(v * 1.4) * r, Math.sin(u) * Math.cos(v * 1.4) * r], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.9, map: dotTexture(), color: 0xdfe9ff, transparent: true, depthWrite: false, fog: false, sizeAttenuation: true })));
    // nebula glows
    for (const [x, y, z, s, col] of [[-50, 40, -120, 120, 0x7a4cff], [60, 55, -130, 140, 0x2bb7ff], [0, 18, -150, 160, 0x3a6bff]] as const) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.position.set(x, y, z);
      m.scale.set(s, s * 0.6, 1);
      this.scene.add(m);
    }
  }

  private buildFloor(): void {
    const tiles = floorTexture();
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
    tiles.repeat.set(14, 14);
    if (this.quality === 'high') {
      const mirror = new Reflector(new THREE.CircleGeometry(40, 64), {
        clipBias: 0.003, textureWidth: Math.round(window.innerWidth * 0.5), textureHeight: Math.round(window.innerHeight * 0.5), color: 0x8090b8,
      });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.y = -0.002;
      this.scene.add(mirror);
      const overlay = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({
        map: tiles, color: 0x1c2646, roughness: 0.35, metalness: 0.3, transparent: true, opacity: 0.72, depthWrite: false,
      }));
      overlay.rotation.x = -Math.PI / 2;
      overlay.receiveShadow = true;
      this.scene.add(overlay);
    } else {
      const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({
        map: tiles, color: 0x26305a, roughness: 0.3, metalness: 0.55,
      }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);
    }
    // gold inlay circles and a slow rune ring
    for (const [r, w] of [[2.6, 0.03], [3.9, 0.02], [5.6, 0.025]] as const) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, 128), new THREE.MeshBasicMaterial({ color: 0xd9b45a, transparent: true, opacity: 0.85 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.004, 0.4);
      this.scene.add(ring);
    }
    const runes = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.65, 128, 1), new THREE.MeshBasicMaterial({
      map: runeRingTexture(), color: 0x7fe8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    runes.rotation.x = -Math.PI / 2;
    runes.position.set(0, 0.006, 0.4);
    this.scene.add(runes);
    this.spinners.push({ obj: runes, axis: 'z', speed: 0.05 });
  }

  private centerGlow: THREE.MeshBasicMaterial | null = null;
  private buildCentralPlatform(): void {
    const g = new THREE.Group();
    g.position.set(0, 0, 0.9);
    const stone = this.stoneMaterial(0x2a3354);
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.18, 72), stone);
    tier1.position.y = 0.09;
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.18, 72), stone);
    tier2.position.y = 0.27;
    for (const t of [tier1, tier2]) { t.receiveShadow = true; g.add(t); }
    // glowing top disc
    this.centerGlow = new THREE.MeshBasicMaterial({ map: platformTexture(), color: 0x6fe6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 72), this.centerGlow);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.362;
    g.add(disc);
    this.spinners.push({ obj: disc, axis: 'z', speed: -0.12 });
    for (const [r, y] of [[1.58, 0.36], [2.18, 0.18], [2.32, 0.01]] as const) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 120), new THREE.MeshStandardMaterial({ color: 0xe2bd62, metalness: 0.9, roughness: 0.3, emissive: 0x6b4b10, emissiveIntensity: 0.6 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = y;
      g.add(rim);
    }
    // cyan light strips on the step faces
    const strip = new THREE.Mesh(new THREE.CylinderGeometry(1.71, 1.71, 0.04, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0x46e3ff, transparent: true, opacity: 0.9 }));
    strip.position.y = 0.24;
    g.add(strip);
    this.scene.add(g);
  }

  private buildChronoEngine(): void {
    const g = new THREE.Group();
    g.position.set(0, 6.2, -12);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25c, metalness: 0.95, roughness: 0.28, emissive: 0x5a3c08, emissiveIntensity: 0.5 });
    const dial = new THREE.Mesh(new THREE.CircleGeometry(4.2, 96), new THREE.MeshBasicMaterial({
      map: dialTexture(), color: 0x8feaff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    g.add(dial);
    this.spinners.push({ obj: dial, axis: 'z', speed: 0.04 });
    const inner = new THREE.Mesh(new THREE.CircleGeometry(2.4, 96), new THREE.MeshBasicMaterial({
      map: runeRingTexture(), color: 0xb9f4ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    inner.position.z = 0.05;
    g.add(inner);
    this.spinners.push({ obj: inner, axis: 'z', speed: -0.09 });
    // armillary rings
    const rings: [number, number, 'x' | 'y' | 'z', number, number][] = [
      [4.7, 0.09, 'y', 0.12, 0], [5.4, 0.07, 'x', 0.07, Math.PI / 2.6], [3.5, 0.06, 'y', -0.18, Math.PI / 3], [6.2, 0.05, 'z', 0.03, 0],
    ];
    for (const [r, t, axis, speed, tilt] of rings) {
      const holder = new THREE.Group();
      holder.rotation.x = tilt;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, t, 10, 160), gold);
      holder.add(ring);
      g.add(holder);
      this.spinners.push({ obj: ring, axis, speed });
    }
    // gear teeth around the outer ring
    const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), gold, 48);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      m.compose(new THREE.Vector3(Math.cos(a) * 6.45, Math.sin(a) * 6.45, 0), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - Math.PI / 2), new THREE.Vector3(1, 1, 1));
      teeth.setMatrixAt(i, m);
    }
    const toothHolder = new THREE.Group();
    toothHolder.add(teeth);
    g.add(toothHolder);
    this.spinners.push({ obj: toothHolder, axis: 'z', speed: 0.03 });
    // core
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 2), new THREE.MeshBasicMaterial({ color: 0xcffaff }));
    g.add(core);
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x46e3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    coreGlow.scale.set(7, 7, 1);
    g.add(coreGlow);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x3a6bff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(20, 20, 1);
    halo.position.z = -0.5;
    g.add(halo);
    // a great horizontal orbit ring over the sanctum
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.08, 8, 200), gold);
    orbit.position.set(0, 4.6, -5);
    orbit.rotation.x = Math.PI / 2.15;
    this.scene.add(orbit);
    this.spinners.push({ obj: orbit, axis: 'z', speed: 0.02 });
    this.scene.add(g);
  }

  private buildArchitecture(): void {
    const stone = this.stoneMaterial(0x39415e);
    const colGeo = new THREE.CylinderGeometry(0.5, 0.58, 10, 14);
    const capGeo = new THREE.BoxGeometry(1.5, 0.5, 1.5);
    const archGeo = new THREE.TorusGeometry(1.9, 0.35, 8, 24, Math.PI);
    const vine = new THREE.MeshStandardMaterial({ color: 0x2f6b3a, roughness: 0.9 });
    const bannerTex = bannerTexture();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * (8.2 + i * 0.9), z = -3 - i * 4.2;
        const col = new THREE.Mesh(colGeo, stone);
        col.position.set(x, 5, z);
        col.castShadow = false;
        col.receiveShadow = true;
        this.scene.add(col);
        const cap = new THREE.Mesh(capGeo, stone);
        cap.position.set(x, 10.2, z);
        this.scene.add(cap);
        const base = new THREE.Mesh(capGeo, stone);
        base.position.set(x, 0.25, z);
        this.scene.add(base);
        if (i < 3) {
          const arch = new THREE.Mesh(archGeo, stone);
          arch.position.set(x + side * 0.45, 10.4, z - 2.1);
          arch.rotation.y = Math.PI / 2;
          this.scene.add(arch);
        }
        if (i === 1 || i === 2) {
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.8, 1, 8), new THREE.MeshStandardMaterial({ map: bannerTex, side: THREE.DoubleSide, roughness: 0.8, emissive: 0x2a0f55, emissiveIntensity: 0.4 }));
          banner.position.set(x - side * 0.75, 7.2, z + 0.1);
          banner.rotation.y = -side * 0.35;
          this.scene.add(banner);
          this.bobbers.push({ obj: banner, base: banner.rotation.z, amp: 0.02, speed: 0.8, phase: i + side });
        }
        // hanging vines
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.02, 3 + i, 5), vine);
        v.position.set(x + side * 0.3, 8.6 - i * 0.4, z + 0.55);
        this.scene.add(v);
      }
    }
    // far gate arches behind the engine
    for (const [x, s] of [[-14, 1.6], [14, 1.6], [0, 2.6]] as const) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(3 * s, 0.5 * s, 8, 28, Math.PI), stone);
      a.position.set(x, 9 * (s / 1.6), -24);
      this.scene.add(a);
      for (const dx of [-3 * s, 3 * s]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.6 * s, 9 * (s / 1.6), 12), stone);
        c.position.set(x + dx, 4.5 * (s / 1.6), -24);
        this.scene.add(c);
      }
    }
  }

  private buildIslands(): void {
    const rock = new THREE.MeshStandardMaterial({ color: 0x3b3550, roughness: 0.95, flatShading: true });
    const grass = new THREE.MeshStandardMaterial({ color: 0x3f8a4c, roughness: 0.9, flatShading: true });
    const tower = this.stoneMaterial(0x5a6286);
    const fallTex = waterfallTexture();
    fallTex.wrapT = THREE.RepeatWrapping;
    this.scrollTex.push(fallTex);
    const spots: [number, number, number, number][] = [
      [-22, 9, -32, 3.5], [-12, 14, -44, 2.6], [17, 11, -36, 3.8], [28, 6, -28, 2.4], [-30, 4, -22, 2.2],
      [6, 17, -52, 3], [-4, 4, -40, 2], [34, 15, -48, 3.2], [-38, 13, -46, 3.4], [22, 21, -60, 2.8],
    ];
    spots.forEach(([x, y, z, r], i) => {
      const g = new THREE.Group();
      const under = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.2, 7), rock);
      under.rotation.x = Math.PI;
      under.position.y = -r * 1.1;
      g.add(under);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r, 0.5, 7), grass);
      g.add(top);
      if (i % 2 === 0) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.28, r * 1.6, 8), tower);
        t.position.set(r * 0.25, r * 0.8, 0);
        g.add(t);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 0.32, r * 0.7, 8), new THREE.MeshStandardMaterial({ color: 0x4b3a8c, roughness: 0.6 }));
        roof.position.set(r * 0.25, r * 1.95, 0);
        g.add(roof);
      }
      if (i % 3 === 0) {
        const fall = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.5, 14), new THREE.MeshBasicMaterial({
          map: fallTex, color: 0xbfe6ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }));
        fall.position.set(-r * 0.5, -7, r * 0.55);
        g.add(fall);
      }
      g.position.set(x * 1.25, y + 4, z - 14);
      this.scene.add(g);
      this.bobbers.push({ obj: g, base: y + 4, amp: 0.35, speed: 0.25 + (i % 4) * 0.07, phase: i });
    });
    // two great waterfalls behind the colonnades
    for (const side of [-1, 1]) {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(4, 26), new THREE.MeshBasicMaterial({
        map: fallTex, color: 0xa9dcff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      fall.position.set(side * 19, 9, -27);
      this.scene.add(fall);
      const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0x9fd8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
      mist.position.set(side * 19, -2, -26);
      mist.scale.set(14, 6, 1);
      this.scene.add(mist);
    }
  }

  private buildFoliage(): void {
    const trunk = new THREE.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.9 });
    const bloom = new THREE.MeshStandardMaterial({ color: 0xe25bb4, roughness: 0.7, emissive: 0x5a1048, emissiveIntensity: 0.5, flatShading: true });
    const bush = new THREE.MeshStandardMaterial({ color: 0x1f5a3c, roughness: 0.9, flatShading: true });
    for (const [x, z, s] of [[-10.5, 2.5, 1.2], [-12.5, -1, 1], [10.8, 3, 1.1], [13, -0.5, 1.3], [-7.5, 5.5, 0.7], [8, 6, 0.8]] as const) {
      const g = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.22 * s, 2.6 * s, 6), trunk);
      t.position.y = 1.3 * s;
      t.rotation.z = (x > 0 ? 1 : -1) * 0.15;
      g.add(t);
      for (let k = 0; k < 4; k++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry((0.7 + k * 0.1) * s, 0), bloom);
        b.position.set((k - 1.5) * 0.5 * s, (2.6 + (k % 2) * 0.5) * s, (k % 2 ? 0.3 : -0.3) * s);
        g.add(b);
      }
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 * s, 0), bush);
      shrub.position.set(0.6 * s, 0.4 * s, 0.4 * s);
      shrub.scale.y = 0.6;
      g.add(shrub);
      g.position.set(x, 0, z);
      this.scene.add(g);
    }
  }

  private buildParticles(): void {
    const n = this.quality === 'low' ? 140 : this.quality === 'medium' ? 320 : 650;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    this.particleSpeed = new Float32Array(n);
    const palette = [new THREE.Color(0x7ff0ff), new THREE.Color(0xffd98a), new THREE.Color(0xc59bff)];
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 24, Math.random() * 10, -12 + Math.random() * 17], i * 3);
      const c = palette[i % 3];
      col.set([c.r, c.g, c.b], i * 3);
      this.particleSpeed[i] = 0.15 + Math.random() * 0.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.09, map: dotTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.particles);
  }

  // ================================================================== frame

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    const prevPortrait = this.aspect < 1.05;
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    // Re-arrange the pedestals when the screen turns between portrait and landscape.
    if (this.slots.length > 1 && prevPortrait !== this.aspect < 1.05) {
      this.layoutSlots(this.slots.length - 1);
      for (const a of this.actors.values()) a.group.position.copy(this.slots[a.slot].pos);
    }
  }

  /** Camera framing for the current aspect, blended toward a close-up of the hero by `zoom`. */
  private frame(dt: number): void {
    const portrait = this.aspect < 1.05;
    // Wide: fit the whole arc (±7.5 m at the back row). Tall: keep the hero big, the rows behind.
    const fitHalfWidth = portrait ? 3.1 : 6.9;
    const dist = portrait ? 9.2 : 9.4;
    const hfov = 2 * Math.atan(fitHalfWidth / dist);
    let vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) / this.aspect));
    vfov = THREE.MathUtils.clamp(vfov, 34, portrait ? 66 : 52);
    const farPos = new THREE.Vector3(0, portrait ? 3.0 : 2.6, 0.9 + dist);
    const farLook = new THREE.Vector3(0, portrait ? 2.0 : 2.15, -2);
    const nearPos = new THREE.Vector3(0, 2.4, 5.2);
    const nearLook = new THREE.Vector3(0, 1.9, 0.9);
    const k = this.reducedMotion ? 1 : 1 - Math.pow(0.004, dt);
    this.zoom += (this.zoomTarget - this.zoom) * k;
    const z = this.zoom;
    this.camPos.lerpVectors(farPos, nearPos, z);
    this.camLook.lerpVectors(farLook, nearLook, z);
    if (!this.reducedMotion) {
      const t = this.clock.elapsedTime;
      this.camPos.x += Math.sin(t * 0.13) * 0.25 * (1 - z);
      this.camPos.y += Math.sin(t * 0.21) * 0.08;
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    const fov = THREE.MathUtils.lerp(vfov, portrait ? 52 : 34, z);
    if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }

  private tick = () => {
    if (document.hidden || this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const motion = this.reducedMotion ? 0.15 : 1;

    for (const s of this.spinners) s.obj.rotation[s.axis] += s.speed * dt * motion;
    for (const b of this.bobbers) {
      const v = Math.sin(t * b.speed + b.phase) * b.amp * motion;
      if (b.obj instanceof THREE.Mesh) b.obj.rotation.z = b.base + v; else b.obj.position.y = b.base + v;
    }
    for (const tex of this.scrollTex) tex.offset.y = (tex.offset.y + dt * 0.9 * motion) % 1;

    if (this.particles) {
      const p = this.particles.geometry.attributes.position as THREE.BufferAttribute;
      const arr = p.array as Float32Array;
      for (let i = 0; i < this.particleSpeed.length; i++) {
        arr[i * 3 + 1] += this.particleSpeed[i] * dt * motion;
        arr[i * 3] += Math.sin(t + i) * 0.002 * motion;
        if (arr[i * 3 + 1] > 10) arr[i * 3 + 1] = 0;
      }
      p.needsUpdate = true;
    }

    // characters: glide to their slot, hero spins by drag, others idle facing the centre
    const lerpK = this.reducedMotion ? 1 : 1 - Math.pow(0.02, dt);
    for (const a of this.actors.values()) {
      const slot = this.slots[a.slot];
      a.group.position.lerp(slot.pos, lerpK);
      a.mixer?.update(dt);
      const isHero = a.c.id === this.heroId;
      if (isHero) {
        if (!this.dragging) { a.yaw += this.yawVel; this.yawVel *= 0.92; }
        a.pivot.rotation.y = a.yaw;
      } else {
        a.pivot.rotation.y += (slot.face - a.pivot.rotation.y) * lerpK;
      }
      const scale = isHero ? HERO_SCALE : SIDE_SCALE;
      a.group.scale.setScalar(THREE.MathUtils.lerp(a.group.scale.x, scale, lerpK));
      a.sparks.rotation.y += dt * (isHero ? 0.9 : 0.4) * motion;
      (a.aura.material as THREE.MeshBasicMaterial).opacity = (isHero ? 0.95 : 0.55) + Math.sin(t * 2 + a.slot) * 0.08 * motion;
      a.aura.rotation.z += dt * 0.3 * motion;
      if (a.pillar.visible) (a.pillar.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3 + a.slot) * 0.2;
    }
    const hero = this.actors.get(this.heroId);
    if (hero) this.heroLight.position.set(hero.group.position.x + 0.8, 2.6, hero.group.position.z + 1.6);

    this.frame(dt);
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  };

  private placeLabels(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    const strip = this.aspect < 1.05;
    const z = currentScale(); // the names are enlarged on big monitors; the scene is not
    for (const a of this.actors.values()) {
      const isHero = a.c.id === this.heroId;
      if (strip && a.label) { a.label.style.transform = ''; a.label.style.visibility = ''; }
      const el = isHero ? this.heroPlate : strip ? null : a.label;
      if (isHero && a.label && !strip) a.label.style.visibility = 'hidden';
      if (!el) continue;
      this.tmp.set(a.group.position.x, a.group.position.y + (isHero ? -0.15 : -0.02), a.group.position.z + (isHero ? 1.2 : 0.55));
      this.tmp.project(this.camera);
      const off = this.tmp.z > 1 || this.tmp.x < -1.1 || this.tmp.x > 1.1 || this.tmp.y < -1.2;
      el.style.visibility = off ? 'hidden' : 'visible';
      if (off) continue;
      const x = (this.tmp.x * 0.5 + 0.5) * w;
      let y = (-this.tmp.y * 0.5 + 0.5) * h;
      // Keep the hero's name plate above the name strip (tall screens) or the Play Game bar (wide screens).
      if (isHero) {
        const stripEl = strip
          ? this.actors.values().next().value?.label?.parentElement
          : this.host.closest('[data-testid="lobby"]')?.querySelector('.lobby-actions');
        if (stripEl) {
          const top = stripEl.getBoundingClientRect().top - this.host.getBoundingClientRect().top;
          y = Math.min(y, top - el.getBoundingClientRect().height - 6 * z);
        }
      }
      el.style.transform = `translate(${(x / z).toFixed(1)}px, ${(y / z).toFixed(1)}px) translate(-50%, 0)`;
    }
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
    const hits = this.raycaster.intersectObjects([...this.actors.values()].map((a) => a.hit), false);
    return (hits[0]?.object.userData.actor as string | undefined) ?? null;
  }
}

// ================================================================== materials & canvas textures

/** Characters not yet in the party appear as dim temporal echoes of themselves. */
function echoMaterial(src: THREE.Material, accent: THREE.Color): THREE.Material {
  const base = src as THREE.MeshStandardMaterial;
  return new THREE.MeshStandardMaterial({
    map: base.map ?? null, normalMap: base.normalMap ?? null, color: new THREE.Color(0x46557a), roughness: 0.7, metalness: 0.1,
    emissive: accent, emissiveIntensity: 0.22, transparent: true, opacity: 0.82,
  });
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rand(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function stoneTexture() {
  return canvasTex(256, 256, (g) => {
    const r = rand(7);
    g.fillStyle = '#8a8fa6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '30,32,48' : '200,205,225'},${r() * 0.12})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 6, 2 + r() * 6); }
    g.strokeStyle = 'rgba(20,22,35,0.35)'; g.lineWidth = 2;
    for (let y = 0; y < 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  });
}

function floorTexture() {
  return canvasTex(256, 256, (g) => {
    const r = rand(3);
    g.fillStyle = '#5b6488'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '25,28,50' : '170,180,220'},${r() * 0.1})`; g.fillRect(r() * 256, r() * 256, 3 + r() * 8, 3 + r() * 8); }
    g.strokeStyle = 'rgba(15,18,32,0.8)'; g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 253, 253);
    g.strokeStyle = 'rgba(226,189,98,0.55)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  });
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

function glowTexture() {
  return canvasTex(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
}

function pillarTexture() {
  return canvasTex(64, 256, (g) => {
    const grd = g.createLinearGradient(0, 256, 0, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
  });
}

function runeRingTexture() {
  return canvasTex(512, 512, (g) => {
    const r = rand(11);
    g.translate(256, 256);
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
    for (const rad of [252, 236, 178, 160]) { g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); }
    g.lineWidth = 2.5;
    for (let i = 0; i < 40; i++) {
      g.save(); g.rotate((i / 40) * TAU); g.translate(0, -206);
      g.beginPath();
      for (let k = 0; k < 3; k++) { const x0 = (r() - 0.5) * 14, y0 = (r() - 0.5) * 18; g.moveTo(x0, y0); g.lineTo(x0 + (r() - 0.5) * 16, y0 + (r() - 0.5) * 18); }
      g.stroke(); g.restore();
    }
    for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * TAU); g.beginPath(); g.moveTo(0, -160); g.lineTo(0, -120); g.stroke(); g.restore(); }
  }, false);
}

function platformTexture() {
  return canvasTex(512, 512, (g) => {
    g.translate(256, 256);
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 256);
    grd.addColorStop(0, 'rgba(255,255,255,0.35)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.08)'); grd.addColorStop(1, 'rgba(255,255,255,0.4)');
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 256, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    for (const [rad, w] of [[250, 4], [214, 2], [150, 3], [90, 2], [40, 2]] as const) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); }
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * TAU); g.beginPath(); g.moveTo(0, -150); g.lineTo(0, -214); g.stroke(); g.restore(); }
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * TAU); g.beginPath(); g.moveTo(0, -232); g.lineTo(0, -246); g.stroke(); g.restore(); }
  }, false);
}

function dialTexture() {
  return canvasTex(1024, 1024, (g) => {
    g.translate(512, 512);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    for (const [rad, w] of [[505, 6], [470, 3], [400, 2], [300, 4], [210, 2]] as const) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); }
    for (let i = 0; i < 120; i++) {
      g.save(); g.rotate((i / 120) * TAU);
      g.lineWidth = i % 10 === 0 ? 6 : 2;
      g.beginPath(); g.moveTo(0, -470); g.lineTo(0, i % 10 === 0 ? -410 : -445); g.stroke();
      g.restore();
    }
    g.font = 'bold 44px serif'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const marks = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    marks.forEach((m, i) => { const a = (i / 12) * TAU - Math.PI / 2; g.fillText(m, Math.cos(a) * 352, Math.sin(a) * 352); });
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * TAU); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -300); g.stroke(); g.restore(); }
  }, false);
}

function bannerTexture() {
  return canvasTex(128, 320, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 320);
    grd.addColorStop(0, '#3a1d7a'); grd.addColorStop(1, '#1d0d44');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 0); g.lineTo(128, 290); g.lineTo(64, 320); g.lineTo(0, 290); g.closePath(); g.fill();
    g.strokeStyle = '#e2bd62'; g.lineWidth = 5; g.stroke();
    g.translate(64, 130);
    g.fillStyle = '#e2bd62';
    g.beginPath(); g.moveTo(0, -46); g.lineTo(26, 0); g.lineTo(0, 46); g.lineTo(-26, 0); g.closePath(); g.fill();
    g.fillStyle = '#3a1d7a'; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill();
    g.strokeStyle = '#e2bd62'; g.lineWidth = 3;
    for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * TAU); g.beginPath(); g.moveTo(0, -52); g.lineTo(0, -64); g.stroke(); g.restore(); }
  });
}

function waterfallTexture() {
  return canvasTex(64, 256, (g) => {
    const r = rand(5);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`; g.fillRect(r() * 64, r() * 256, 1 + r() * 3, 12 + r() * 40); }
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
