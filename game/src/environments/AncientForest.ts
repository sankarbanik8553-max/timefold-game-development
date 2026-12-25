import * as THREE from 'three';
import { EnvBlend } from './EnvBlend';
import { buildSnowland, dressForSnow } from './snowland';
import { buildRealForest, shadowOnly, tuft } from './realForest';
import { forestGround, mossy, quartz, rockSpire } from './forestFloor';
import { landAt, RAVINE } from './footing';
import { Backdrop } from './Backdrop';
import type { GraphicsPreset } from '../config/graphics';
import type { LevelDef } from '../levels/LevelData';
import { makeMaterials, radialTexture, shaftTexture, type Materials } from './materials';
import { gearGeometry, rng } from './props';
import { applyScans, simplerLight, applySurfaceDetail, canopyGeometry, trunkGeometry } from './realism';
import { freeze } from '../core/warmUp';
import { lite } from '../effects/glowLight';
import { scenery, type ScanModel, type Scenery } from './scenery';
import { card, crossed, foliageMaterial, instanced, type LeafMaterial } from './foliage';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEMES, type EnvTheme, type EraLook } from './themes';

/** The sun stands behind the hero's left shoulder: long side light, shadows falling to the right. */
const SUN_OFFSET = new THREE.Vector3(-10, 15, 7);
/** A winter sun: low, so that every ripple and every step in the snow has its shadow. */
const WINTER_SUN = new THREE.Vector3(-14, 9.5, 5.5);
/** Across and up, as the sun sees the scene. */
export function shadowAxes(sun: THREE.Vector3): readonly [THREE.Vector3, THREE.Vector3] {
  const back = sun.clone().normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
  return [right, back.clone().cross(right)];
}

export class AncientForest {
  private shadowFocus = new THREE.Vector3();
  readonly group = new THREE.Group();
  readonly M: Materials = makeMaterials();
  readonly sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private skyUniforms: { top: { value: THREE.Color }; horizon: { value: THREE.Color } };
  private fog: THREE.Fog;
  private particles: THREE.Points | null = null;
  private particleBase: Float32Array | null = null;
  private particleMat: THREE.PointsMaterial | null = null;
  private shafts: THREE.Mesh[] = [];
  private shaftMat: THREE.MeshBasicMaterial | null = null;
  private canopyMat: THREE.MeshStandardMaterial;
  private canopyLightMat: THREE.MeshStandardMaterial;
  private canopyDetail = 1;
  private eraBlend = 0; // 0 = present, 1 = past
  private tmpColor = new THREE.Color();
  private sky: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private grassMat: THREE.MeshStandardMaterial | null = null;
  private grassTime = { value: 0 };
  private fernMat: THREE.MeshStandardMaterial;
  private envMaps: { present: THREE.Texture; past: THREE.Texture } | null = null;
  private useEnv: boolean;
  /** The scanned scenery, when it loaded. */
  private kit: Scenery | null = scenery();
  /** Materials of photographed leaves and grass; they take the colour of the age. */
  private leafMats: LeafMaterial[] = [];
  private sunFrom = SUN_OFFSET;
  private shadowAxes!: readonly [THREE.Vector3, THREE.Vector3];
  private envBlend: EnvBlend | null = null;
  private turfMats: LeafMaterial[] = [];
  /** ForgeGUI-painted far backdrop (null in headless / no-DOM contexts). */
  private backdrop: Backdrop | null = null;
  /** Resolves when the painted backdrop is ready (at once when there is none). */
  get backdropReady(): Promise<void> {
    return this.backdrop ? this.backdrop.ready : Promise.resolve();
  }
  /** Objects that must not write into the ambient-occlusion normal pass. */
  readonly noAO: THREE.Object3D[] = [];

  readonly theme: EnvTheme;
  private looks: Record<'present' | 'past', EraLook>;
  private water?: THREE.Mesh;
  private waterMat?: THREE.MeshStandardMaterial;
  private waterNormal?: THREE.Texture;
  /** Abandoned City: lit windows (Past only) and the great gears, which turn in the Past. */
  private windowMat?: THREE.MeshBasicMaterial;
  private bigGears: THREE.Mesh[] = [];

  /** Bare rock and glowing crystal, nothing green (Crystal Canyons, Echo Caverns, Temporal Peaks). */
  private get stony(): boolean { return this.theme.scenery === 'crystals' || this.theme.scenery === 'caves' || this.snowy; }
  private get snowy(): boolean { return this.theme.scenery === 'peaks'; }

  constructor(private scene: THREE.Scene, level: LevelDef, preset: GraphicsPreset) {
    this.theme = THEMES[level.environment] ?? THEMES.ancientForest;
    this.looks = this.theme.looks;
    scene.add(this.group);

    // --- Sky dome (gradient shader, no texture download)
    this.skyUniforms = {
      top: { value: this.looks.present.skyTop.clone() },
      horizon: { value: this.looks.present.skyHorizon.clone() },
    };
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        ...this.skyUniforms,
        sunDir: { value: new THREE.Vector3(-0.45, 0.42, -1).normalize() },
        sunColor: { value: new THREE.Color(0xfff0cf) },
        time: { value: 0 },
      },
      vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float time; varying vec3 vPos;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h2(i), h2(i+vec2(1.0,0.0)), f.x), mix(h2(i+vec2(0.0,1.0)), h2(i+vec2(1.0,1.0)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += vn(p)*a; p *= 2.03; a *= 0.5; } return s; }
        void main(){
          vec3 d = normalize(vPos);
          float h = clamp(d.y*1.6+0.15, 0.0, 1.0);
          vec3 col = mix(horizon, top, pow(h, 0.8));
          float sd = max(dot(d, sunDir), 0.0);
          col += sunColor * (pow(sd, 900.0) * 8.0 + pow(sd, 24.0) * 0.45 + pow(sd, 4.0) * 0.12); // disc + halo + Mie haze
          if (d.y > 0.0) {
            vec2 cp = d.xz / (d.y + 0.12) * 0.9 + vec2(time * 0.006, 0.0);
            float c = smoothstep(0.48, 0.78, fbm(cp));
            vec3 cloud = mix(horizon * 1.05, vec3(1.0), 0.55) + sunColor * pow(sd, 6.0) * 0.5;
            col = mix(col, cloud, c * 0.6 * smoothstep(0.0, 0.2, d.y));
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), this.skyMat);
    const sky = this.sky;
    sky.renderOrder = -1;
    this.group.add(sky);
    this.noAO.push(sky);
    this.useEnv = preset.environmentMap;

    // --- Surfaces: photographed ones when they loaded, coded ones otherwise
    if (!this.kit?.surfaces.size && preset.textureSize > 0 && typeof document !== 'undefined') {
      applySurfaceDetail(this.M, preset.textureSize, preset.textureSize >= 512 ? 8 : 4);
    }
    this.theme.retheme?.(this.M);
    if (this.kit) {
      if (lite()) simplerLight(this.M, this.theme.scan);
      applyScans(this.M, this.theme.scan, this.kit.surfaces, !preset.postFX);
      if (this.theme.scenery === 'trees' && this.kit.fine && forestGround(this.M.grass, this.kit, level.bounds.minX - 6, level.bounds.maxX + 6, !lite())) {
        this.M.grass.color.setRGB(0.27, 0.315, 0.105); // the photographed lawn's own colour
        for (const m of [this.M.bark, this.M.ruin, this.M.rock]) mossy(m, 0.4);
      }
      if (this.kit.fine && !this.snowy) this.M.grass.userData.lie = this.theme.scenery === 'trees' ? 'wood' : this.stony ? 'rock' : 'paved';
      this.kit.tintRocks(this.theme.rocks);
      // things that glow keep their shape and colour instead of burning out to a white blot
      this.M.mushroomGlow.color.setHex(0xb9c9b0);
      this.M.mushroomGlow.emissiveIntensity = 0.28;
      this.M.fracture.emissiveIntensity = 0.3;
      this.M.fracture.roughness = 0.18;
    }

    if (this.snowy) dressForSnow(this.M);

    this.fog = new THREE.Fog(this.looks.present.fog.clone(), ...(this.kit?.fine && !this.snowy ? (this.theme.scenery === 'trees' ? [13.5, 52] as const : [14, 60] as const) : [18, 75] as const));
    scene.fog = this.fog;
    scene.background = this.looks.present.fog.clone();

    // --- Lights
    this.hemi = new THREE.HemisphereLight(this.looks.present.hemiSky, this.looks.present.hemiGround, this.looks.present.hemiIntensity);
    this.group.add(this.hemi);
    this.sun = new THREE.DirectionalLight(this.looks.present.sun, this.looks.present.sunIntensity);
    if (this.snowy) this.sunFrom = WINTER_SUN;
    this.shadowAxes = shadowAxes(this.sunFrom);
    this.sun.position.copy(this.sunFrom);
    if (preset.shadows) {
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      const c = this.sun.shadow.camera;
      c.left = -16; c.right = 16; c.top = 12; c.bottom = -8; c.near = 1; c.far = 50;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.035;
      this.sun.shadow.radius = 3;
    }
    this.group.add(this.sun);
    this.group.add(this.sun.target);

    // --- Background giant trees (instanced: 2 draw calls per layer)
    const leafSet = this.M.leaf.map ? { map: this.M.leaf.map, normalMap: this.M.leaf.normalMap, roughnessMap: this.M.leaf.roughnessMap } : {};
    const foliage = (c: THREE.Color) => new THREE.MeshStandardMaterial({
      color: c, roughness: 1, flatShading: !this.M.leaf.map, ...leafSet,
      // faint translucency: sunlit leaves glow slightly
      emissive: c.clone().multiplyScalar(0.06),
    });
    this.canopyMat = foliage(this.looks.present.foliage);
    this.canopyLightMat = foliage(this.looks.present.foliageLight);
    this.fernMat = new THREE.MeshStandardMaterial({ color: this.looks.present.foliageLight, roughness: 0.85, side: THREE.DoubleSide, forceSinglePass: true, ...leafSet });
    this.canopyDetail = preset.canopyDetail;
    const minX = level.bounds.minX - 30;
    const maxX = level.bounds.maxX + 30;
    const crown = this.kit?.cards.get('leaves');
    const real = this.theme.scenery === 'trees' && this.kit?.fine && this.kit.model('oakTrunk') ? this.kit : null;
    if (real) {
      const wood = buildRealForest(level, real, preset, this.grassTime, minX, maxX);
      this.group.add(...wood.meshes);
      if (wood.shade) this.group.add(wood.shade);
      this.noAO.push(...wood.meshes);
      this.leafMats.push(...wood.leaves);
      this.turfMats.push(...wood.turf);
    } else if (this.theme.scenery === 'trees' && crown) this.buildScannedTrees(level, crown, minX, maxX, preset.foliageDensity);
    else if (this.theme.scenery === 'trees') this.buildTreeLayer(level, minX, maxX, -7, -11, 5.5, 1.0, 11, preset.foliageDensity);
    else if (this.snowy) {
      const land = buildSnowland(level, this.M, rng(31), preset.foliageDensity);
      this.group.add(land.group);
      this.noAO.push(land.group); // contact shadows smear on slopes this far away
      if (land.trees) this.leafMats.push(land.trees);
    } else if (this.stony) this.buildCrystalField(level, minX, maxX, preset.foliageDensity);
    else if (this.theme.scenery === 'city') this.buildCity(level, minX, maxX, preset.foliageDensity);
    else this.buildColonnade(level, minX, maxX, preset.foliageDensity);
    // With the painted backdrop (browser only) the distant forest is in the painting; the 3D mid and
    // far tree layers only fogged into flat grey slabs in front of it.
    const painted = typeof document !== 'undefined';
    if (!painted && this.theme.scenery === 'trees') {
      this.buildTreeLayer(level, minX, maxX, -16, -26, 8, 1.7, 23, preset.foliageDensity);
      this.buildTreeLayer(level, minX - 20, maxX + 20, -34, -48, 9, 2.4, 37, preset.foliageDensity * 0.8);
    }
    if (this.snowy) { /* the snow land brings its own */ } else if (real) { /* the wood brings its own */ } else if (this.kit) this.buildScannedPlants(level, minX, maxX, preset);
    else {
      if (!this.stony) this.buildForegroundFerns(level, preset.foliageDensity);
      if (preset.grassPerM2 > 0 && this.theme.grass > 0) this.buildGrass(level, preset.grassPerM2 * this.theme.grass);
    }
    // Deep ravine floor so chasms read as real depth (fades into fog) instead of open sky.
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(level.bounds.maxX - level.bounds.minX + 160, 120), this.M.rockDark);
    if (this.kit) {
      // the photograph at its real size, all the way down there
      const uv = floor.geometry.getAttribute('uv') as THREE.BufferAttribute, p = floor.geometry.parameters;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * p.width / 5, uv.getY(i) * p.height / 5);
    }
    if (this.theme.water) this.buildWater(level);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((level.bounds.minX + level.bounds.maxX) / 2, -11, -30);
    this.group.add(floor);
    if (painted) {
      this.backdrop = new Backdrop(import.meta.env.BASE_URL ?? './', preset.textureSize >= 512 ? 8 : 4, (this.kit?.fine && this.theme.fineBackdrop) || this.theme.backdrop);
      this.group.add(this.backdrop.group, this.backdrop.mist);
      this.noAO.push(this.backdrop.group, this.backdrop.mist);
    } else {
      this.buildFarSilhouettes(minX, maxX);
    }

    this.splitInstances();
    for (const o of this.group.children) if (o.name === 'roof') { shadowOnly(o as THREE.InstancedMesh); this.noAO.push(o); }
    if (preset.godRays) this.buildShafts(minX, maxX);
    this.buildParticles(preset.particleCount);
  }

  /**
   * Trees, ferns, grass and crystals are drawn as one batch per kind. Cut along the level into
   * pieces, only the ones in view are drawn, so a longer level costs no more than a short one.
   */
  private splitInstances(width = 36): void {
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (const im of this.group.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh)) {
      const parts = new Map<number, number[]>();
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m);
        const k = Math.floor(m.elements[12] / width);
        if (!parts.has(k)) parts.set(k, []);
        parts.get(k)!.push(i);
      }
      if (parts.size < 2) continue;
      const made = [...parts.values()].map((list) => {
        const p = new THREE.InstancedMesh(im.geometry, im.material, list.length);
        list.forEach((from, to) => {
          im.getMatrixAt(from, m);
          p.setMatrixAt(to, m);
          if (im.instanceColor) { im.getColorAt(from, c); p.setColorAt(to, c); }
        });
        p.castShadow = im.castShadow;
        p.receiveShadow = im.receiveShadow;
        p.name = im.name;
        p.computeBoundingSphere();
        p.boundingSphere!.radius += 1; // leaves and grass sway
        return p;
      });
      this.group.remove(im);
      this.group.add(...made);
      const n = this.noAO.indexOf(im);
      if (n >= 0) this.noAO.splice(n, 1, ...made);
      im.dispose();
    }
  }

  /** Trees near the road: real bark, crowns of photographed leaves. Behind them whole photographed trees. */
  private buildScannedTrees(level: LevelDef, leaves: THREE.Texture, minX: number, maxX: number, density: number) {
    const r = rng(11);
    const trunks: THREE.Matrix4[] = [], boughs: THREE.Matrix4[] = [], limbs: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    const put = (list: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
      list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    const full = density >= 0.7;
    for (let x = minX; x < maxX; x += 5.6 * (0.7 + r() * 0.6) / Math.max(0.6, density)) {
      const z = -5.6 - r() * 6;
      const h = 9 + r() * 6, girth = 0.62 + r() * 0.5;
      // rooted in the ground that is really there, or at the bottom of the chasm; never on thin air
      const land = landAt(level, x, 1.3 * girth);
      if (land === null) continue;
      const lean = (r() - 0.5) * 0.12;
      q.setFromEuler(e.set(0, r() * 6, lean));
      put(trunks, x, land - 0.4, z, girth, h + 2, girth);
      const top = (y: number) => x - Math.sin(lean) * y;
      // limbs reach out from the trunk and carry the leaves
      const n = full ? 6 : 5;
      for (let k = 0; k < n; k++) {
        const y = h * (0.42 + 0.5 * (k / n)), side = k % 2 ? 1 : -1, len = 2.2 + r() * 1.6;
        q.setFromEuler(e.set((r() - 0.5) * 0.7, 0, -side * (0.85 + r() * 0.4)));
        put(limbs, top(y), land + y, z, 0.13, len, 0.13);
        const bx = top(y) + side * len * 0.8, by = land + y + len * 0.45;
        for (let c = 0; c < (full ? 4 : 2); c++) {
          const s = 3.1 + r() * 1.9;
          q.setFromEuler(e.set((r() - 0.5) * 0.6, (r() - 0.5) * 1.2, (r() - 0.5) * 0.8));
          put(boughs, bx + (r() - 0.5) * 2.6, by + (r() - 0.45) * 1.5, z + (r() - 0.3) * 1.6, r() < 0.5 ? -s : s, s * 0.85, s);
        }
      }
      for (let c = 0; c < (full ? 6 : 4); c++) {
        const s = 3.6 + r() * 1.8;
        q.setFromEuler(e.set((r() - 0.5) * 0.6, (r() - 0.5) * 1.2, (r() - 0.5) * 0.8));
        put(boughs, top(h) + (r() - 0.5) * 4.4, land + h + r() * 2.6, z + (r() - 0.4) * 2, r() < 0.5 ? -s : s, s * 0.8, s);
      }
    }
    const tint = new THREE.Color();
    const vary = (lo: number, hi: number) => () => tint.setHSL(0.12, 0.08, lo + r() * (hi - lo));
    this.group.add(instanced(trunkGeometry(14), this.M.bark, trunks, vary(0.62, 0.9)));
    this.group.add(instanced(new THREE.CylinderGeometry(0.28, 1, 1, 7, 1, true).translate(0, 0.5, 0), this.M.bark, limbs, vary(0.55, 0.8)));
    const mat = foliageMaterial({ map: leaves, color: new THREE.Color(1, 1, 1), tiles: [2, 2], time: this.grassTime, sway: 0.09, light: 'round' });
    this.leafMats.push(mat);
    const crowns = instanced(card(1, 1, true), mat, boughs, vary(0.74, 1));
    this.group.add(crowns);
    this.noAO.push(crowns);
  }

  /** Grass, ferns, flowers, bushes, loose stones and the distant trees, all from scans. */
  private buildScannedPlants(level: LevelDef, minX: number, maxX: number, preset: GraphicsPreset) {
    const kit = this.kit!;
    const r = rng(404);
    const k = Math.max(0.45, preset.foliageDensity);
    const q = new THREE.Quaternion(), e = new THREE.Euler(), tint = new THREE.Color();
    const at = (x: number, y: number, z: number, sx: number, sy = sx, tilt = 0.12) => {
      q.setFromEuler(e.set((r() - 0.5) * tilt, r() * Math.PI * 2, (r() - 0.5) * tilt));
      return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sx));
    };
    const grounds = level.blocks.filter((b) => (b.style === 'ground' || b.style === 'stone') && !b.presence && b.w > 1.4);
    const lush = this.theme.grass; // 1 in the forest, a few weeds between paving stones elsewhere

    const turf = kit.cards.get('grass-cards');
    if (turf && lush > 0) {
      const tufts: THREE.Matrix4[] = [];
      for (const b of grounds) {
        const top = b.y + b.h / 2 - 0.03;
        const n = Math.floor(b.w * 13 * preset.grassPerM2 * lush);
        for (let i = 0; i < n; i++) {
          const x = b.x - b.w / 2 + 0.35 + r() * (b.w - 0.7);
          const z = 4.2 - Math.pow(r(), 0.85) * 13.5;
          // short where the hero walks and right in front of the lens, so nothing hides the road
          const lane = Math.abs(z) < 0.8 ? 0.42 : z >= 0.8 ? 0.72 : 0.85 + Math.min(0.7, -z * 0.08);
          const s = (0.75 + r() * 0.55) * (lush < 0.5 ? 0.7 : 1);
          q.setFromEuler(e.set(0, (r() - 0.5) * 1.4, 0));
          if (kit.fine && Math.abs(z) < 2.9 && r() < 0.7) continue; // the road stays clear
          tufts.push(new THREE.Matrix4().compose(new THREE.Vector3(x, top, z), q, new THREE.Vector3(s, s * lane, s)));
        }
      }
      const mat = foliageMaterial({ map: turf, color: new THREE.Color(1, 1, 1), normals: kit.cardNormals.get('grass-cards'), tiles: kit.fine ? [1, 4] : [1, 2], time: this.grassTime, sway: 0.05, light: 'turf', rootShade: 0.22 });
      this.turfMats.push(mat);
      const grass = instanced(kit.fine ? tuft() : crossed(1.05, 0.52), mat, tufts, () => tint.setHSL(0.17, 0.12, 0.6 + r() * 0.4));
      grass.receiveShadow = true;
      this.group.add(grass);
      this.noAO.push(grass);
    }

    const scatter = (names: ScanModel[], every: number, size: [number, number], where: () => number, sink = 0, shadow = false) => {
      const lists = names.map(() => [] as THREE.Matrix4[]);
      for (const b of grounds) {
        const top = b.y + b.h / 2;
        for (let x = b.x - b.w / 2 + 0.7; x < b.x + b.w / 2 - 0.6; x += every * (0.5 + r()) / k) {
          const s = size[0] + r() * (size[1] - size[0]);
          lists[Math.floor(r() * names.length)].push(at(x, top - sink * s, where(), s));
        }
      }
      names.forEach((n, i) => {
        const m = kit.model(n);
        if (!m || !lists[i].length) return;
        const im = instanced(m.geo, m.mat, lists[i], () => tint.setHSL(0.1, 0.06, 0.7 + r() * 0.3));
        im.receiveShadow = true;
        im.castShadow = shadow;
        this.group.add(im);
        if (/fern|weed|flower/.test(n) && !this.leafMats.includes(m.mat)) this.turfMats.push(m.mat);
      });
    };
    const behind = () => -1.9 - r() * 5.5;
    const front = () => 2.6 + r() * 1.5;
    const either = () => (r() < 0.62 ? behind() : front());
    const green = lush > 0;
    if (green) {
      scatter(['fern0', 'fern1', 'fern2'], lush >= 1 ? 1.5 : 4.5, [1.1, 2.1], either);
      scatter(['weed0', 'weed1'], lush >= 1 ? 1.6 : 3.4, [1.8, 3.4], either);
    }
    if (lush >= 1) scatter(['flower0', 'flower1'], 3.2, [1.5, 2.3], either);
    scatter(['stone0', 'stone1', 'stone2'], 3.4, [0.12, 0.42], either, 0.12, preset.shadows);
    scatter(['rock0', 'rock1', 'rock2', 'rock3'], 9, [0.45, 1.15], () => -2.8 - r() * 7, 0.2, preset.shadows);
    if (lush >= 1) scatter(['stump'], 26, [0.9, 1.4], () => -2.6 - r() * 2.5, 0.05, preset.shadows);

    const leaves = kit.cards.get('leaves');
    if (leaves && !this.stony) {
      // bushes between the road and the scenery behind it; whole photographed plants where the fine set has them
      const bushes: THREE.Matrix4[] = [], brush = kit.cards.get('brush');
      for (const b of grounds) {
        const top = b.y + b.h / 2;
        for (let x = b.x - b.w / 2 + 1; x < b.x + b.w / 2 - 1; x += (lush >= 1 ? 2.3 : 5) * (0.5 + r()) / k) {
          const z = -4.2 - r() * 9, s = (1.3 + r() * 1.6) * (brush ? 0.72 : 1);
          for (let c = 0; c < 2; c++) {
            q.setFromEuler(e.set(-0.1, (r() - 0.5) * 1.3, (r() - 0.5) * 0.5));
            bushes.push(new THREE.Matrix4().compose(new THREE.Vector3(x + (r() - 0.5) * s * 0.7, top + s * (brush ? 0.46 : 0.36), z + c * 0.35), q, new THREE.Vector3(c ? s : -s, s * 0.9, s)));
          }
        }
      }
      const mat = foliageMaterial({ map: brush ?? leaves, normals: kit.cardNormals.get(brush ? 'brush' : 'leaves'), color: new THREE.Color(1, 1, 1), tiles: [2, 2], time: this.grassTime, sway: 0.05, light: 'round', rootShade: 0.4 });
      this.leafMats.push(mat);
      const im = instanced(card(1, 1, true), mat, bushes, () => tint.setHSL(0.15, 0.1, 0.55 + r() * 0.4));
      this.group.add(im);
      this.noAO.push(im);
    }

    const far = kit.cards.get('trees');
    if (far) {
      const trees: THREE.Matrix4[] = [];
      for (const [z0, z1, gap] of lush >= 1 ? [[-14, -20, 5.5], [-24, -40, 5]] as const : [[-17, -34, 13]] as const) {
        for (let x = minX - 20; x < maxX + 20; x += gap * (0.6 + r() * 0.8) / k) {
          const s = 9 + r() * 6;
          q.identity();
          const land = landAt(level, x, 1.2);
          if (land === null) continue;
          trees.push(new THREE.Matrix4().compose(new THREE.Vector3(x, land - 0.4, z0 + (z1 - z0) * r()), q, new THREE.Vector3(r() < 0.5 ? -s : s, s * (0.9 + r() * 0.25), s)));
        }
      }
      const mat = foliageMaterial({ map: far, color: new THREE.Color(1, 1, 1), tiles: [2, 1], time: this.grassTime, sway: 0.03, light: 'flat' });
      this.leafMats.push(mat);
      const im = instanced(card(1, 1.375), mat, trees, () => tint.setHSL(0.15, 0.08, 0.6 + r() * 0.35));
      this.group.add(im);
      this.noAO.push(im);
    }
  }

  private buildTreeLayer(level: LevelDef, minX: number, maxX: number, zNear: number, zFar: number, spacing: number, scale: number, seed: number, density: number) {
    const r = rng(seed);
    const positions: THREE.Vector3[] = [];
    for (let x = minX; x < maxX; x += spacing * (0.7 + r() * 0.6) / Math.max(0.35, density)) {
      const land = landAt(level, x, 1.2 * scale), z = zNear + (zFar - zNear) * r();
      if (land !== null) positions.push(new THREE.Vector3(x, land, z));
    }
    const trunkGeo = trunkGeometry(this.canopyDetail >= 2 ? 14 : 8);
    const trunks = new THREE.InstancedMesh(trunkGeo, this.M.bark, positions.length);
    const canopyGeo = canopyGeometry(this.canopyDetail, seed);
    const canopies = new THREE.InstancedMesh(canopyGeo, this.canopyMat, positions.length * 3);
    const canopiesLight = new THREE.InstancedMesh(canopyGeo, this.canopyLightMat, positions.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    positions.forEach((p, i) => {
      const h = (9 + r() * 9) * scale;
      const girth = (1 + r() * 0.6) * scale;
      s.set(girth, h, girth);
      q.setFromEuler(new THREE.Euler(0, r() * 6, (r() - 0.5) * 0.06));
      m.compose(new THREE.Vector3(p.x, p.y - 1, p.z), q, s);
      trunks.setMatrixAt(i, m);
      for (let k = 0; k < 3; k++) {
        const cs = (3 + r() * 2.5) * scale;
        q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
        m.compose(new THREE.Vector3(p.x + (r() - 0.5) * 4 * scale, p.y + h - 1 + (r() - 0.3) * 3 * scale, p.z + (r() - 0.5) * 2), q, s.set(cs, cs * 0.75, cs));
        canopies.setMatrixAt(i * 3 + k, m);
      }
      const cs = (2 + r() * 1.5) * scale;
      m.compose(new THREE.Vector3(p.x + (r() - 0.5) * 2, p.y + h + 1.5 * scale, p.z + 1), q, s.set(cs, cs * 0.7, cs));
      canopiesLight.setMatrixAt(i, m);
    });
    // slight per-instance tint so no two trees read identical
    const tint = new THREE.Color();
    for (let i = 0; i < canopies.count; i++) canopies.setColorAt(i, tint.setHSL(0, 0, 0.8 + r() * 0.35));
    for (let i = 0; i < trunks.count; i++) trunks.setColorAt(i, tint.setHSL(0.08, 0.1, 0.75 + r() * 0.3));
    for (const im of [trunks, canopies, canopiesLight]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.receiveShadow = false;
      im.castShadow = false;
      this.group.add(im);
    }
  }

  private buildForegroundFerns(level: LevelDef, density: number) {
    const r = rng(77);
    // fern: 7 arched fronds radiating from a crown
    const fronds: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) {
      const f = new THREE.PlaneGeometry(0.22, 0.95, 1, 5);
      f.translate(0, 0.475, 0);
      const fp = f.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) {
        const y = fp.getY(i);
        fp.setX(i, fp.getX(i) * (1 - y * 0.85)); // taper to the tip
        fp.setZ(i, y * y * 0.55); // arch outward
      }
      f.rotateX(-0.35);
      f.rotateY((k / 7) * Math.PI * 2 + k * 0.3);
      fronds.push(f);
    }
    const fernGeo = mergeGeometries(fronds)!;
    fernGeo.computeVertexNormals();
    const spots: THREE.Vector3[] = [];
    for (const b of level.blocks) {
      if (b.style !== 'ground' && b.style !== 'stone') continue;
      const top = b.y + b.h / 2;
      for (let x = b.x - b.w / 2 + 1; x < b.x + b.w / 2 - 1; x += (2.2 + r() * 3) / Math.max(0.4, density)) {
        spots.push(new THREE.Vector3(x, top, 2.8 + r() * 1.2));
        if (r() > 0.4) spots.push(new THREE.Vector3(x + r(), top, -2.6 - r() * 1.5));
      }
    }
    const ferns = new THREE.InstancedMesh(fernGeo, this.fernMat, spots.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    spots.forEach((p, i) => {
      const s = 0.5 + r() * 0.7;
      q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5));
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(s * 1.3, s, s * 1.3));
      ferns.setMatrixAt(i, m);
    });
    ferns.instanceMatrix.needsUpdate = true;
    this.group.add(ferns);
  }

  /** Instanced, wind-animated grass blades on every terrain top (one draw call). */
  private buildGrass(level: LevelDef, perM2: number) {
    const r = rng(404);
    const blade = new THREE.PlaneGeometry(0.07, 1, 1, 4);
    blade.translate(0, 0.5, 0);
    const bp = blade.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i);
      bp.setX(i, bp.getX(i) * (1 - y * 0.9));
      bp.setZ(i, y * y * 0.12); // natural droop
    }
    // Up-facing normals: blades shade like the turf they grow from (no dark backfaces).
    const bn = blade.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < bn.count; i++) bn.setXYZ(i, 0, 0.92, 0.38);

    const spots: { x: number; y: number; z: number; h: number }[] = [];
    for (const b of level.blocks) {
      if ((b.style !== 'ground' && b.style !== 'stone') || b.presence) continue;
      const top = b.y + b.h / 2;
      const area = b.w * 13;
      const n = Math.floor(area * perM2);
      for (let i = 0; i < n; i++) {
        const x = b.x - b.w / 2 + 0.1 + r() * (b.w - 0.2);
        const z = 4.3 - r() * 13;
        // keep the play lane readable: short grass where Aaron walks
        const lane = Math.abs(z) < 0.9 ? 0.35 : z > 2.2 ? 0.55 : 1; // short in the play lane and right in front of the lens
        const h = (0.22 + r() * 0.45) * lane * (b.style === 'stone' ? 0.8 : 1);
        spots.push({ x, y: top - 0.02, z, h });
      }
    }
    if (!spots.length) return;
    this.grassMat = new THREE.MeshStandardMaterial({ color: this.looks.present.foliageLight, roughness: 0.75, side: THREE.DoubleSide, forceSinglePass: true });
    const timeU = this.grassTime;
    this.grassMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = timeU;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying float vH;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vH = position.y;
          vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.6 + wp.x * 0.55 + wp.z * 0.35) * 0.16 + sin(uTime * 3.3 + wp.x * 1.9) * 0.05;
          transformed.x += sway * position.y * position.y;
          transformed.z += sway * 0.4 * position.y * position.y;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.32, 1.15, vH);')
        // both sides of a blade share the turf-like normal (no black backfaces)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    const grass = new THREE.InstancedMesh(blade, this.grassMat, spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    spots.forEach((s, i) => {
      e.set((r() - 0.5) * 0.35, r() * Math.PI * 2, (r() - 0.5) * 0.35);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(1 + r() * 0.6, s.h, 1));
      grass.setMatrixAt(i, m);
      grass.setColorAt(i, c.setHSL(0.2 + (r() - 0.5) * 0.1, 0.22 + r() * 0.25, 0.48 + r() * 0.25));
    });
    grass.instanceMatrix.needsUpdate = true;
    grass.instanceColor!.needsUpdate = true;
    grass.receiveShadow = true;
    grass.castShadow = false;
    grass.frustumCulled = false;
    this.group.add(grass);
    this.noAO.push(grass);
  }

  /**
   * Image-based lighting: pre-filter the sky for each era with PMREM so metal,
   * stone and foliage pick up physically plausible ambient + reflections.
   */
  buildEnvironment(renderer: THREE.WebGLRenderer): void {
    if (!this.useEnv) return;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const skyClone = new THREE.Mesh(this.sky.geometry, this.skyMat);
    envScene.add(skyClone);
    // dark forest floor so the lower hemisphere doesn't light things from below
    const floor = new THREE.Mesh(new THREE.CircleGeometry(300, 24), new THREE.MeshBasicMaterial({ color: this.theme.floorColor }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2;
    envScene.add(floor);
    const bake = (era: 'present' | 'past') => {
      const L = this.looks[era];
      this.skyUniforms.top.value.copy(L.skyTop);
      this.skyUniforms.horizon.value.copy(L.skyHorizon);
      (floor.material as THREE.MeshBasicMaterial).color.copy(L.hemiGround).multiplyScalar(0.6);
      return pmrem.fromScene(envScene, 0.02, 0.1, 1000).texture;
    };
    this.envMaps = { present: bake('present'), past: bake('past') };
    this.envBlend = new EnvBlend(renderer, this.envMaps.present as THREE.CubeTexture, this.envMaps.past as THREE.CubeTexture);
    pmrem.dispose();
    this.setEraBlend(this.eraBlend);
  }

  private buildFarSilhouettes(minX: number, maxX: number) {
    // Distant Chronari towers & mountains fading into fog — hints at the wider world.
    const r = rng(5);
    const mat = new THREE.MeshBasicMaterial({ color: 0x4a7a78, fog: true });
    for (let x = minX; x < maxX; x += 22 + r() * 18) {
      const h = 18 + r() * 22;
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(14 + r() * 10, h, 9, 3), mat);
      mtn.position.set(x, h / 2 - 4, -70 - r() * 15);
      this.group.add(mtn);
    }
    const towerMat = new THREE.MeshBasicMaterial({ color: 0x5f8f8a, fog: true });
    for (const tx of [minX + 40, (minX + maxX) / 2 + 10, maxX - 30]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 34, 6), towerMat);
      tower.position.set(tx, 13, -58);
      this.group.add(tower);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.3, 4, 16), new THREE.MeshBasicMaterial({ color: 0x5fe8ff, fog: true }));
      ring.position.set(tx, 31, -58);
      this.group.add(ring);
    }
  }

  /**
   * Crystal Canyons, instanced: rock spires and crystal clusters behind the play lane,
   * and small crystals along the front edge of the ground.
   */
  private buildCrystalField(level: LevelDef, minX: number, maxX: number, density: number) {
    const r = rng(31);
    const k = Math.max(0.4, density);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const lists = { spire: [] as THREE.Matrix4[], big: [] as THREE.Matrix4[], small: [] as THREE.Matrix4[], rock: [] as THREE.Matrix4[], teeth: [] as THREE.Matrix4[], drift: [] as THREE.Matrix4[] };
    const cave = this.theme.scenery === 'caves', snow = this.snowy;
    const put = (list: THREE.Matrix4[], x: number, y: number, z: number, lean: number, sx: number, sy: number) => {
      q.setFromEuler(e.set((r() - 0.5) * lean, r() * 6, (r() - 0.5) * lean));
      list.push(m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sx)).clone());
    };
    for (let x = minX; x < maxX; x += (6 + r() * 6) / k) {
      const h = 6 + r() * 9;
      const land = landAt(level, x, 1.5) ?? RAVINE, tall = h + (land === RAVINE ? 9 : 0);
      const z = -12 - r() * 8, wide = 1.4 + r() * 1.3;
      put(lists.spire, x, land + tall / 2 - 1.5, z, 0.14, wide, tall);
      if (snow && land > RAVINE) put(lists.drift, x, land - 0.1, z, 0, wide * 1.75, 1.5); // blown up against its foot
    }
    // a cave has a roof: stone teeth hang from above the picture, in two rows
    if (cave) for (const [z0, gap, size] of [[-6, 2.6, 0.55], [-12, 3.4, 1.1]] as const) {
      for (let x = minX; x < maxX; x += gap * (0.5 + r()) / k) {
        const h = (2.5 + r() * 5) * (size > 1 ? 1.5 : 1);
        q.setFromEuler(e.set(Math.PI + (r() - 0.5) * 0.1, r() * 6, (r() - 0.5) * 0.1));
        lists.teeth.push(m.compose(new THREE.Vector3(x, 14.5 - h / 2, z0 - r() * 3), q, new THREE.Vector3(size * (0.6 + r() * 0.8), h, size * (0.6 + r() * 0.8))).clone());
      }
    }
    for (let x = minX; x < maxX; x += (snow ? 22 + r() * 20 : cave ? 9 + r() * 9 : 5 + r() * 5) / k) {
      const z = -5.5 - r() * 5, land = landAt(level, x, 1.6);
      if (land !== null) for (let n = 0; n < 4; n++) {
        const h = 1 + r() * 2.8;
        put(lists.big, x + (r() - 0.5) * 1.8, land + h / 2 - 0.3, z + (r() - 0.5), 0.7, 0.26 + r() * 0.3, h);
      }
    }
    if (!cave) for (let x = minX; x < maxX; x += (7 + r() * 8) / k) {
      // boulders lie where they fell
      const s = 0.6 + r() * 1.3, land = landAt(level, x, s);
      if (land !== null) put(lists.rock, x, land + s * 0.35, -6 - r() * 8, 0.6, s, s * (0.7 + r() * 0.4));
    }
    for (const b of level.blocks) {
      if (b.style !== 'ground') continue;
      for (let x = b.x - b.w / 2 + 0.8; x < b.x + b.w / 2 - 0.8; x += (1.8 + r() * 3.4) * (snow ? 4 : 1) / k) {
        const h = 0.2 + r() * 0.45;
        put(lists.small, x, b.y + b.h / 2 + h / 2 - 0.05, r() > 0.45 ? 2.9 + r() * 1.1 : -2.6 - r() * 1.4, 0.8, 0.08 + r() * 0.09, h);
      }
    }
    // grown like quartz: a six-sided column, a little uneven, with a cut point
    const crystal = mergeGeometries([new THREE.CylinderGeometry(0.62, 0.8, 0.74, 6, 1, true).translate(0, -0.13, 0), new THREE.CylinderGeometry(0.06, 0.62, 0.26, 6, 1).translate(0.02, 0.37, 0)])!;
    const add = (list: THREE.Matrix4[], geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      im.count = list.length;
      list.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      im.frustumCulled = false;
      this.group.add(im);
    };
    // the crystals glow in their own colour; both follow the age (see setEraBlend)
    for (const mat of [this.canopyMat, this.canopyLightMat]) {
      mat.map = mat.normalMap = mat.roughnessMap = null;
      mat.flatShading = true;
      mat.roughness = 0.2;
      if (this.kit?.fine) quartz(mat);
    }
    if (snow) {
      // jagged crags; snow lies on their upper part, a little outside the rock
      const crag = (from: number, to: number, out: number) => {
        const at = (h: number) => 0.06 + 0.94 * Math.max(0, 1 - h) ** 1.25;
        const g = new THREE.CylinderGeometry(at(to) * out, at(from) * out, to - from, 9, 4).translate(0, (from + to) / 2 - 0.5, 0);
        const p = g.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const h = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i));
          const f = 1 + 0.2 * Math.sin(a * 3 + h * 9) + 0.12 * Math.sin(a * 5 - h * 17);
          // the lower edge of the snow is ragged
          const drop = from > 0 && h < from + 0.02 ? 0.09 * Math.sin(a * 4 + 1) + 0.05 * Math.sin(a * 7) : 0;
          p.setXYZ(i, p.getX(i) * f, p.getY(i) + drop, p.getZ(i) * f);
        }
        g.computeVertexNormals();
        return g;
      };
      add(lists.spire, crag(0, 1, 1), this.M.rock);
      add(lists.spire, crag(0.58, 1.01, 1.14), this.M.grass);
      add(lists.drift, new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), this.M.grass);
    } else add(lists.spire, this.kit ? rockSpire(5) : new THREE.CylinderGeometry(0.16, 1, 1, 7, 3), this.M.rock);
    if (cave) add(lists.teeth, this.kit ? rockSpire(19) : new THREE.CylinderGeometry(0.05, 1, 1, 7, 3), this.M.rockDark);
    add(lists.big, crystal, this.canopyMat);
    add(lists.small, crystal, this.canopyLightMat);
    const boulder = this.kit?.model('rock2');
    if (boulder) add(lists.rock, boulder.geo.clone().translate(0, -0.88, 0), boulder.mat);
    else add(lists.rock, new THREE.DodecahedronGeometry(1, 0), this.M.rock);
  }

  /**
   * Abandoned City: a row of ruined house fronts behind the street, built from one storey
   * module (so the stone is never stretched), with great bronze gears between them.
   */
  private buildCity(level: LevelDef, minX: number, maxX: number, density: number) {
    const r = rng(47);
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d) * 0.4, uv.getY(i) * h * 0.4);
      return g;
    };
    // one storey, 5 wide and 3.2 high: piers and lintels around two deep windows
    const storey = mergeGeometries([
      box(5, 3.2, 1.6, 0, 1.6, -1.1),
      ...[-2.2, 0, 2.2].map((x) => box(0.7, 3.2, 0.7, x, 1.6, 0)),
      box(5.3, 0.4, 0.95, 0, 0.2, 0), box(5.1, 0.45, 0.8, 0, 2.95, 0),
    ])!;
    const cornice = mergeGeometries([box(5.7, 0.35, 2.6, 0, 0.17, -0.6), box(5.2, 0.3, 2.3, 0, 0.5, -0.6)])!;
    const panes = mergeGeometries([-1.1, 1.1].map((x) => new THREE.PlaneGeometry(1.35, 1.9).translate(x, 1.55, -0.28)))!;
    const lists = { storey: [] as THREE.Matrix4[], roof: [] as THREE.Matrix4[], panes: [] as THREE.Matrix4[], ivy: [] as THREE.Matrix4[] };
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const put = (list: THREE.Matrix4[], x: number, y: number, z: number, s = 1) => list.push(m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)).clone());
    for (let x = minX; x < maxX; x += (6.2 + r() * 4.5) / Math.max(0.6, density)) {
      const z = -8 - r() * 4;
      const floors = 1 + Math.floor(r() * 3.2);
      // over a chasm the houses go on down to its bottom
      const land = landAt(level, x, 2.7), base = Math.max(land ?? 0, -1), cellar = land !== null && land > RAVINE ? 0 : -Math.ceil((base - RAVINE) / 3.2);
      const broken = r() < 0.4;
      q.identity();
      for (let f = cellar; f < floors; f++) {
        put(lists.storey, x, base + f * 3.2 - 1.2, z);
        put(lists.panes, x, base + f * 3.2 - 1.2, z);
      }
      if (!broken) put(lists.roof, x, base + floors * 3.2 - 1.2, z);
      // ivy: small clumps hanging down the wall in strands
      for (let strand = 0; strand < 3; strand++) {
        const sx = x + (r() - 0.5) * 5;
        const len = 2 + Math.floor(r() * 4);
        for (let n = 0; n < len; n++) {
          q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3));
          put(lists.ivy, sx + (r() - 0.5) * 0.5, base + floors * 3.2 - 1 - n * 0.55, z + 0.32, 0.62 - n * 0.07 + r() * 0.15);
        }
      }
      if (r() < 0.42 && (landAt(level, x + 4.2, 1) ?? RAVINE) > RAVINE) {
        const s = 2.2 + r() * 1.8;
        const g = new THREE.Mesh(gearGeometry(), this.M.gold);
        g.position.set(x + 4.2, landAt(level, x + 4.2, 1)! + s * 0.55 - 0.4, z + 1.9);
        g.rotation.z = r() * 3;
        g.scale.setScalar(s);
        g.userData.dir = this.bigGears.length % 2 ? 1 : -1;
        this.bigGears.push(g);
        this.group.add(g);
      }
    }
    this.windowMat = new THREE.MeshBasicMaterial({ color: 0x15181c });
    const add = (list: THREE.Matrix4[], geo: THREE.BufferGeometry, mat: THREE.Material) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      im.count = list.length;
      list.forEach((mm, i) => im.setMatrixAt(i, mm));
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      this.group.add(im);
    };
    add(lists.storey, storey, this.M.ruin);
    add(lists.roof, cornice, this.M.ruin);
    add(lists.panes, panes, this.windowMat);
    const leaves = this.kit?.cards.get('leaves');
    if (leaves) {
      const mat = foliageMaterial({ map: leaves, color: new THREE.Color(1, 1, 1), tiles: [2, 2], time: this.grassTime, sway: 0.02, light: 'round' });
      this.leafMats.push(mat);
      const flat = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
      const cards = lists.ivy.map((mm) => {
        mm.decompose(flat, turn, size);
        q.setFromEuler(e.set(0, (r() - 0.5) * 0.7, r() * 6));
        return new THREE.Matrix4().compose(flat, q, size.multiplyScalar(2.3));
      });
      const ivy = instanced(card(1, 1, true), mat, cards);
      this.group.add(ivy);
      this.noAO.push(ivy);
    } else add(lists.ivy, canopyGeometry(Math.min(1, this.canopyDetail), 5), this.canopyMat);
  }

  /** Towards the sun in the coded sky; null when a painting hides it. */
  get sunInSky(): THREE.Vector3 | null { return this.sky.visible ? this.skyMat.uniforms.sunDir.value as THREE.Vector3 : null; }

  /** Once the paintings are up they hide the coded sky completely: stop working out its clouds. */
  settle(): void {
    if (this.backdrop?.complete) this.sky.visible = false;
    for (const o of this.group.children) if ((o as THREE.InstancedMesh).isInstancedMesh) freeze(o);
  }

  /** Every other tuft and leaf only (a struggling phone). */
  thinFoliage(): void {
    for (const o of this.noAO) if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).count = Math.ceil((o as THREE.InstancedMesh).count * 0.55);
  }

  /** Stop drawing the sun's shadows (a struggling phone). False when there were none to drop. */
  dropShadows(): boolean {
    if (!this.sun.castShadow) return false;
    this.sun.castShadow = false;
    return true;
  }

  /** Drowned Chronari colonnade behind the play lane (Sunken Ruins), instanced. */
  private buildColonnade(level: LevelDef, minX: number, maxX: number, density: number) {
    const r = rng(23);
    const shafts: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let x = minX; x < maxX; x += (4.2 + r() * 3.5) / Math.max(0.4, density)) {
      const z = -7 - r() * 5;
      const broken = r() < 0.45;
      const h = broken ? 2.5 + r() * 4 : 9 + r() * 5;
      q.setFromEuler(new THREE.Euler(0, r() * 3, broken ? (r() - 0.5) * 0.25 : 0));
      // columns stand on the ground, or on the lake bed
      const land = landAt(level, x, 0.8) ?? RAVINE, foot = Math.max(land, RAVINE) - 1.5, head = Math.max(land, 0) + h - 1.5;
      m.compose(new THREE.Vector3(x, (foot + head) / 2, z), q, new THREE.Vector3(1, head - foot, 1));
      shafts.push(m.clone());
      if (!broken) {
        m.compose(new THREE.Vector3(x, head + 0.1, z), q, new THREE.Vector3(1, 1, 1));
        caps.push(m.clone());
      }
    }
    const shaftGeo = new THREE.CylinderGeometry(0.55, 0.62, 1, 18, 1);
    if (this.kit) {
      // stone courses at their real size on a shaft some ten metres tall
      const uv = shaftGeo.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 5);
    }
    const capGeo = new THREE.BoxGeometry(1.7, 0.45, 1.7);
    const cols = new THREE.InstancedMesh(shaftGeo, this.M.ruin, shafts.length);
    shafts.forEach((mm, i) => cols.setMatrixAt(i, mm));
    const capMesh = new THREE.InstancedMesh(capGeo, this.M.ruin, Math.max(1, caps.length));
    caps.forEach((mm, i) => capMesh.setMatrixAt(i, mm));
    capMesh.count = caps.length;
    // lintels spanning some neighbouring intact columns
    for (const im of [cols, capMesh]) { im.instanceMatrix.needsUpdate = true; im.castShadow = false; this.group.add(im); }
  }

  /** Flood water (Sunken Ruins): fills the chasms in the Present, drains away in the Past. */
  private buildWater(level: LevelDef) {
    const w = this.theme.water!;
    let normalMap: THREE.Texture | undefined;
    if (typeof document !== 'undefined') {
      // tiny procedural ripple normal map (no download)
      const size = 128;
      const cv = document.createElement('canvas');
      cv.width = cv.height = size;
      const g = cv.getContext('2d')!;
      const img = g.createImageData(size, size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const a = (x / size) * Math.PI * 2, b = (y / size) * Math.PI * 2;
        const nx = Math.sin(a * 3 + Math.cos(b * 2) * 1.5) * 0.5 + Math.sin(a * 7 + b * 3) * 0.2;
        const ny = Math.cos(b * 4 + Math.sin(a * 2) * 1.2) * 0.5 + Math.cos(b * 9 - a * 2) * 0.2;
        const i = (y * size + x) * 4;
        img.data[i] = 128 + nx * 90; img.data[i + 1] = 128 + ny * 90; img.data[i + 2] = 255; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      normalMap = new THREE.CanvasTexture(cv);
      normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
      normalMap.repeat.set(40, 12);
      this.waterNormal = normalMap;
    }
    this.waterMat = new THREE.MeshStandardMaterial({
      color: w.color.present.clone(),
      roughness: 0.08,
      metalness: 0.35,
      transparent: true,
      opacity: 0.82,
      normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      depthWrite: false,
    });
    const width = level.bounds.maxX - level.bounds.minX + 160;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(width, 56), this.waterMat);
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set((level.bounds.minX + level.bounds.maxX) / 2, w.present, -20);
    this.water.renderOrder = 1;
    this.group.add(this.water);
    this.noAO.push(this.water);
  }

  private buildShafts(minX: number, maxX: number) {
    const r = rng(9);
    this.shaftMat = new THREE.MeshBasicMaterial({
      map: shaftTexture(),
      color: this.theme.shaftColor,
      transparent: true,
      opacity: this.looks.present.shaftOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, forceSinglePass: true,
      fog: false,
    });
    const geo = new THREE.PlaneGeometry(3, 22);
    geo.translate(0, -11, 0);
    for (let x = minX + 10; x < maxX; x += 9 + r() * 10) {
      const shaft = new THREE.Mesh(geo, this.shaftMat);
      shaft.position.set(x, 16, -3 - r() * 8);
      shaft.rotation.z = 0.42;
      shaft.scale.x = 0.6 + r() * 1.2;
      shaft.userData.phase = r() * 10;
      this.shafts.push(shaft);
      this.noAO.push(shaft);
      this.group.add(shaft);
    }
  }

  private buildParticles(count: number) {
    if (count <= 0) return;
    const r = rng(3);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 40;
      pos[i * 3 + 1] = r() * 9;
      pos[i * 3 + 2] = (r() - 0.5) * 12 - 1;
    }
    this.particleBase = pos.slice();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particleMat = new THREE.PointsMaterial({
      size: 0.16,
      map: radialTexture(),
      color: this.looks.present.particle,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(geo, this.particleMat);
    this.particles.frustumCulled = false;
    this.group.add(this.particles);
    this.noAO.push(this.particles);
  }

  /** 0 = Present look, 1 = Past look. Called every frame during a shift. */
  setEraBlend(t: number): void {
    this.eraBlend = t;
    const a = this.looks.present, b = this.looks.past;
    const c = this.tmpColor;
    this.skyUniforms.top.value.copy(a.skyTop).lerp(b.skyTop, t);
    this.skyUniforms.horizon.value.copy(a.skyHorizon).lerp(b.skyHorizon, t);
    this.fog.color.copy(a.fog).lerp(b.fog, t);
    (this.scene.background as THREE.Color).copy(this.fog.color);
    this.sun.color.copy(c.copy(a.sun).lerp(b.sun, t));
    this.sun.intensity = (a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t) * (this.kit?.fine && this.theme.scenery === 'trees' ? 1.4 : this.kit ? 1.35 : 1);
    this.hemi.color.copy(a.hemiSky).lerp(b.hemiSky, t);
    this.hemi.groundColor.copy(a.hemiGround).lerp(b.hemiGround, t);
    this.hemi.intensity = a.hemiIntensity + (b.hemiIntensity - a.hemiIntensity) * t;
    this.canopyMat.color.copy(a.foliage).lerp(b.foliage, t);
    this.canopyLightMat.color.copy(a.foliageLight).lerp(b.foliageLight, t);
    // the photographs carry the green; the age only warms and brightens them
    const warm = this.snowy ? c.setRGB(0.95 + 0.17 * t, 0.98 + 0.02 * t, 1.04 - 0.22 * t) : this.theme.scenery === 'colonnade' ? c.setRGB(0.8 + 0.3 * t, 0.98 + 0.06 * t, 1.02 - 0.2 * t) : c.setRGB(0.96 + 0.3 * t, 1 + 0.12 * t, 0.92 - 0.12 * t);
    for (const m of this.leafMats) m.color.copy(warm);
    for (const m of this.turfMats) m.color.copy(warm);
    if (this.particleMat) this.particleMat.color.copy(a.particle).lerp(b.particle, t);
    this.fernMat.color.copy(a.foliageLight).lerp(b.foliageLight, t);
    const inner = this.snowy ? 0.12 : this.stony ? 0.2 - 0.1 * t : 0.06; // crystals glow, leaves barely do
    this.canopyMat.emissive.copy(this.canopyMat.color).multiplyScalar(inner);
    this.canopyLightMat.emissive.copy(this.canopyLightMat.color).multiplyScalar(inner);
    if (this.grassMat) this.grassMat.color.copy(a.foliageLight).lerp(b.foliageLight, t).multiplyScalar(1.1);
    (this.skyMat.uniforms.sunColor.value as THREE.Color).copy(this.sun.color);
    if (this.water && this.theme.water && this.waterMat) {
      const w = this.theme.water;
      this.water.position.y = w.present + (w.past - w.present) * t;
      this.waterMat.color.copy(w.color.present).lerp(w.color.past, t);
    }
    this.windowMat?.color.setHex(0x15181c).lerp(this.tmpColor.setHex(0xffc56e), t);
    this.backdrop?.setEraBlend(t);
    this.backdrop?.setMistColor(this.fog.color);
    if (this.envMaps) {
      // one picture whose light turns gradually; changing the picture itself was a jump in the middle
      this.envBlend!.set(t);
      this.scene.environment = this.envBlend!.texture;
      this.scene.environmentIntensity = this.kit ? 0.8 : 0.55;
      this.hemi.intensity *= this.kit ? 0.7 : 0.45; // IBL now carries most of the ambient light
    }
  }

  update(time: number, focus: THREE.Vector3, camera?: THREE.Vector3): void {
    if (this.backdrop) this.backdrop.update(camera ?? focus);
    // shadow frustum follows the player so a small shadow map stays sharp
    // …and moves in whole shadow-map texels: moving by parts of one makes every shadow edge crawl while running
    // (a texel is as wide as the shadow camera sees across, and not the same up and down)
    const cam = this.sun.shadow.camera, size = this.sun.shadow.mapSize;
    const f = this.shadowFocus.set(focus.x, focus.y, 0);
    for (const [i, axis] of this.shadowAxes.entries()) {
      const texel = i === 0 ? (cam.right - cam.left) / size.x : (cam.top - cam.bottom) / size.y;
      const d = f.dot(axis);
      f.addScaledVector(axis, Math.round(d / texel) * texel - d);
    }
    this.sun.position.copy(f).add(this.sunFrom);
    this.sun.target.position.copy(f);

    this.grassTime.value = time;
    if (this.eraBlend > 0.01) for (const g of this.bigGears) g.rotation.z += g.userData.dir * 0.004 * this.eraBlend; // the works run in the Past
    if (this.waterNormal) this.waterNormal.offset.set(time * 0.012, time * 0.02);
    this.skyMat.uniforms.time.value = time;
    if (this.shaftMat) {
      const base = this.looks.present.shaftOpacity + (this.looks.past.shaftOpacity - this.looks.present.shaftOpacity) * this.eraBlend;
      this.shaftMat.opacity = base * (0.85 + Math.sin(time * 0.6) * 0.15);
    }
    if (this.particles && this.particleBase) {
      const p = this.particles.geometry.attributes.position as THREE.BufferAttribute;
      const arr = p.array as Float32Array;
      const n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const bx = this.particleBase[i * 3];
        // wrap particles around the camera focus so the field is infinite
        let x = bx + Math.sin(time * 0.3 + i) * 0.6 + time * 0.25;
        x = ((((x - focus.x + 20) % 40) + 40) % 40) + focus.x - 20;
        arr[i * 3] = x;
        arr[i * 3 + 1] = this.particleBase[i * 3 + 1] + (this.snowy ? 0 : Math.sin(time * 0.7 + i * 1.3) * 0.4 + focus.y * 0.3);
        // snow falls, each flake at its own pace
        if (this.snowy) arr[i * 3 + 1] = ((((this.particleBase[i * 3 + 1] - time * (0.5 + (i % 7) * 0.09)) % 11) + 11) % 11) + focus.y - 3;
        arr[i * 3 + 2] = this.particleBase[i * 3 + 2] + Math.cos(time * 0.5 + i) * 0.3;
      }
      p.needsUpdate = true;
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.scene.fog = null;
    this.scene.environment = null;
    if (this.envMaps) { this.envMaps.present.dispose(); this.envMaps.past.dispose(); this.envBlend?.dispose(); }
    this.backdrop?.dispose();
  }
}
