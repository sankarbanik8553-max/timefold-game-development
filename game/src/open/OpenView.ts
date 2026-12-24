import * as THREE from 'three';
import type { GraphicsPreset } from '../config/graphics';
import { AncientForest } from '../environments/AncientForest';
import { microDetail } from '../environments/microDetail';
import type { EraLook } from '../environments/themes';
import { card, crossed, foliageMaterial, instanced, type LeafMaterial } from '../environments/foliage';
import { gearGeometry } from '../environments/props';
import { bakeWorldUVs, mergeByMaterial, trunkGeometry } from '../environments/realism';
import { scenery, type ScanModel } from '../environments/scenery';
import type { LevelDef } from '../levels/LevelData';
import type { Fold, FoldTarget } from './fold';
import { bends, foldData } from './foldShader';
import {
  ARENA_PILLARS, BRIDGE_ISLE, CELL, COLUMN, FINDS, GARDEN, GATE, GOALS, HALF_SIZE, ISLES, PAVED, PLAZA_PILLARS, RIMS, ROCKS, SKY_LIGHTS, SOLIDS, TREES, UNDER_GOAL,
  clamp, groundAt, noise, pathMask, rnd, smooth, steepness, terrain, type V3, type World,
} from './land';
import { PLACES, type OpenSave } from './save';
import type { OpenSim } from './OpenSim';
import type { OpenStory } from './story';

/** The stub the shared sky, light and loading code needs. Its empty bounds keep level scenery out. */
export const OPEN_LEVEL: LevelDef = {
  id: 'open-place', number: 0, chapter: 0, preview: true, name: 'Open test place', environment: 'ancientForest',
  spawn: { x: 0, y: 1 }, bounds: { minX: 0, maxX: -60 }, blocks: [], triggers: [], decor: [], objectives: [], timeShift: true,
};

const CYAN = 0x4fe8ff, GOLD = 0xffcf7a;
const SKY_U = { top: 0x7f6bd0, mid: 0xd9b8ea, low: 0xffcf9a, fog: 0xcdb2e6 };
const UP = new THREE.Vector3(0, 1, 0);
const additive = (color: number, opacity: number, extra: Partial<THREE.MeshBasicMaterialParameters> = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

/** Light standing in the air: soft at its sides and towards the top. */
const shaft = (color: number, soft = 2) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: 0 }, soft: { value: soft } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec2 vUv; void main(){ vUv = uv; vec4 p = modelViewMatrix * vec4(position,1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 color; uniform float opacity; uniform float soft; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
    void main(){
      vec2 n = normalize(vN.xz + 1e-5), v = normalize(vV.xz + 1e-5);
      float side = pow(abs(dot(n, v)), soft), up = pow(1.0 - vUv.y, 1.3), near = 0.22 + 0.78 * smoothstep(3.0, 26.0, length(vV));
      gl_FragColor = vec4(color, opacity * 0.6 * side * up * near);
      #include <colorspace_fragment>
    }`,
});

/** What AncientForest keeps to itself; the open place borrows its sky, light and wind. */
interface Inner {
  grassTime: { value: number }; leafMats: LeafMaterial[]; turfMats: LeafMaterial[]; hemi: THREE.HemisphereLight; sky: THREE.Mesh;
  looks: Record<'present' | 'past', EraLook>; particles: THREE.Points | null; backdrop: { group: THREE.Object3D; mist: THREE.Object3D } | null;
}
interface Cell { mesh: THREE.InstancedMesh; x: number; z: number }

/** Half the width of the earth bank at a seam, metres, and its pieces. */
const BANK_W = 40, BANK_N = 120;
/** Towards the sun of the open place, and across and up as the sun sees it. */
const SUN = new THREE.Vector3(-0.62, 0.66, -0.55).normalize();
const SHADE_AXES = (() => { const a = new THREE.Vector3().crossVectors(THREE.Object3D.DEFAULT_UP, SUN).normalize(); return [a, new THREE.Vector3().crossVectors(SUN, a)]; })();

/** OPEN TEST PLACE: both worlds, drawn from `land.ts`. Existing materials, rocks, plants and sky; nothing new was generated. */
export class OpenView {
  readonly env: AncientForest;
  readonly land: Record<World, THREE.Group> = { aetheria: new THREE.Group(), underfold: new THREE.Group() };
  private inner: Inner;
  private grass: Cell[] = [];
  private grassFar = 40;
  readonly now = new THREE.Group();
  readonly then = new THREE.Group();
  private goalLights = new Map<string, { gem: THREE.MeshStandardMaterial; beam: THREE.ShaderMaterial; body: THREE.Object3D }>();
  private orbs = new Map<string, THREE.Mesh>();
  private finds = new Map<string, THREE.Mesh>();
  private lamps = new Map<string, THREE.MeshStandardMaterial>();
  private column!: THREE.Mesh;
  private columnMat!: THREE.ShaderMaterial;
  private gate: { root: Record<World, THREE.Group>; mat: Record<World, THREE.ShaderMaterial>; shot: THREE.WebGLRenderTarget; tear: THREE.Mesh[] } | null = null;
  private spin: THREE.Object3D[] = [];
  private skyU?: THREE.Mesh;
  private skyMat?: THREE.ShaderMaterial;
  private mark = new THREE.Group();
  private markMat = additive(CYAN, 0.9, { depthTest: false });
  private seam: THREE.Mesh;
  /** Bare earth where two folded places meet at different heights. */
  private bank: THREE.Mesh;
  private bankOf: Fold | null = null;
  private seamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { opacity: { value: 0 }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float opacity; uniform float time; varying vec2 vUv;
      void main(){ float s = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x), h = pow(1.0 - vUv.y, 2.2), w = 0.75 + 0.25 * sin(vUv.x * 46.0 + time * 2.0); gl_FragColor = vec4(0.3, 0.92, 1.0, opacity * 0.55 * s * h * w); }`,
  });
  private ivory: THREE.MeshStandardMaterial;
  private ivoryDark: THREE.MeshStandardMaterial;
  private goldU: THREE.MeshStandardMaterial;
  private ink = new THREE.LineBasicMaterial({ color: 0xa87526 });
  private world: World = 'aetheria';
  private blend = 0;
  private culled: { mesh: THREE.Object3D; s: THREE.Sphere }[] = [];
  private foldWas: Fold | null = null;
  private shadeAt = new THREE.Vector3();

  private live: ReturnType<OpenStory['build']> | null = null;

  constructor(readonly scene: THREE.Scene, private renderer: THREE.WebGLRenderer, private preset: GraphicsPreset, private story: OpenStory | null = null) {
    this.env = new AncientForest(scene, story?.level ?? OPEN_LEVEL, preset);
    this.inner = this.env as unknown as Inner;
    // out in the open there is real daylight: clear blue above, a pale warm haze far off
    const day = this.inner.looks;
    this.inner.looks = {
      present: { ...day.present, skyTop: new THREE.Color(0x2f6fae), skyHorizon: new THREE.Color(0xd3dfe0), fog: new THREE.Color(0xa9bcc0), sun: new THREE.Color(0xffe9c6), sunIntensity: 3.3, hemiSky: new THREE.Color(0xc4dcf4), hemiGround: new THREE.Color(0x4b4a35), hemiIntensity: 0.95 },
      past: day.past,
    };
    this.env.buildEnvironment(renderer);
    // the painting stands on one side only; here the coded sky is seen all around
    if (this.inner.backdrop) this.inner.backdrop.group.visible = this.inner.backdrop.mist.visible = false;
    for (const o of [...this.env.group.children]) if ((o as THREE.Mesh).isMesh && o !== this.inner.sky && o !== this.inner.backdrop?.group) o.visible = false;
    this.inner.sky.visible = true;
    // the light comes from the sun that is seen: shadows fall away from it, edges facing it shine
    this.env.sunInSky!.copy(SUN);
    const cam = this.env.sun.shadow.camera;
    cam.left = -20; cam.right = 20; cam.top = 20; cam.bottom = -20; cam.near = 1; cam.far = 90;
    cam.updateProjectionMatrix();

    const stone = scenery()?.surfaces.get('masonry');
    const maps = stone ? { normalMap: stone.normalMap } : {};
    this.ivory = new THREE.MeshStandardMaterial({ color: 0xfff3e6, roughness: 0.42, emissive: 0x7a5a88, emissiveIntensity: 0.42, ...maps });
    this.ivoryDark = new THREE.MeshStandardMaterial({ color: 0xc3a6e6, roughness: 0.5, emissive: 0x4a3080, emissiveIntensity: 0.4, ...maps });
    this.goldU = new THREE.MeshStandardMaterial({ color: 0xe2a63e, metalness: 0.75, roughness: 0.32, emissive: 0x6b3f08, emissiveIntensity: 0.4 });

    scene.add(this.land.aetheria, this.land.underfold);
    this.buildGround();
    this.buildTrees();
    this.buildPlants();
    if (story) { this.land.aetheria.add(this.still); this.live = story.build(this); }
    else { this.buildStone(); this.buildSky(); this.buildGoals(); this.buildUnderfold(); this.buildGate(); }
    this.buildFinds();
    this.land.aetheria.add(this.now, this.then);
    this.bake();

    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.35, 48).rotateX(-Math.PI / 2), this.markMat);
    const dot = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.3, 24).rotateX(-Math.PI / 2), this.markMat);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 5, 6, 1, true).translate(0, 2.5, 0), this.markMat);
    this.mark.add(ring, dot, post);
    this.mark.renderOrder = 5;
    this.mark.visible = false;
    scene.add(this.mark);
    this.seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.seamMat);
    this.seam.visible = false;
    scene.add(this.seam);
    this.bank = new THREE.Mesh(new THREE.PlaneGeometry(BANK_W * 2, 1, BANK_N, 1), new THREE.MeshStandardMaterial({ map: scenery()?.surfaces.get('soil')?.map ?? null, color: 0x8a7866, roughness: 1, side: THREE.DoubleSide }));
    this.bank.visible = this.bank.frustumCulled = false;
    scene.add(this.bank);
    this.setWorld('aetheria');
  }

  // ---------------------------------------------------------------- the ground
  private buildGround(): void {
    const M = this.env.M, kit = scenery();
    const n = Math.round((HALF_SIZE * 2) / CELL), size = 26;
    const mat = M.grass.clone() as THREE.MeshStandardMaterial;
    const grass = mat.color.clone(), soil = (M.dirt as THREE.MeshStandardMaterial).color, rock = (M.rock as THREE.MeshStandardMaterial).color;
    const soilMap = (M.dirt as THREE.MeshStandardMaterial).map, rockMap = (M.rock as THREE.MeshStandardMaterial).map, stoneMap = (M.ruin as THREE.MeshStandardMaterial).map;
    const scanned = Boolean(kit && mat.map && soilMap && rockMap && stoneMap);
    mat.flatShading = false;
    mat.side = THREE.DoubleSide; // folded up overhead, the land is seen from below
    if (scanned) {
      mat.color.set(0xffffff);
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { tSoil: { value: soilMap }, tRock: { value: rockMap }, tStone: { value: stoneMap }, cGrass: { value: grass }, cSoil: { value: soil }, cRock: { value: rock }, cStone: { value: (M.ruin as THREE.MeshStandardMaterial).color } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMix;\nvarying vec3 vMix;\nvarying vec3 vAt;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = aMix; vAt = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMix;\nvarying vec3 vAt;\nuniform sampler2D tSoil;\nuniform sampler2D tRock;\nuniform sampler2D tStone;\nuniform vec3 cGrass;\nuniform vec3 cSoil;\nuniform vec3 cRock;\nuniform vec3 cStone;')
          .replace('#include <map_fragment>', `
            // each layer is only read where it shows: a phone spends most of a frame on the ground
            vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv), cliffX = vec2(vAt.z * 0.24, vAt.y * 0.3), cliffZ = vec2(vAt.x * 0.24, vAt.y * 0.3), ax = dFdx(cliffX), ay = dFdy(cliffX), bx = dFdx(cliffZ), by = dFdy(cliffZ);
            vec3 face = cross(dFdx(vAt), dFdy(vAt));
            float side = smoothstep(0.35, 0.65, abs(face.x) / max(abs(face.x) + abs(face.z), 1e-9));
            vec3 ground;
            if (gl_FrontFacing) {
              float wall = smoothstep(0.3, 0.7, vMix.y);
              ground = vec3(0.0);
              if (wall < 1.0) {
                vec3 g = textureGrad(map, vMapUv, dx, dy).rgb;
                float patchy = textureLod(map, vMapUv.yx * 0.083 + 0.31, 2.0).g, ragged = (g.g - 0.42) * 0.9;
                float bare = smoothstep(0.35, 0.65, vMix.x + ragged), paved = smoothstep(0.35, 0.65, vMix.z + ragged);
                ground = g * cGrass * (0.62 + 0.86 * patchy);
                if (bare > 0.0) ground = mix(ground, textureGrad(tSoil, vMapUv, dx, dy).rgb * cSoil * 1.25, bare);
                if (paved > 0.0) ground = mix(ground, textureGrad(tStone, vMapUv * 0.8, dx * 0.8, dy * 0.8).rgb * cStone, paved);
              }
              if (wall > 0.0) {
                // the rock is laid on from the side it faces, so that it never smears
                vec3 stone = vec3(0.0);
                if (side > 0.0) stone += side * textureGrad(tRock, cliffX, ax, ay).rgb;
                if (side < 1.0) stone += (1.0 - side) * textureGrad(tRock, cliffZ, bx, by).rgb;
                ground = mix(ground, stone * cRock, wall);
              }
            } else ground = textureGrad(tRock, vMapUv * 0.55, dx * 0.55, dy * 0.55).rgb * cRock * 2.6 + textureGrad(tSoil, vMapUv * 0.4, dx * 0.4, dy * 0.4).rgb * cSoil * 1.4;
            diffuseColor.rgb *= ground;`);
      };
      mat.customProgramCacheKey = () => 'open-ground';
      microDetail(mat, { scale: 4, relief: 0.6, tone: 0.5, near: 5 });
    }
    const h = (i: number, j: number) => terrain(i * CELL - HALF_SIZE, j * CELL - HALF_SIZE);
    for (let cj = 0; cj < n; cj += size) for (let ci = 0; ci < n; ci += size) {
      const w = Math.min(size, n - ci), d = Math.min(size, n - cj);
      const pos: number[] = [], nor: number[] = [], uv: number[] = [], mix: number[] = [], idx: number[] = [];
      for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
        const gi = ci + i, gj = cj + j, x = gi * CELL - HALF_SIZE, z = gj * CELL - HALF_SIZE, y = h(gi, gj);
        const nx = h(Math.max(0, gi - 1), gj) - h(Math.min(n, gi + 1), gj), nz = h(gi, Math.max(0, gj - 1)) - h(gi, Math.min(n, gj + 1)), l = Math.hypot(nx, 2 * CELL, nz);
        pos.push(x, y, z); nor.push(nx / l, (2 * CELL) / l, nz / l); uv.push(x / 2, z / 2);
        const steep = Math.hypot(nx, nz) / (2 * CELL), stone = PAVED.reduce((m, p) => Math.max(m, smooth(p.r, p.r - 1.3, Math.hypot(x - p.x, z - p.z))), 0);
        mix.push(Math.max(pathMask(x, z), smooth(7, 3, Math.hypot(x - PLACES[0].x, z - PLACES[0].z)) * 0.8, smooth(-1, -9, y), stone * 0), smooth(0.75, 1.3, steep), stone * (0.45 + noise(x * 0.8, z * 0.8) * 0.7));
      }
      for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1; idx.push(a, c, b, c, c + 1, b); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('aMix', new THREE.Float32BufferAttribute(mix, 3));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      this.land.aetheria.add(m);
    }
  }

  // ---------------------------------------------------------------- what grows
  /** Cut a long list into squares, so that only those in view are drawn. */
  private squares(geo: THREE.BufferGeometry, mat: THREE.Material, list: readonly THREE.Matrix4[], size: number, tint?: () => THREE.Color, add = this.land.aetheria as THREE.Object3D): Cell[] {
    const by = new Map<string, THREE.Matrix4[]>();
    for (const m of list) {
      const k = `${Math.floor(m.elements[12] / size)},${Math.floor(m.elements[14] / size)}`;
      if (!by.has(k)) by.set(k, []);
      by.get(k)!.push(m);
    }
    return [...by].map(([k, ms]) => {
      const mesh = instanced(geo, mat, ms, tint);
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      add.add(mesh);
      const [i, j] = k.split(',').map(Number);
      return { mesh, x: (i + 0.5) * size, z: (j + 0.5) * size };
    });
  }

  private leaf(map: THREE.Texture, tiles: [number, number], sway: number, light: 'round' | 'turf' | 'flat', list: LeafMaterial[], rootShade = 0): LeafMaterial {
    const m = foliageMaterial({ map, color: new THREE.Color(1, 1, 1), tiles, time: this.inner.grassTime, sway, light, rootShade });
    list.push(m);
    return m;
  }

  private buildTrees(): void {
    const M = this.env.M, kit = scenery(), r = rnd(12), q = new THREE.Quaternion(), e = new THREE.Euler();
    const trunks: THREE.Matrix4[] = [], limbs: THREE.Matrix4[] = [], boughs: THREE.Matrix4[] = [];
    const put = (l: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => l.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    const full = this.preset.foliageDensity >= 0.7;
    for (const t of TREES) {
      const h = (8.5 + r() * 4) * t.size, girth = 0.6 * t.size;
      q.setFromEuler(e.set((r() - 0.5) * 0.08, t.turn, (r() - 0.5) * 0.08));
      put(trunks, t.x, t.y - 0.6, t.z, girth, h + 1.6, girth);
      const n = full ? 7 : 5;
      for (let k = 0; k < n; k++) {
        const a = t.turn + k * 2.4, y = t.y + h * (0.45 + (0.5 * k) / n), len = (2 + r() * 1.3) * t.size, lean = 0.9 + r() * 0.3;
        // a limb grows out and up; the leaves sit on its end
        const dir = new THREE.Vector3(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean));
        q.setFromUnitVectors(UP, dir);
        put(limbs, t.x, y, t.z, 0.13, len, 0.13);
        const ex = t.x + dir.x * len * 0.9, ey = y + dir.y * len * 0.9, ez = t.z + dir.z * len * 0.9;
        for (let c = 0; c < (full ? 4 : 3); c++) {
          const s = (2.9 + r() * 1.7) * t.size;
          q.setFromEuler(e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.8));
          put(boughs, ex + (r() - 0.5) * 2, ey + (r() - 0.4) * 1.5, ez + (r() - 0.5) * 2, s, s * 0.85, s);
        }
      }
      for (let c = 0; c < (full ? 6 : 4); c++) {
        const s = (3.3 + r() * 1.7) * t.size;
        q.setFromEuler(e.set((r() - 0.5) * 0.7, r() * 6.28, (r() - 0.5) * 0.7));
        put(boughs, t.x + (r() - 0.5) * 2.8, t.y + h + r() * 2, t.z + (r() - 0.5) * 2.8, s, s * 0.8, s);
      }
    }
    const tint = new THREE.Color();
    for (const c of this.squares(trunkGeometry(9), M.bark, trunks, 40)) c.mesh.castShadow = true;
    this.squares(new THREE.CylinderGeometry(0.28, 1, 1, 6, 1, true).translate(0, 0.5, 0), M.bark, limbs, 40);
    const leaves = kit?.cards.get('leaves');
    const mat = leaves ? this.leaf(leaves, [2, 2], 0.09, 'round', this.inner.leafMats) : M.leaf;
    for (const c of this.squares(leaves ? card(1, 1, true) : new THREE.IcosahedronGeometry(0.5, 1), mat, boughs, 40, () => tint.setHSL(0.12, 0.08, 0.72 + r() * 0.28))) { c.mesh.castShadow = this.preset.shadowMapSize > 1024; this.env.noAO.push(c.mesh); }

    // the forest goes on over the hills: whole photographed trees, turned to the middle
    const far = kit?.cards.get('trees');
    if (!far) return;
    const ms: THREE.Matrix4[] = [];
    for (let ring = 0; ring < 3; ring++) {
      const R = 81 + ring * 6, n = Math.round((R * 6.28) / (full ? 4.2 : 6));
      for (let k = 0; k < n; k++) {
        const a = ((k + r() * 0.7) / n) * Math.PI * 2, rr = R + (r() - 0.5) * 4, x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = 8 + r() * 5;
        q.setFromAxisAngle(UP, Math.atan2(-x, -z) + (r() - 0.5) * 0.5);
        ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, terrain(x, z) - 0.8, z), q, new THREE.Vector3(r() < 0.5 ? -s : s, s * (0.9 + r() * 0.3), s)));
      }
    }
    for (const c of this.squares(card(1, 1.375), this.leaf(far, [2, 1], 0.03, 'flat', this.inner.leafMats), ms, 64, () => tint.setHSL(0.15, 0.08, 0.6 + r() * 0.35))) this.env.noAO.push(c.mesh);
  }

  private open(x: number, z: number): boolean {
    return Math.hypot(x, z) < 80 && pathMask(x, z) < 0.25 && PAVED.every((p) => Math.hypot(x - p.x, z - p.z) > p.r - 0.2) && terrain(x, z) > -1.5 && steepness(x, z) < 0.85;
  }

  private buildPlants(): void {
    const kit = scenery(), r = rnd(5), q = new THREE.Quaternion(), e = new THREE.Euler(), tint = new THREE.Color();
    const at = (x: number, z: number, s: number, sy = s, sink = 0) => { q.setFromEuler(e.set((r() - 0.5) * 0.12, r() * 6.28, (r() - 0.5) * 0.12)); return new THREE.Matrix4().compose(new THREE.Vector3(x, terrain(x, z) - sink, z), q, new THREE.Vector3(s, sy, s)); };
    const turf = kit?.cards.get('grass-cards');
    if (turf) {
      const list: THREE.Matrix4[] = [], want = Math.floor(9500 * Math.min(2.2, this.preset.grassPerM2));
      for (let i = 0; i < want; i++) {
        const x = (r() - 0.5) * 160, z = (r() - 0.5) * 160;
        if (!this.open(x, z)) continue;
        const s = 0.8 + r() * 0.6;
        list.push(at(x, z, s, s * (0.7 + r() * 0.6), 0.04));
      }
      this.grass = this.squares(crossed(1.05, 0.55), this.leaf(turf, [1, 2], 0.05, 'turf', this.inner.turfMats, 0.22), list, 16, () => tint.setHSL(0.17, 0.12, 0.6 + r() * 0.4));
      for (const c of this.grass) this.env.noAO.push(c.mesh);
    }
    if (!kit) return;
    const strew = (names: ScanModel[], count: number, lo: number, hi: number, sink: number) => {
      const lists = names.map(() => [] as THREE.Matrix4[]);
      for (let i = 0; i < count; i++) {
        const x = (r() - 0.5) * 156, z = (r() - 0.5) * 156;
        if (this.open(x, z)) { const s = lo + r() * (hi - lo); lists[i % names.length].push(at(x, z, s, s, sink)); }
      }
      names.forEach((n, i) => { const m = kit.model(n); if (m) this.grass.push(...this.squares(m.geo, m.mat, lists[i], 32)); });
    };
    const k = this.preset.foliageDensity;
    strew(['fern0', 'fern1', 'fern2'], Math.floor(420 * k), 0.9, 1.6, 0.03);
    strew(['flower0', 'flower1', 'weed0', 'weed1'], Math.floor(520 * k), 0.8, 1.4, 0.02);
    strew(['stone0', 'stone1', 'stone2'], Math.floor(240 * k), 0.6, 1.5, 0.05);
    // the rocks one can bump into, and the broken faces of the cliffs
    const rocks: Record<number, THREE.Matrix4[]> = { 0: [], 1: [], 2: [], 3: [] };
    const rock = (kind: number, x: number, y: number, z: number, size: number, turn: number, tall = 1) => {
      const m = kit.model(`rock${kind}` as ScanModel);
      if (!m) return;
      const s = size / span(m.geo);
      q.setFromEuler(e.set(0, turn, 0));
      rocks[kind].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * tall, s)));
    };
    for (const p of ROCKS) rock(p.kind, p.x, p.y - 0.15, p.z, p.size, p.turn);
    RIMS.forEach(([x, z, size, up], i) => rock(i % 4, x, up, z, size, i * 1.9, 0.8));
    if (!this.story) {
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28 + r() * 0.2, R = GARDEN.r + 1.7 + r() * 0.8, x = GARDEN.x + Math.cos(a) * R, z = GARDEN.z + Math.sin(a) * R; rock(i % 4, x, terrain(x + Math.cos(a), z + Math.sin(a)) - 0.7 + r() * 1.6, z, 2.4 + r() * 1.7, r() * 6, 1.4); }
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.28 + r() * 0.1, R = i % 2 ? BRIDGE_ISLE.r + 2 : BRIDGE_ISLE.moat - 1.2, x = BRIDGE_ISLE.x + Math.cos(a) * R, z = BRIDGE_ISLE.z + Math.sin(a) * R; if (Math.abs(z - BRIDGE_ISLE.z) > 3 || x < BRIDGE_ISLE.x) rock(i % 4, x, -4 - r() * 6, z, 4 + r() * 3, r() * 6, 1.3); }
    // the rims of the ravine, so that no edge is a ruler's line
    for (const [R, n, off] of [[BRIDGE_ISLE.moat, 64, 0.2], [BRIDGE_ISLE.r, 26, 0.1]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + r() * 0.07, x = BRIDGE_ISLE.x + Math.cos(a) * (R + off), z = BRIDGE_ISLE.z + Math.sin(a) * (R + off);
      if (Math.abs(z - BRIDGE_ISLE.z) < 3.4 && x > BRIDGE_ISLE.x || Math.hypot(x, z) > 84) continue;
      rock(i % 4, x, -1.5 - r() * 0.5, z, 2.8 + r() * 1.2, r() * 6, 0.8);
    }
    }
    for (const n of [0, 1, 2, 3]) { const m = kit.model(`rock${n}` as ScanModel); if (m && rocks[n].length) for (const c of this.squares(m.geo, m.mat, rocks[n], 48)) c.mesh.castShadow = true; }
  }

  // ---------------------------------------------------------------- stone
  box(g: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = turn; m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  }
  tube(g: THREE.Object3D, mat: THREE.Material, x: number, y0: number, z: number, r0: number, r1: number, h: number, sides = 14): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, sides, Math.max(1, Math.ceil(h / 2))), mat);
    m.position.set(x, y0 + h / 2, z); m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  }
  readonly still = new THREE.Group();

  pillar(x: number, z: number, r: number, h: number, whole: number): void {
    const M = this.env.M, y = terrain(x, z) - 0.4;
    this.box(this.still, M.ruinPast, x, y + 0.45, z, r * 2.5, 0.45, r * 2.5);
    this.tube(this.still, M.ruin, x, y + 0.5, z, r * 1.06, r * 0.94, h - 0.5);
    const cap = (g: THREE.Object3D, top: number) => { this.box(g, M.ruinPast, x, top + 0.15, z, r * 2.6, 0.34, r * 2.6); this.box(g, M.gold, x, top - 0.1, z, r * 2.15, 0.14, r * 2.15); };
    // a broken pillar is whole in the past
    if (h < whole) { this.tube(this.then, M.ruinPast, x, y + h, z, r * 0.94, r * 0.9, whole - h); cap(this.then, y + whole); } else cap(this.still, y + h);
  }

  /** One rock of the scanned set, of about `size` metres. */
  rock(g: THREE.Object3D, kind: number, x: number, y: number, z: number, size: number, turn: number): void {
    const m = scenery()?.model(`rock${kind % 4}` as ScanModel), o = m ? new THREE.Mesh(m.geo.clone(), m.mat) : new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), this.env.M.rock);
    o.scale.setScalar(m ? size / span(m.geo) : size); o.position.set(x, y, z); o.rotation.y = turn;
    o.castShadow = o.receiveShadow = true;
    o.userData.asIs = true;
    this.loose.push([g, o]);
  }
  /** The leaves of a single great tree. */
  crown(g: THREE.Object3D, x: number, y: number, z: number, wide: number): void {
    const leaves = scenery()?.cards.get('leaves'), r = rnd(Math.round(x * 7 + z)), q = new THREE.Quaternion(), e = new THREE.Euler(), ms: THREE.Matrix4[] = [];
    for (let k = 0; k < (this.preset.foliageDensity >= 0.7 ? 46 : 26); k++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * wide * 0.8, s = wide * (0.5 + r() * 0.3);
      q.setFromEuler(e.set((r() - 0.5) * 0.8, r() * 6.28, (r() - 0.5) * 0.8));
      ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * d, y + (r() - 0.35) * wide * 0.7, z + Math.sin(a) * d), q, new THREE.Vector3(s, s * 0.8, s)));
    }
    const root = new THREE.Group(), tint = new THREE.Color();
    for (const c of this.squares(leaves ? card(1, 1, true) : new THREE.IcosahedronGeometry(0.5, 1), leaves ? this.leaf(leaves, [2, 2], 0.09, 'round', this.inner.leafMats) : this.env.M.leaf, ms, 64, () => tint.setHSL(0.12, 0.08, 0.72 + r() * 0.28), root)) { c.mesh.castShadow = this.preset.shadowMapSize > 1024; this.env.noAO.push(c.mesh); }
    this.loose.push([g, root]);
  }
  /** Things kept out of the merging of plain stone. */
  private loose: [THREE.Object3D, THREE.Object3D][] = [];
  /** A tall beam of light; the returned function sets its colour and strength. */
  beam(x: number, y: number, z: number): (color: number, strength: number) => void {
    const mat = shaft(GOLD), m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.8, 40, 14, 1, true).translate(0, 20, 0), mat);
    m.position.set(x, y, z);
    this.land.aetheria.add(m);
    return (color, strength) => { (mat.uniforms.color.value as THREE.Color).setHex(color); mat.uniforms.opacity.value = strength; m.visible = strength > 0.01; };
  }

  private buildStone(): void {
    const M = this.env.M;
    this.land.aetheria.add(this.still);
    for (const [k, p] of PLAZA_PILLARS.entries()) this.pillar(p.x, p.z, 0.55, [5.8, 3.5, 5, 5.8, 2.6, 4.4][k], 5.8);
    for (const [k, p] of ARENA_PILLARS.entries()) this.pillar(p.x, p.z, 0.68, [5, 6, 3.6, 6, 4.6, 6, 3, 6, 5][k], 6);
    this.tube(this.still, M.ruinPast, 0, -0.5, 0, 3.3, 3.2, 0.82, 40);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.07, 6, 60).rotateX(Math.PI / 2), M.gold);
    rim.position.y = 0.33;
    this.still.add(rim);
    // the bridge: every slab of the rules, a worn parapet, and arches that reach into nothing
    const r = rnd(8);
    for (const s of SOLIDS) {
      if (s.look !== 'bridge') continue;
      const end = Math.abs(s.x + 18) < 1.3 || Math.abs(s.x + 31) < 1.3;
      for (let k = -1; k <= 1; k++) this.box(this.still, k ? M.ruin : M.ruinPast, s.x + (end ? (r() - 0.5) * 0.5 : 0), s.y1 - 0.3 - r() * 0.03, s.z + k * 1.12, 1.22, 0.6, 1.1);
      for (const k of [-1, 1]) if (!end || r() < 0.5) this.box(this.still, M.ruinPast, s.x, s.y1 + 0.24, s.z + k * 1.62, 1.2, 0.5, 0.28);
      this.box(this.still, M.ruin, s.x, s.y0 - 0.5 - Math.abs(s.x < -24 ? s.x + 36 : s.x + 13) * -0.12, s.z, 1.25, 0.9, 2.2);
    }
    for (const [x, k] of [[-13.4, 0], [-35.6, 1]] as const) for (const z of [-3.9, -0.1]) { this.tube(this.still, M.ruin, x, -1, z, 0.42, 0.36, k ? 3.6 : 3); this.box(this.still, M.gold, x, k ? 2.7 : 2.1, z, 0.9, 0.16, 0.9); }
    // the high garden: a low wall and beds; in the past the tree of light stands
    for (let k = 0; k < 10; k++) { const a = k * 0.628 + 0.2; this.box(this.still, M.ruin, GARDEN.x + Math.cos(a) * 6.6, GARDEN.top + 0.12, GARDEN.z + Math.sin(a) * 6.6, 0.5, 0.7, 2.4, -a); }
    const glow = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb340, emissiveIntensity: 0.9, flatShading: true });
    this.tube(this.then, M.bark, GARDEN.x + 2.4, GARDEN.top - 0.2, GARDEN.z - 2, 0.34, 0.14, 3.6, 7);
    for (let k = 0; k < 16; k++) { const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glow); l.position.set(GARDEN.x + 2.4 + Math.cos(k * 2.4) * (0.4 + k * 0.08), GARDEN.top + 3 + (k % 5) * 0.42, GARDEN.z - 2 + Math.sin(k * 2.4) * (0.4 + k * 0.08)); l.scale.set(1.2, 0.5, 0.9); this.then.add(l); }
    this.box(this.now, M.bark, GARDEN.x + 2.4, GARDEN.top + 0.3, GARDEN.z - 2, 0.6, 1, 0.6, 0.4);
    // a gateway into the ring of stones, facing the plaza
    for (const s of [-1, 1]) { this.box(this.still, M.ruin, s * 2.6, 1.9, -31.6, 0.9, 3.8, 0.9); this.box(this.still, M.gold, s * 2.6, 3.85, -31.6, 1.05, 0.14, 1.05); }
    this.box(this.then, M.ruinPast, 0, 4.2, -31.6, 6.6, 0.6, 1);
  }

  // ---------------------------------------------------------------- the sky over Aetheria
  private buildSky(): void {
    const M = this.env.M, r = rnd(31), kit = scenery();
    for (const i of ISLES) {
      const g = new THREE.Group();
      g.position.set(i.x, i.y, i.z);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(i.r, i.r * 0.97, 0.7, 26), M.grass);
      top.position.y = -0.35;
      const tuv = top.geometry.getAttribute('uv'); // turf at its real size
      for (let k = 0; k < tuv.count; k++) tuv.setXY(k, tuv.getX(k) * i.r * 0.7, tuv.getY(k) * i.r * 0.7);
      const pts = [[0.97, -0.6], [0.93, -1.5], [0.72, -2.8], [0.5, -4.6], [0.27, -6.6], [0.02, -8.6]].map(([x, y]) => new THREE.Vector2(x * i.r, y * (i.r / 6.5))).reverse();
      const under = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(v.x, v.y, 0))).getPoints(26).map((v) => new THREE.Vector2(Math.max(0.01, v.x), v.y)), 56), p = under.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), c = Math.cos(a), s = Math.sin(a), deep = Math.min(1, Math.max(0, (-0.7 - y) / 1.4));
        // broken rock: big buttresses, ledges and splinters hanging down
        const f = 1 + deep * ((noise(c * 2.2 + i.x, s * 2.2 + y * 0.12) - 0.5) * 0.75 + (noise(c * 6 + i.z, s * 6 + y * 0.9) - 0.5) * 0.42 + (noise(c * 15, s * 15 + y * 2.4) - 0.5) * 0.2);
        p.setXYZ(k, x * f, y - deep * (noise(c * 5 + 3, s * 5 + i.x) - 0.4) * 1.8, z * f);
      }
      const uv = under.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.max(3, Math.round(i.r * 1.1)), uv.getY(k) * i.r * 0.5);
      under.computeVertexNormals();
      g.add(top, new THREE.Mesh(under, M.rock));
      g.children.forEach((c) => { c.castShadow = c.receiveShadow = true; });
      this.land.aetheria.add(g);
      if (kit) for (let k = 0; k < 7; k++) {
        const a = r() * 6.28, d = i.r * (0.7 + r() * 0.22), m = kit.model((['fern0', 'fern1', 'flower0', 'rock1', 'weed0'] as const)[k % 5]);
        if (!m) continue;
        const o = new THREE.Mesh(m.geo, m.mat), s = k % 5 === 3 ? 1.6 / span(m.geo) : 1.2;
        o.scale.setScalar(s); o.position.set(i.x + Math.cos(a) * d, i.y - 0.03, i.z + Math.sin(a) * d); o.rotation.y = r() * 6;
        this.land.aetheria.add(o);
      }
    }
    this.columnMat = shaft(0xbff4ff, 1.4);
    this.column = new THREE.Mesh(new THREE.CylinderGeometry(COLUMN.r, COLUMN.r * 0.9, 34, 28, 1, true).translate(0, 17, 0), this.columnMat);
    this.land.aetheria.add(this.column);
    for (const l of SKY_LIGHTS) this.orbs.set(l.id, this.orb(this.land.aetheria, l, 0.55, GOLD));
  }

  orb(g: THREE.Object3D, at: V3, size: number, color: number): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, flatShading: true, roughness: 0.2 }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(size * 1.9, 16, 12), additive(color, 0.1));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 2.3, 0.05, 6, 40), this.env.M.gold);
    m.add(halo, ring);
    m.position.set(at.x, at.y, at.z);
    g.add(m);
    this.spin.push(m);
    return m;
  }

  // ---------------------------------------------------------------- goals, finds and waystones
  private buildGoals(): void {
    const M = this.env.M;
    const beam = new THREE.CylinderGeometry(0.5, 0.9, 46, 14, 1, true).translate(0, 23, 0);
    for (const g of GOALS) {
      const x = g.id === 'garden' ? g.x + 0.4 : g.x;
      this.tube(this.still, M.ruinPast, x, g.y - 0.3, g.z, 0.95, 0.8, 0.75, 8);
      this.tube(this.still, M.gold, x, g.y + 0.42, g.z, 0.62, 0.5, 0.18, 8);
      const gem = new THREE.MeshStandardMaterial({ color: 0x4a6470, roughness: 0.3, flatShading: true });
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), gem);
      body.scale.y = 1.5;
      body.position.set(x, g.y + 1.35, g.z);
      const mat = shaft(GOLD);
      const b = new THREE.Mesh(beam, mat);
      b.position.set(x, g.y + 1, g.z);
      this.land.aetheria.add(body, b);
      this.goalLights.set(g.id, { gem, beam: mat, body });
    }
  }

  /** Things to pick up, and the waystones. */
  private buildFinds(): void {
    const M = this.env.M;
    const shard = new THREE.OctahedronGeometry(0.22, 0);
    const cyan = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x22d3ee, emissiveIntensity: 0.7, roughness: 0.15, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffa62a, emissiveIntensity: 0.7, roughness: 0.15, flatShading: true });
    for (const f of FINDS) {
      const m = new THREE.Mesh(shard, f.hidden ? gold : cyan);
      m.scale.set(1, 1.5, 1).multiplyScalar(f.hidden ? 1.5 : 1);
      m.position.set(f.x, f.y, f.z);
      this.land[f.world].add(m);
      this.finds.set(f.id, m);
    }
    for (const p of PLACES) {
      // beside the place, never in the way
      const x = p.x - p.fz * 1.9, z = p.z + p.fx * 1.9, y = groundAt(p.world, x, z, p.y + 2), under = p.world === 'underfold';
      if (!Number.isFinite(y)) continue;
      const g = new THREE.Group();
      this.tube(g, under ? this.goldU : M.ruin, x, y - 0.1, z, 0.28, 0.17, 1.15, 6);
      const mat = new THREE.MeshStandardMaterial({ color: 0x4a6470, roughness: 0.4, flatShading: true });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), mat);
      gem.position.set(x, y + 1.45, z);
      g.add(gem);
      this.land[p.world].add(g);
      this.lamps.set(p.id, mat);
    }
  }

  // ---------------------------------------------------------------- the Underfold
  /** Futures that never happened: bright, unfinished, half drawing and half stone. */
  private buildUnderfold(): void {
    const land = this.land.underfold;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(SKY_U.top) }, mid: { value: new THREE.Color(SKY_U.mid) }, low: { value: new THREE.Color(SKY_U.low) }, time: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform float time; varying vec3 vP;
        float edge(vec2 p, float w){ vec2 g = abs(fract(p) - 0.5); return smoothstep(0.5 - w, 0.5, max(g.x, g.y)); }
        void main(){
          vec3 d = normalize(vP);
          vec3 c = d.y > 0.0 ? mix(mid, top, pow(clamp(d.y * 1.5, 0.0, 1.0), 0.7)) : mix(mid, low, clamp(-d.y * 3.0, 0.0, 1.0));
          vec2 q = vec2(atan(d.x, -d.z) * 3.0, d.y * 5.0);
          vec2 sk = vec2(q.x + q.y * 0.6, q.y - q.x * 0.45);
          float f = fract(sin(dot(floor(sk), vec2(12.9898, 78.233))) * 43758.5453);
          c *= 0.86 + 0.2 * f;
          c = mix(c, vec3(1.0, 0.74, 0.34), edge(sk, 0.012) * 0.75);
          c = mix(c, vec3(0.13, 0.58, 0.70), edge(sk * 3.0 + time * 0.004, 0.012) * 0.12);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.skyU = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), this.skyMat);
    this.skyU.renderOrder = -1;
    this.skyU.frustumCulled = false;
    land.add(this.skyU);
    this.env.noAO.push(this.skyU);
    const r = rnd(2024), still = new THREE.Group(), pos: number[] = [];
    land.add(still);
    const wire = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)).translate(x, y, z).getAttribute('position');
      for (let i = 0; i < e.count; i++) pos.push(e.getX(i), e.getY(i), e.getZ(i));
    };
    for (const s of SOLIDS) {
      if (s.world !== 'underfold') continue;
      const gap = 0.04, w = s.hx! * 2 - gap;
      this.box(still, r() < 0.85 ? this.ivory : this.ivoryDark, s.x, s.y1 - 0.25, s.z, w, 0.5, w);
      this.box(still, this.goldU, s.x, s.y1 - 0.56, s.z, w + 0.03, 0.1, w + 0.03);
      if (r() < 0.6) this.box(still, this.ivoryDark, s.x, s.y1 - 1.1 - r() * 1.6, s.z, w * 0.8, 1 + r() * 3, w * 0.8);
      if (r() < 0.5) wire(s.x, s.y1 - 4 - r() * 3, s.z, w, 3, w);
    }
    // a city that nobody finished, all around and overhead
    const box = new THREE.BoxGeometry(1, 1, 1), solid: THREE.Matrix4[] = [], dark: THREE.Matrix4[] = [], q = new THREE.Quaternion();
    for (let i = 0; i < 170; i++) {
      const a = r() * 6.28, d = 34 + r() * 72, x = Math.cos(a) * d, z = -148 + Math.sin(a) * d, w = 2 + r() * 4, h = 8 + r() * 26, hang = i % 3 === 0;
      if (z > -112 && Math.abs(x) < 26) continue; // the way back stays free
      const y = hang ? 112 - h / 2 : 26 + h / 2 + r() * 10;
      (r() < 0.55 ? solid : dark).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, w)));
      const up = 3 + r() * 8;
      wire(x, hang ? y - h / 2 - up / 2 : y + h / 2 + up / 2, z, w, up, w);
    }
    for (const [list, mat] of [[solid, this.ivory], [dark, this.ivoryDark]] as const) land.add(instanced(box, mat, list));
    land.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), this.ink));
    const gear = gearGeometry();
    for (const [x, y, z, s] of [[-34, 74, -178, 11], [36, 66, -186, 14], [14, 84, -206, 9]] as const) {
      const m = new THREE.Mesh(gear, this.goldU);
      m.scale.setScalar(s); m.position.set(x, y, z);
      m.userData.turn = 0.08;
      land.add(m);
      this.spin.push(m);
    }
    this.orbs.set('end', this.orb(land, UNDER_GOAL, 0.8, CYAN));
  }

  // ---------------------------------------------------------------- the gate
  private buildGate(): void {
    const shot = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    const root = {} as Record<World, THREE.Group>, mat = {} as Record<World, THREE.ShaderMaterial>, tear: THREE.Mesh[] = [];
    for (const w of ['aetheria', 'underfold'] as const) {
      const g = root[w] = new THREE.Group(), metal = w === 'aetheria' ? this.env.M.gold : this.goldU, R = GATE.r;
      g.position.set(GATE.x, GATE.y, GATE.z);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(R + 0.25, 0.32, 14, 80), metal), new THREE.Mesh(new THREE.TorusGeometry(R - 0.15, 0.09, 8, 80), metal));
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, t = this.box(g, metal, 0, 0, 0, i % 6 ? 0.2 : 0.4, i % 6 ? 0.5 : 1.2, 0.36);
        t.position.set(Math.cos(a) * (R + 0.65), Math.sin(a) * (R + 0.65), 0); t.rotation.z = a - Math.PI / 2;
      }
      mat[w] = new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, fog: false,
        uniforms: { map: { value: shot.texture }, time: { value: 0 }, open: { value: 0 }, live: { value: 0 }, tint: { value: new THREE.Color(w === 'aetheria' ? SKY_U.mid : 0xa8d8c4) } },
        vertexShader: 'varying vec2 vUv; varying vec4 vS; void main(){ vUv = uv; vS = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = vS; }',
        fragmentShader: `uniform sampler2D map; uniform float time; uniform float open; uniform float live; uniform vec3 tint; varying vec2 vUv; varying vec4 vS;
          float h(float n){ return fract(sin(n) * 43758.5453); }
          float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h(i), h(i+1.0), f); }
          void main(){
            vec2 p = vUv * 2.0 - 1.0;
            float r = length(p), a = atan(p.y, p.x) + 3.1416;
            float seam = n1(a * 4.0 + 20.0 + time * 0.2) * 0.6 + n1(a * 15.0 + 60.0 - time * 0.4) * 0.4;
            float lim = (0.84 + 0.13 * seam) * smoothstep(0.0, 1.0, open);
            if (open < 0.01) { // closed: a thin sheet with a crease of light
              float c = smoothstep(0.012, 0.0, abs(p.x)) + smoothstep(0.012, 0.0, abs(p.y - p.x)) * 0.6 + smoothstep(0.012, 0.0, abs(p.y + p.x)) * 0.6;
              if (r > 0.96) discard;
              gl_FragColor = vec4(vec3(0.3, 0.85, 1.0) * (0.35 + c), 0.16 + c * 0.6);
              return;
            }
            if (r > lim) discard;
            float e = smoothstep(lim - 0.1, lim, r);
            vec2 uv = vS.xy / vS.w * 0.5 + 0.5;
            vec3 c = mix(tint, texture2D(map, uv).rgb, live);
            c = mix(c, vec3(0.18, 1.2, 1.5), e * 0.9) + vec3(1.0) * smoothstep(lim - 0.02, lim, r) * 0.9;
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), mat[w]);
      g.add(disc);
      tear.push(disc);
      // corners of the torn sky, folded back like paper
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283 + 0.3, s = new THREE.Shape([new THREE.Vector2(-0.9, 0), new THREE.Vector2(0.9, 0), new THREE.Vector2(0.15, 2)]);
        const f = new THREE.Mesh(new THREE.ShapeGeometry(s), additive(CYAN, 0.32));
        f.position.set(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, w === 'aetheria' ? 0.1 : -0.1);
        f.rotation.set(0, 0, a - Math.PI / 2); f.rotateX(w === 'aetheria' ? 0.7 : -0.7);
        g.add(f);
      }
      this.land[w].add(g);
    }
    this.gate = { root, mat, shot, tear };
  }

  /** The picture of the other world, taken with the player's own camera: the gate is a window, not a painting. */
  lookThrough(camera: THREE.PerspectiveCamera, hide: THREE.Object3D[], open: boolean): boolean {
    const g = this.gate;
    if (!g) return false;
    const at = g.root[this.world].position, d = camera.position.distanceTo(at);
    const u = g.mat[this.world].uniforms;
    if (!open || d > 90 || !g.tear[0].visible) { u.live.value = 0; return false; }
    const v = at.clone().project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1 + 8 / d || Math.abs(v.y) > 1 + 8 / d) return false;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2()), f = d > 45 ? 0.3 : this.preset.postFX ? 0.6 : 0.42;
    const w = Math.max(16, Math.round((size.x * f) / 16) * 16), h = Math.max(16, Math.round((w * size.y) / size.x));
    if (g.shot.width !== w || g.shot.height !== h) g.shot.setSize(w, h);
    const seen = hide.map((o) => o.visible), here = this.world, shadows = this.renderer.shadowMap.autoUpdate;
    hide.forEach((o) => { o.visible = false; });
    this.renderer.shadowMap.autoUpdate = false;
    this.setWorld(here === 'aetheria' ? 'underfold' : 'aetheria');
    this.centre(camera.position);
    g.root[this.world].visible = false;
    this.renderer.setRenderTarget(g.shot);
    this.renderer.render(this.scene, camera);
    this.renderer.setRenderTarget(null);
    g.root[this.world].visible = true;
    this.setWorld(here);
    this.renderer.shadowMap.autoUpdate = shadows;
    hide.forEach((o, i) => { o.visible = seen[i]; });
    u.live.value = 1;
    return true;
  }

  // ---------------------------------------------------------------- finishing and every frame
  private bake(): void {
    const dressed = (m: THREE.Mesh) => Boolean((m.material as THREE.MeshStandardMaterial).normalMap);
    for (const g of [this.still, this.now, this.then, this.land.underfold.children.find((c) => c instanceof THREE.Group)]) if (g) { bakeWorldUVs(g, 2, dressed); mergeByMaterial(g as THREE.Group); }
    for (const [g, o] of this.loose) g.add(o);
    for (const w of ['aetheria', 'underfold'] as const) this.land[w].updateMatrixWorld(true);
    for (const w of ['aetheria', 'underfold'] as const) this.land[w].traverse((o) => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(bends); });
    // what can be cut out of view has to follow the land when it folds
    for (const w of ['aetheria', 'underfold'] as const) this.land[w].traverse((o) => {
      const m = o as THREE.Mesh;
      if (!(m.isMesh || (m as unknown as THREE.LineSegments).isLineSegments) || !m.frustumCulled) return;
      const im = m as THREE.InstancedMesh;
      if (im.isInstancedMesh && !im.boundingSphere) im.computeBoundingSphere();
      if (!im.isInstancedMesh && !m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const s = (im.isInstancedMesh ? im.boundingSphere! : m.geometry.boundingSphere!).clone().applyMatrix4(m.matrixWorld);
      this.culled.push({ mesh: m, s });
    });
  }

  /** While the land is folded, pieces are not where their boxes say: those are always drawn. */
  private uncut(f: Fold | null): void {
    if (f === this.foldWas) return;
    this.foldWas = f;
    for (const c of this.culled) c.mesh.frustumCulled = !f || f.s(c.s.center) + c.s.radius < f.a - 1;
  }

  setWorld(w: World): void {
    this.world = w;
    this.land.aetheria.visible = w === 'aetheria';
    this.land.underfold.visible = w === 'underfold';
    this.inner.sky.visible = w === 'aetheria';
    const fog = this.scene.fog as THREE.Fog, sun = this.env.sun, hemi = this.inner.hemi;
    if (w === 'aetheria') this.env.setEraBlend(this.blend);
    else {
      fog.color.set(SKY_U.fog);
      (this.scene.background as THREE.Color).set(SKY_U.fog);
      sun.color.set(0xffe2b8); sun.intensity = 2.3;
      hemi.color.set(0xd9c4ff); hemi.groundColor.set(0xe0c9b0); hemi.intensity = 0.95;
    }
    fog.near = w === 'aetheria' ? 34 : 45;
    fog.far = w === 'aetheria' ? 175 : 190;
  }
  get eraBlend(): number { return this.blend; }

  private centre(cam: THREE.Vector3): void {
    this.inner.sky.position.copy(cam);
    this.skyU?.position.copy(cam);
  }

  update(dt: number, time: number, o: { world: World; focus: THREE.Vector3; camera: THREE.Vector3; save: OpenSave; split: boolean; skyOpen: boolean; gateOpen: boolean; past: boolean; sight: number; aim: FoldTarget | null; fold: Fold | null; calm: boolean; sim: OpenSim }): void {
    if (this.world !== o.world) this.setWorld(o.world);
    const goal = o.past ? 1 : 0;
    if (this.blend !== goal && o.world === 'aetheria') {
      this.blend += Math.sign(goal - this.blend) * Math.min(Math.abs(goal - this.blend), dt * 2.4);
      this.env.setEraBlend(this.blend);
    }
    this.then.visible = this.blend > 0.5; this.now.visible = !this.then.visible;
    this.env.update(time, o.focus, o.camera);
    // the sun's shadow follows on open ground, in whole steps so that its edges stay still
    const sun = this.env.sun, texel = 40 / sun.shadow.mapSize.x, at = this.shadeAt.copy(o.focus);
    for (const axis of SHADE_AXES) { const d = at.dot(axis); at.addScaledVector(axis, Math.round(d / texel) * texel - d); }
    sun.target.position.copy(at);
    sun.position.copy(at).addScaledVector(SUN, 42);
    if (this.inner.particles) this.inner.particles.position.z = o.focus.z;
    this.centre(o.camera);
    if (this.skyMat) this.skyMat.uniforms.time.value = o.calm ? 0 : time;
    this.uncut(o.fold);
    // grass is only worth drawing nearby; folded land brings far grass near
    if (o.world === 'aetheria') for (const c of this.grass) {
      let gx = c.x - o.camera.x, gz = c.z - o.camera.z;
      if (o.fold && o.fold.k > 0.3) {
        const s = o.fold.s(c), far = foldData[8] > 0.5;
        if (!far && s > o.fold.b - 8) { gx -= o.fold.dx * o.fold.len; gz -= o.fold.dz * o.fold.len; }
        if (far && s < o.fold.a + 8) { gx += o.fold.dx * o.fold.len; gz += o.fold.dz * o.fold.len; }
      }
      // roots must not hang out of the land overhead
      c.mesh.visible = gx * gx + gz * gz < this.grassFar * this.grassFar && !(o.fold && !o.fold.quick && o.fold.k > 0.45 && o.fold.side(c) === 'strip');
    }

    const beat = 0.5 + Math.sin(time * 2.2) * 0.5;
    if (this.live) this.live(o.sim, { time, past: o.past, calm: o.calm, sight: o.sight });
    else {
    for (const g of GOALS) {
      const l = this.goalLights.get(g.id)!, done = o.save.goals.includes(g.id), awake = done || (g.id === 'garden' && o.past);
      l.gem.color.setHex(awake ? 0xffe6a8 : 0x4a6470); l.gem.emissive.setHex(awake ? 0xffa62a : 0x000000); l.gem.emissiveIntensity = done ? 0.9 : 0.5;
      (l.beam.uniforms.color.value as THREE.Color).setHex(done ? 0x7ee8ff : GOLD);
      // a tall beam inside the roll would stab through it
      l.beam.uniforms.opacity.value = (done ? 0.3 : 0.6 + beat * 0.25) * (o.fold && o.fold.side(g) === 'strip' ? 1 - o.fold.k : 1);
      l.body.rotation.y = time * 0.8;
    }
    const col = this.columnMat.uniforms.opacity;
    col.value += ((o.skyOpen ? 0.75 + beat * 0.25 : 0) - col.value) * Math.min(1, dt * 1.5);
    this.column.visible = col.value > 0.01 && !(o.fold && o.fold.side(COLUMN) === 'strip');
    for (const d of this.gate!.tear) d.visible = !o.split;
    for (const l of SKY_LIGHTS) { const m = this.orbs.get(l.id)!.material as THREE.MeshStandardMaterial, on = o.save.lights.includes(l.id); m.color.setHex(on ? 0x9ff4ff : GOLD); m.emissive.setHex(on ? 0x22d3ee : 0xffa62a); }
    }
    for (const m of this.spin) { if (m.userData.turn) m.rotation.z += dt * m.userData.turn; else m.rotation.y += dt * (o.calm ? 0.2 : 0.9); }
    for (const f of FINDS) {
      const m = this.finds.get(f.id)!;
      m.visible = !o.save.got.includes(f.id) && (!f.hidden || o.sight > 0.05) && (!f.era || (f.era === 'past') === o.past);
      if (!m.visible) continue;
      m.rotation.y = time * 1.6;
      m.position.y = f.y + (o.calm ? 0 : Math.sin(time * 2 + f.x) * 0.09);
      if (f.hidden) m.scale.set(1.5, 2.2, 1.5).multiplyScalar(o.sight);
    }
    for (const [id, mat] of this.lamps) { const on = id === o.save.checkpoint; mat.color.setHex(on ? 0x5fc4d6 : 0x4a6470); mat.emissive.setHex(on ? 0x22d3ee : 0x000000); mat.emissiveIntensity = on ? 0.6 : 0; }
    if (this.gate) for (const w of ['aetheria', 'underfold'] as const) { const u = this.gate.mat[w].uniforms; u.time.value = o.calm ? 0 : time; u.open.value += ((o.gateOpen ? 1 : 0) - u.open.value) * Math.min(1, dt * 1.6); }

    this.mark.visible = Boolean(o.aim) && !o.fold;
    if (o.aim) {
      const d = Math.hypot(o.aim.x - o.camera.x, o.aim.z - o.camera.z);
      this.mark.position.set(o.aim.x, o.aim.y + 0.08, o.aim.z);
      this.mark.scale.setScalar(clamp(d / 16, 0.7, 3.2));
      this.mark.rotation.y = time * 0.6;
      this.markMat.color.setHex(o.aim.name ? GOLD : CYAN);
      this.markMat.opacity = 0.6 + beat * 0.3;
    }
    const f = o.fold;
    this.showBank(f);
    this.seam.visible = Boolean(f && f.k > 0.4);
    if (f && this.seam.visible) {
      // a low sheet of light along the seam, so it can be seen where to step over
      const far = foldData[8] > 0.5 ? f.len * foldData[6] : 0;
      this.seam.position.set(f.ox + f.dx * (f.a + far), f.y0 + (far ? f.dy * foldData[6] : 0) + 0.9, f.oz + f.dz * (f.a + far));
      this.seam.rotation.y = Math.atan2(f.dx, f.dz);
      this.seam.scale.set(14, 1.8, 1);
      this.seamMat.uniforms.opacity.value = 0.55 * f.k * (0.7 + beat * 0.3);
      this.seamMat.uniforms.time.value = o.calm ? 0 : time;
    }
  }

  /** The two lands never quite match in height along the seam: between them the earth is seen, not the sky. */
  private showBank(f: Fold | null): void {
    const on = Boolean(f && !f.quick && f.k > 0.985);
    this.bank.visible = on;
    if (!f || !on) return;
    if (this.bankOf !== f) {
      this.bankOf = f;
      const p = this.bank.geometry.getAttribute('position') as THREE.BufferAttribute, uv = this.bank.geometry.getAttribute('uv') as THREE.BufferAttribute, row = BANK_N + 1;
      for (let i = 0; i < row; i++) {
        const w = (i / BANK_N - 0.5) * 2 * BANK_W, x = f.ox + f.dx * f.a - f.dz * w, z = f.oz + f.dz * f.a + f.dx * w;
        const here = groundAt(f.world, x, z), there = groundAt(f.world, x + f.dx * f.len, z + f.dz * f.len) - f.dy;
        const lone = !Number.isFinite(here) || !Number.isFinite(there), top = lone ? f.y0 - 30 : Math.max(here, there) - 0.03, low = lone ? top : Math.min(here, there) - 1.2;
        p.setXYZ(i, x, top, z); p.setXYZ(row + i, x, low, z);
        uv.setXY(i, w / 3, top / 3); uv.setXY(row + i, w / 3, low / 3);
      }
      p.needsUpdate = uv.needsUpdate = true;
      this.bank.geometry.computeVertexNormals();
    }
    const far = foldData[8] > 0.5;
    this.bank.position.set(far ? f.dx * f.len : 0, far ? f.dy : 0, far ? f.dz * f.len : 0);
  }

  dropGrass(): void { this.grassFar = 24; }
}

const spans = new WeakMap<THREE.BufferGeometry, number>();
/** Widest side of a scanned model, so rocks can be asked for in metres. */
function span(geo: THREE.BufferGeometry): number {
  let s = spans.get(geo);
  if (s === undefined) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const v = geo.boundingBox!.getSize(new THREE.Vector3());
    spans.set(geo, s = Math.max(v.x, v.y, v.z));
  }
  return s;
}
