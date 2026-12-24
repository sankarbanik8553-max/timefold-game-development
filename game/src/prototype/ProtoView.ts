import * as THREE from 'three';
import type { GraphicsPreset } from '../config/graphics';
import { AncientForest } from '../environments/AncientForest';
import { glyphTexture } from '../environments/glyphs';
import { radialTexture } from '../environments/materials';
import { buildBlock, gearGeometry, rng } from '../environments/props';
import { bakeWorldUVs, mergeByMaterial, wearsScan } from '../environments/realism';
import { scenery, type ScanModel } from '../environments/scenery';
import type { LevelDef } from '../levels/LevelData';
import { CHECKPOINTS, FOLDS, GOAL, PANELS, PICKUPS, PORTALS, SEED, SOLIDS, STONES, type Dim, type SolidDef } from './course';
import { segmentAt, type FoldWorld } from './FoldWorld';
import { HALF, LANES } from './moves';

/** The stub the shared sky, light and loading code needs. Its empty bounds keep level scenery out. */
export const ROOM_LEVEL: LevelDef = {
  id: 'prototype-room', number: 0, chapter: 0, preview: true, name: 'Test room', environment: 'echoCaverns',
  spawn: { x: 0, y: 1 }, bounds: { minX: 0, maxX: -60 }, blocks: [], triggers: [], decor: [], objectives: [], timeShift: true,
};

const DIMS: readonly Dim[] = ['aetheria', 'underfold'];
const CYAN = 0x4fe8ff, PORTAL_Z = -3.5, PORTAL_R = 2.1;
const SKY_U = { top: 0x7f6bd0, mid: 0xd9b8ea, low: 0xffcf9a, fog: 0xcdb2e6 };

const additive = (color: number, opacity: number, extra: Partial<THREE.MeshBasicMaterialParameters> = {}) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

interface Hinge { left: THREE.Group; right: THREE.Group; sheet: THREE.MeshBasicMaterial }
interface Part { s: SolidDef; root: THREE.Group; show: (amount: number, time: number) => void; amount: number }

/**
 * TEST ROOM ONLY. Draws both worlds from the course data. The land hangs in one group per
 * segment and two hinged halves per fold, so a fold moves whole pieces and rebuilds nothing.
 */
export class ProtoView {
  readonly env: AncientForest;
  private world: Record<Dim, THREE.Group> = { aetheria: new THREE.Group(), underfold: new THREE.Group() };
  private seg: Record<Dim, THREE.Group[]> = { aetheria: [], underfold: [] };
  private hinge: Record<Dim, Hinge[]> = { aetheria: [], underfold: [] };
  private parts: Part[] = [];
  private pickups = new Map<string, THREE.Object3D>();
  private stones: { fold: string; dim: Dim; glow: THREE.MeshBasicMaterial; leaf: THREE.Group }[] = [];
  private lamps = new Map<string, THREE.MeshStandardMaterial>();
  private portals: { id: string; x: number; mats: Record<Dim, THREE.ShaderMaterial>; roots: Record<Dim, THREE.Group>; shot: Record<Dim, THREE.WebGLRenderTarget> }[] = [];
  private spin: THREE.Object3D[] = [];
  private sprout!: THREE.Object3D;
  private seedGlow!: THREE.Object3D;
  private skyU!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private floor: THREE.Mesh;
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private envOnly: THREE.Object3D[] = [];
  private ivory: THREE.MeshStandardMaterial;
  private ivoryDark: THREE.MeshStandardMaterial;
  private goldU: THREE.MeshStandardMaterial;
  private ink = new THREE.LineBasicMaterial({ color: 0xa87526 });
  private inkCyan = new THREE.LineBasicMaterial({ color: 0x1d8fb0 });
  private lineCyan = additive(CYAN, 0.9);
  private rune = additive(CYAN, 0.7);
  private pathStone!: THREE.MeshStandardMaterial;
  private lampOff = new THREE.MeshStandardMaterial({ color: 0x4a6470, roughness: 0.4, flatShading: true });
  private dim: Dim = 'aetheria';
  private eraBlend = 0;
  private closed = -1;

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, private land: FoldWorld, private preset: GraphicsPreset) {
    this.env = new AncientForest(scene, ROOM_LEVEL, preset);
    this.env.buildEnvironment(renderer);
    this.env.group.traverse((o) => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) this.sun = o as THREE.DirectionalLight;
      if ((o as THREE.HemisphereLight).isHemisphereLight) this.hemi = o as THREE.HemisphereLight;
    });
    this.envOnly = this.env.group.children.filter((o) => !(o as THREE.Light).isLight && o !== this.sun.target && !(o as THREE.Points).isPoints);
    const stone = scenery()?.surfaces.get('masonry');
    const maps = stone ? { normalMap: stone.normalMap } : {};
    this.ivory = new THREE.MeshStandardMaterial({ color: 0xfff3e6, roughness: 0.42, emissive: 0x7a5a88, emissiveIntensity: 0.42, ...maps });
    this.ivoryDark = new THREE.MeshStandardMaterial({ color: 0xc3a6e6, roughness: 0.5, emissive: 0x4a3080, emissiveIntensity: 0.4, ...maps });
    this.goldU = new THREE.MeshStandardMaterial({ color: 0xe2a63e, metalness: 0.75, roughness: 0.32, emissive: 0x6b3f08, emissiveIntensity: 0.4 });

    this.pathStone = this.env.M.ruinPast.clone();
    this.pathStone.color.set(0xc4c8dc);

    for (const dim of DIMS) {
      scene.add(this.world[dim]);
      for (let k = 0; k <= FOLDS.length; k++) {
        const g = new THREE.Group();
        this.seg[dim].push(g);
        this.world[dim].add(g);
      }
    }
    // a floor far below, for the depth of the gaps
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 120), this.env.M.rockDark);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.set(0, -12, -30);
    this.world.aetheria.add(this.floor);

    this.buildFolds();
    this.buildAetheria();
    this.buildUnderfold();
    this.buildThings();
    this.buildPortals();
    this.finish();
    this.setDim('aetheria');
  }

  // ---------------------------------------------------------------- helpers
  private box(g: THREE.Object3D, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cast = true): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = cast;
    m.receiveShadow = true;
    g.add(m);
    return m;
  }
  /** The group a place on the flat land belongs to. */
  private at(dim: Dim, x: number): THREE.Group { return this.seg[dim][segmentAt(x)]; }
  private wire(g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.LineSegments {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mat);
    l.position.set(x, y, z);
    g.add(l);
    return l;
  }
  private rock(name: ScanModel, size: number, x: number, y: number, z: number, turn: number): THREE.Mesh | null {
    const kit = scenery()?.model(name);
    if (!kit) return null;
    const m = new THREE.Mesh(kit.geo, kit.mat);
    m.scale.setScalar(size / this.span(kit.geo));
    m.position.set(x, y, z);
    m.rotation.y = turn;
    m.castShadow = z > -8;
    m.receiveShadow = true;
    return m;
  }

  /** Widest side of a scanned model, so rocks can be asked for in metres. */
  private span(geo: THREE.BufferGeometry): number {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const s = geo.boundingBox!.getSize(new THREE.Vector3());
    return Math.max(s.x, s.y, s.z);
  }

  // ---------------------------------------------------------------- folds
  private buildFolds(): void {
    for (const dim of DIMS) for (const f of FOLDS) {
      const half = (f.b - f.a) / 2;
      const left = new THREE.Group(), right = new THREE.Group();
      const sheet = additive(dim === 'aetheria' ? CYAN : 0x2aa6c8, 0, dim === 'aetheria' ? {} : { blending: THREE.NormalBlending });
      this.world[dim].add(left, right);
      this.hinge[dim].push({ left, right, sheet });
      const used = dim === 'aetheria' || f.id === 'twin';
      if (!used) continue;
      // the paper the land is drawn on: seen only while it moves
      for (const [g, x0] of [[left, 0], [right, -half]] as const) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(half, 8, Math.round(half), 8), sheet);
        p.rotation.x = -Math.PI / 2;
        p.position.set(x0 + half / 2, 0.03, 0);
        g.add(p);
      }
      const flat = f.id === 'ambush', top = flat ? 0 : -9;
      const crease = new THREE.BoxGeometry(0.09, 0.05, 8.4);
      for (const [g, x] of [[left, 0], [left, half], [right, 0]] as const) {
        const l = new THREE.Mesh(crease, this.lineCyan);
        l.userData.seam = x === 0;
        l.position.set(x, f.id === 'ambush' ? 0.04 : x === half ? top + 0.1 : f.id === 'breath' ? 4.24 : 0.04, 0);
        g.add(l);
      }
      // the land itself, far down where it cannot be walked
      const r = rng(f.a);
      for (const [g, x0] of [[left, 0], [right, -half]] as const) {
        if (dim === 'aetheria') {
          const b = buildBlock({ x: x0 + half / 2, y: top - 0.6, w: half, h: 1.2, style: 'ground' }, this.env.M, f.a);
          g.add(b);
          if (!flat) for (let i = 0; i < 5; i++) {
            const s = 1.6 + r() * 2.6;
            const k = this.rock((['rock0', 'rock1', 'rock2'] as const)[i % 3], s, x0 + half * r(), top - 0.2, -5 + r() * 6, r() * 6);
            if (k) g.add(k);
          }
        } else {
          this.box(g, this.ivoryDark, x0, x0 + half, -9.4, -9, -7, 4);
          for (let i = 0; i < 5; i++) {
            const h = 5 + r() * 6, x = x0 + 1 + r() * (half - 2), z = -5.5 - r() * 6;
            this.box(g, this.ivory, x - 0.7, x + 0.7, -9, -9 + h, z - 0.7, z + 0.7);
            this.wire(g, new THREE.BoxGeometry(1.4, 2.4, 1.4), this.ink, x, -9 + h + 1.2, z);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- Aetheria
  private buildAetheria(): void {
    const M = this.env.M;
    SOLIDS.forEach((s, i) => {
      if (s.dim !== 'aetheria' || s.strip) return;
      const g = this.at('aetheria', (s.x0 + s.x1) / 2);
      const w = s.x1 - s.x0, x = (s.x0 + s.x1) / 2;
      if (s.look === 'ground' || s.look === 'cliff') {
        // the ground goes on far below its collider, so a gap is a real drop
        const low = s.y0 < -1 ? -10 : s.y0;
        g.add(buildBlock({ x, y: (low + s.y1) / 2, w, h: s.y1 - low, style: 'ground' }, M, 100 + i));
        if (s.y1 < 9 && w > 2) this.pave(g, s);
      } else if (s.look === 'wall' || s.look === 'pillar') this.ruinWall(g, s);
      else if (s.look === 'gate') this.part(s, g, (r) => {
        this.box(r, M.ruinPast, s.x0, s.x1, 0, 5.2, -4.4, 4);
        this.box(r, M.gold, s.x0 - 0.12, s.x1 + 0.12, 4.9, 5.4, -4.5, 4.1);
        for (const z of LANES) this.glyph(r, 'sun', x - 0.45, 1.7, z, -Math.PI / 2, 1.3);
        return (a) => { r.position.y = (a - 1) * 5.8; r.visible = a > 0.01; };
      });
      else if (s.look === 'veil') this.part(s, g, (r) => {
        // a rockfall that never happened: under Echo Sight only its outline is left
        const mats: THREE.Material[] = [];
        const rnd = rng(9);
        for (let k = 0; k < 20; k++) {
          const m = this.rock((['rock0', 'rock1', 'rock2', 'rock3'] as const)[k % 4], 1.9 + rnd() * 0.7 - Math.floor(k / 5) * 0.12, x + (rnd() - 0.5) * 0.5, Math.floor(k / 5) * 0.78 - 0.15, -3.5 + (k % 5) * 1.7 + rnd() * 0.4, rnd() * 6)
            ?? new THREE.Mesh(new THREE.DodecahedronGeometry(0.9), M.rock);
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.userData.fades = true;
          m.material = mat;
          mats.push(mat);
          r.add(m);
        }
        const ghost = additive(CYAN, 0, { wireframe: true });
        const out = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 8, 2, 5, 9), ghost);
        out.position.set(x, 1.9, 0);
        r.add(out);
        return (a) => {
          for (const m of mats) { m.opacity = a; if (m.transparent !== a < 0.99) { m.transparent = a < 0.99; m.needsUpdate = true; } m.depthWrite = a > 0.6; }
          ghost.opacity = (1 - a) * 0.22;
        };
      });
    });
    for (const p of PANELS) {
      const g = this.at('aetheria', (p.x0 + p.x1) / 2);
      const x0 = p.x0 + 0.8, x1 = p.x1 - 0.8;
      this.box(g, M.ruin, x0, x1, p.y0 + 0.2, 8, -5.1, -4.2);
      this.box(g, M.gold, x0 - 0.1, x1 + 0.1, 7.8, 8.05, -5.2, -4.05);
      this.box(g, M.gold, x0 - 0.1, x1 + 0.1, p.y0 + 0.1, p.y0 + 0.3, -5.2, -4.05);
      for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 3) this.box(g, M.ruinPast, x - 0.25, x + 0.25, p.y0 - 14, 8.4, -5.5, -4.6);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 0.07), this.rune);
      for (const y of [5.3, 6.9]) { const b = band.clone(); b.position.set((x0 + x1) / 2, y, -4.17); g.add(b); }
      for (let x = x0 + 1; x < x1; x += 1.9) this.glyph(g, (['sun', 'moon', 'star'] as const)[Math.round(x) % 3], x, 6.1, -4.16, 0, 1.1);
    }
    this.scatterAetheria();
  }

  /** Three worn stone paths show where the paths run; the ground between them stays rough. */
  private pave(g: THREE.Group, s: SolidDef): void {
    const r = rng(Math.round(s.x0 * 7));
    for (const z of LANES) for (let x = s.x0 + 0.15; x < s.x1 - 0.5;) {
      const w = Math.min(0.9 + r() * 0.9, s.x1 - 0.12 - x);
      this.box(g, this.pathStone, x, x + w - 0.07, s.y1 - 0.08, s.y1 + 0.045 + r() * 0.02, z - 0.66 + r() * 0.08, z + 0.66 - r() * 0.08, false);
      x += w;
    }
  }

  private ruinWall(g: THREE.Group, s: SolidDef): void {
    const M = this.env.M;
    const round = s.look === 'pillar';
    if (round) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, s.y1 - s.y0, 14), M.ruin);
      c.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2);
      c.castShadow = c.receiveShadow = true;
      g.add(c);
      this.box(g, M.ruinPast, s.x0 - 0.1, s.x1 + 0.1, s.y1 - 0.25, s.y1 + 0.02, (s.z0 + s.z1) / 2 - 0.65, (s.z0 + s.z1) / 2 + 0.65);
      return;
    }
    this.box(g, M.ruin, s.x0, s.x1, s.y0, s.y1, s.z0, s.z1);
    this.box(g, M.ruinPast, s.x0 - 0.1, s.x1 + 0.1, s.y1 - 0.22, s.y1 + 0.02, s.z0 - 0.06, s.z1 + 0.06);
    this.box(g, M.gold, s.x0 - 0.04, s.x1 + 0.04, s.y0 + 0.5, s.y0 + 0.62, s.z0 - 0.03, s.z1 + 0.03);
    for (const z of LANES) if (z > s.z0 && z < s.z1) this.glyph(g, 'moon', s.x0 - 0.03, (s.y0 + s.y1) / 2 + 0.1, z, -Math.PI / 2, 0.9);
  }

  private glyph(g: THREE.Object3D, kind: 'sun' | 'moon' | 'star', x: number, y: number, z: number, turn: number, size: number): void {
    const map = glyphTexture(kind);
    if (!map) return;
    let mat = this.glyphMats.get(kind);
    if (!mat) this.glyphMats.set(kind, mat = additive(CYAN, 0.85, { map }));
    const m = new THREE.Mesh(this.unit, mat);
    m.userData.keepUV = true;
    m.scale.setScalar(size);
    m.position.set(x, y, z);
    m.rotation.y = turn;
    g.add(m);
  }
  private glyphMats = new Map<string, THREE.MeshBasicMaterial>();
  private unit = new THREE.PlaneGeometry(1, 1);

  /** Rocks, crystals and old columns behind the paths. Each group of them moves with its land. */
  private scatterAetheria(): void {
    const r = rng(77);
    const lists = new Map<string, { k: number; geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[] }>();
    const add = (name: string, k: number, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, s: THREE.Vector3, lean = 0.2) => {
      const key = `${name}${k}`;
      if (!lists.has(key)) lists.set(key, { k, geo, mat, m: [] });
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * lean, r() * 6, (r() - 0.5) * lean));
      lists.get(key)!.m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, s));
    };
    const crystal = new THREE.LatheGeometry([[0.8, 0], [1, 0.72], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
    const violet = new THREE.MeshStandardMaterial({ color: 0x6a55d8, emissive: 0x3a2a9a, emissiveIntensity: 0.55, roughness: 0.2, flatShading: true });
    const teal = new THREE.MeshStandardMaterial({ color: 0x4fd8e0, emissive: 0x1d8f9a, emissiveIntensity: 0.5, roughness: 0.2, flatShading: true });
    const column = new THREE.CylinderGeometry(0.62, 0.72, 1, 12).translate(0, 0.5, 0);
    const dense = Math.max(0.5, this.preset.foliageDensity);
    for (const s of SOLIDS) {
      if (s.dim !== 'aetheria' || s.strip || (s.look !== 'ground' && s.look !== 'cliff') || s.x1 - s.x0 < 2.5 || s.y1 > 9) continue;
      const k = segmentAt((s.x0 + s.x1) / 2);
      for (let x = s.x0 + 0.8; x < s.x1 - 0.8; x += (1.5 + r() * 1.9) / dense) {
        if (PORTALS.some((p) => Math.abs(p.x - x) < 3.4)) continue; // the ring stands free
        const z = -5.6 - r() * 14, pick = r();
        if (pick < 0.45) {
          const kit = scenery()?.model((['rock0', 'rock1', 'rock2'] as const)[Math.floor(r() * 3)]);
          const real = 0.9 + r() * 2.4 + Math.max(0, -z - 9) * 0.25, size = kit ? real / this.span(kit.geo) : 1;
          if (kit) add(kit.geo.uuid, k, kit.geo, kit.mat, x, s.y1 - 0.15, z, new THREE.Vector3(size, size * (0.8 + r() * 0.8), size));
        } else if (pick < 0.86) {
          for (let c = 0; c < 4; c++) {
            const h = 0.5 + r() * r() * 3.4;
            add(pick < 0.7 ? 'v' : 't', k, crystal, pick < 0.7 ? violet : teal, x + (r() - 0.5) * 1.6, s.y1 - 0.1, z + (r() - 0.5), new THREE.Vector3(0.12 + h * 0.08, h, 0.12 + h * 0.08), 0.8);
          }
        } else add('c', k, column, this.env.M.ruin, x, s.y1 - 0.1, z, new THREE.Vector3(1, 2.5 + r() * 6, 1), 0.06);
      }
    }
    for (const l of lists.values()) {
      const im = new THREE.InstancedMesh(l.geo, l.mat, l.m.length);
      l.m.forEach((m, i) => im.setMatrixAt(i, m));
      im.receiveShadow = true;
      im.computeBoundingSphere();
      this.seg.aetheria[l.k].add(im);
    }
  }

  // ---------------------------------------------------------------- the Underfold
  /**
   * Futures that never happened: bright, unfinished, half drawing and half stone. Buildings stop
   * where nobody ever decided how they go on, roads end in the air, and a city hangs overhead.
   */
  private buildUnderfold(): void {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(SKY_U.top) }, mid: { value: new THREE.Color(SKY_U.mid) }, low: { value: new THREE.Color(SKY_U.low) }, time: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform float time; varying vec3 vP;
        float edge(vec2 p, float w){ vec2 g = abs(fract(p) - 0.5); return smoothstep(0.5 - w, 0.5, max(g.x, g.y)); }
        void main(){
          vec3 d = normalize(vP);
          vec3 c = d.y > 0.0 ? mix(mid, top, pow(clamp(d.y * 1.5, 0.0, 1.0), 0.7)) : mix(mid, low, clamp(-d.y * 3.0, 0.0, 1.0));
          // the sky is a folded sheet: wide facets catch the light differently
          vec2 q = vec2(atan(d.x, -d.z) * 3.0, d.y * 5.0);
          vec2 sk = vec2(q.x + q.y * 0.6, q.y - q.x * 0.45);
          vec2 id = floor(sk);
          float f = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
          c *= 0.86 + 0.2 * f;
          float line = edge(sk, 0.012);
          c = mix(c, vec3(1.0, 0.74, 0.34), line * 0.75);
          c = mix(c, vec3(0.13, 0.58, 0.70), edge(sk * 3.0 + time * 0.004, 0.012) * 0.12);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.skyU = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), this.skyMat);
    this.skyU.renderOrder = -1;
    this.skyU.frustumCulled = false;
    this.world.underfold.add(this.skyU);
    this.env.noAO.push(this.skyU);

    for (const s of SOLIDS) {
      if (s.dim !== 'underfold') continue;
      const x = (s.x0 + s.x1) / 2, w = s.x1 - s.x0;
      const g = this.at('underfold', x);
      if (s.look === 'ground') {
        this.box(g, this.ivory, s.x0, s.x1, -0.5, 0, -5, 4);
        this.box(g, this.goldU, s.x0, s.x1, -0.62, -0.5, -5.05, 4.05);
        this.box(g, this.ivoryDark, s.x0 + 0.5, s.x1 - 0.5, -1.3, -0.62, -4, 3.4);
        // below, the road is only a plan of itself
        for (let k = 0; k < 3; k++) this.wire(g, new THREE.BoxGeometry(w - 1.5 - k * 2, 1.5, 6 - k), k % 2 ? this.inkCyan : this.ink, x, -2.2 - k * 1.6, -0.3);
        for (const z of [-1.2, 1.2]) this.box(g, this.goldU, s.x0, s.x1, 0, 0.018, z - 0.035, z + 0.035, false);
      } else if (s.look === 'wall') {
        this.box(g, this.ivory, s.x0, s.x1, 0, 5, -5, 4);
        this.wire(g, new THREE.BoxGeometry(1, 5, 9), this.ink, x, 7.5, -0.5);
      } else if (s.look === 'fragment') this.part(s, g, (r) => this.fragment(r, s));
      else if (s.look === 'possible') this.part(s, g, (r) => {
        const fill = new THREE.MeshBasicMaterial({ color: 0xff9d12, transparent: true, opacity: 0, depthWrite: false });
        const edge = new THREE.LineBasicMaterial({ color: 0xb4700e, transparent: true, opacity: 0 });
        const z = (s.z0 + s.z1) / 2;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 1.7), fill);
        slab.position.set(x, -0.12, z);
        r.add(slab);
        for (let k = 0; k < Math.floor(w); k++) this.wire(r, new THREE.BoxGeometry(0.92, 0.26, 1.72), edge, s.x0 + k + 0.5, -0.12, z);
        // unseen, a few grains of gold still hint that something could be here
        return (a, t) => { fill.opacity = 0.05 + a * (0.8 + Math.sin(t * 3 + s.x0) * 0.08); edge.opacity = 0.14 + a * 0.86; };
      });
      else if (s.look === 'leaf') this.part(s, g, (r) => {
        const leaf = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.52, w * 0.4, 0.16, 7), new THREE.MeshStandardMaterial({ color: 0x7be3c4, emissive: 0x1f8f78, emissiveIntensity: 0.6, roughness: 0.4, flatShading: true }));
        leaf.position.set(x, s.y1 - 0.09, 0);
        leaf.scale.z = 2.2;
        leaf.castShadow = true;
        r.add(leaf);
        for (const z of [-3.2, 3.2]) this.box(r, this.goldU, x - 0.04, x + 0.04, s.y1 - 0.1, s.y1 + 0.05, z - 0.5, z + 0.5);
        return (a) => { r.scale.setScalar(Math.max(0.001, a)); r.position.set(x * (1 - a), 0, 0); r.visible = a > 0.01; };
      });
    }
    this.unfinishedCity();
  }

  /** A broken street: tumbling pieces that remember for a moment how they belonged together. */
  private fragment(r: THREE.Group, s: SolidDef): (a: number, t: number) => void {
    const rnd = rng(Math.round(s.x0));
    const pieces: { m: THREE.Group; home: THREE.Vector3; off: THREE.Vector3; rot: THREE.Vector3 }[] = [];
    const w = (s.x1 - s.x0) / 3;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const m = new THREE.Group();
      this.box(m, this.ivory, -w / 2 + 0.02, w / 2 - 0.02, -0.5, 0, -1.28, 1.28);
      this.box(m, this.goldU, -w / 2 + 0.02, w / 2 - 0.02, -0.58, -0.5, -1.3, 1.3);
      const l = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.03, 0.05), this.lineCyan);
      l.position.set(0, 0.02, 1.2);
      m.add(l);
      r.add(m);
      pieces.push({
        m, home: new THREE.Vector3(s.x0 + w * (i + 0.5), 0, -2.6 + j * 2.6),
        off: new THREE.Vector3((rnd() - 0.5) * 2.4, -2.6 - rnd() * 2.6, (rnd() - 0.5) * 3 - 1),
        rot: new THREE.Vector3((rnd() - 0.5) * 1.8, rnd() * 1.5, (rnd() - 0.5) * 1.8),
      });
    }
    return (a, t) => {
      const e = 1 - a * a * (3 - 2 * a);
      pieces.forEach((p, i) => {
        p.m.position.copy(p.home).addScaledVector(p.off, e);
        p.m.position.y += Math.sin(t * 0.8 + i) * 0.25 * e;
        p.m.rotation.set(p.rot.x * e, p.rot.y * e, (p.rot.z + Math.sin(t * 0.5 + i) * 0.1) * e);
      });
    };
  }

  private unfinishedCity(): void {
    const r = rng(2024);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const solid = new Map<number, THREE.Matrix4[]>(), dark = new Map<number, THREE.Matrix4[]>();
    const list = (m: Map<number, THREE.Matrix4[]>, k: number) => m.get(k) ?? (m.set(k, []), m.get(k)!);
    const mat = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt = 0) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, tilt * 0.6, tilt)), new THREE.Vector3(sx, sy, sz));
    const outline: Record<number, THREE.BufferGeometry[]> = {};
    for (let x = 120; x < 292; x += 3.4) {
      const k = segmentAt(x);
      const strip = FOLDS.some((f) => x > f.a - 1 && x < f.b + 1);
      if (strip) continue;
      const free = !PORTALS.some((p) => Math.abs(p.x - x) < 3.6);
      // standing: towers behind the road, stone up to a height and only a drawing above it
      if (free) {
        const z = -8 - r() * 12, h = 3 + r() * 8, w = 1.4 + r() * 2;
        list(r() < 0.6 ? solid : dark, k).push(mat(x, h / 2 - 2, z, w, h, w));
        const up = 2 + r() * 5;
        (outline[k] ??= []).push(new THREE.EdgesGeometry(box).applyMatrix4(mat(x, h - 2 + up / 2, z, w, up, w)));
        if (r() < 0.4) list(solid, k).push(mat(x + 1.7, h * 0.55, z, 3.6, 0.35, 1)); // a bridge to nowhere
      }
      // hanging: the same city, upside down
      for (let n = 0; n < 2; n++) {
        const z = -12 - r() * 26, h = 4 + r() * 11, w = 1.6 + r() * 2.6, x2 = x + r() * 2;
        list(r() < 0.5 ? solid : dark, k).push(mat(x2, 24 - h / 2, z, w, h, w));
        if (r() < 0.45) list(solid, k).push(mat(x2, 24 - h - 0.7, z, w * 0.55, 1.4, w * 0.55));
      }
      // roads that were never walked
      if (r() < 0.32) list(solid, k).push(mat(x, 4 + r() * 8, -10 - r() * 10, 5 + r() * 6, 0.3, 1.8, (r() - 0.5) * 0.7));
    }
    for (const [m, material] of [[solid, this.ivory], [dark, this.ivoryDark]] as const) for (const [k, ms] of m) {
      const im = new THREE.InstancedMesh(box, material, ms.length);
      ms.forEach((q, i) => im.setMatrixAt(i, q));
      im.computeBoundingSphere();
      this.seg.underfold[k].add(im);
    }
    for (const [k, geos] of Object.entries(outline)) {
      const pos: number[] = [];
      for (const g of geos) pos.push(...(g.getAttribute('position').array as Float32Array));
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      this.seg.underfold[Number(k)].add(new THREE.LineSegments(g, this.ink));
    }
    // great wheels of a clock nobody finished
    const gear = gearGeometry();
    for (const [x, y, z, s] of [[170, 9, -17, 5], [186, 13, -22, 7], [225, 10, -19, 6]] as const) {
      const m = new THREE.Mesh(gear, this.goldU);
      m.scale.setScalar(s);
      m.position.set(x, y, z);
      this.at('underfold', x).add(m);
      this.spin.push(m);
    }
  }

  // ---------------------------------------------------------------- stones, lamps, finds
  private part(s: SolidDef, g: THREE.Group, build: (root: THREE.Group) => Part['show']): void {
    const root = new THREE.Group();
    g.add(root);
    this.parts.push({ s, root, show: build(root), amount: -1 });
  }

  private buildThings(): void {
    const M = this.env.M;
    for (const st of STONES) {
      const y = st.x > 284 && st.x < 292 ? 4.2 : 0;
      const g = new THREE.Group();
      g.position.set(st.x, y, -3.35);
      const u = st.dim === 'underfold';
      const body = u ? this.ivory : M.ruinPast;
      this.box(g, u ? this.goldU : M.gold, -0.7, 0.7, 0, 0.16, -0.45, 0.45);
      const leaf = new THREE.Group();
      leaf.position.set(0, 0.16, 0);
      // two leaves of stone with a crease of light: it looks like what it does
      this.box(g, body, -0.62, -0.03, 0.16, 1.9, -0.14, 0.14);
      this.box(leaf, body, 0.03, 0.62, 0, 1.74, -0.14, 0.14);
      const glow = additive(st.cracked ? 0x7a6a50 : CYAN, 0.9, u ? { blending: THREE.NormalBlending, color: 0x18b4d8 } : {});
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.8, 0.32), glow);
      line.position.y = 1.06;
      g.add(leaf, line);
      if (st.cracked) { leaf.rotation.z = -0.34; leaf.position.x = 0.16; const k = this.rock('stone0', 0.7, 0.8, 0, 0.4, 1); if (k) g.add(k); }
      this.at(st.dim, st.x).add(g);
      this.stones.push({ fold: st.fold, dim: st.dim, glow, leaf });
    }
    for (const c of CHECKPOINTS) {
      const u = c.dim === 'underfold';
      const g = this.at(c.dim, c.x);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.1, 6), u ? this.goldU : M.ruin);
      post.position.set(c.x - 0.9, c.y + 0.55, -3.6);
      post.castShadow = true;
      const mat = this.lampOff.clone();
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mat);
      gem.position.set(c.x - 0.9, c.y + 1.45, -3.6);
      g.add(post, gem);
      this.lamps.set(c.id, mat);
    }
    const shard = new THREE.OctahedronGeometry(0.2, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x22d3ee, emissiveIntensity: 1.5, roughness: 0.15, flatShading: true });
    const gold = new THREE.MeshStandardMaterial({ color: 0xffdf9a, emissive: 0xffa62a, emissiveIntensity: 1.3, roughness: 0.15, flatShading: true });
    for (const p of PICKUPS) {
      const m = new THREE.Mesh(shard, p.secret || p.dim === 'underfold' ? gold : mat);
      m.scale.set(1, 1.5, 1).multiplyScalar(p.secret ? 1.6 : 1);
      m.position.set(p.x, p.y, LANES[p.lane]);
      m.castShadow = true;
      this.at(p.dim, p.x).add(m);
      this.pickups.set(p.id, m);
    }
    // the seed of light, the sprout it becomes here and the tree it becomes in the other world
    const bed = this.at('aetheria', SEED.x);
    const dish = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.12, 8, 24), M.gold);
    dish.rotation.x = Math.PI / 2;
    dish.position.set(SEED.x, 0.12, -3.4);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 20), M.dirtDark);
    soil.position.set(SEED.x, 0.08, -3.4);
    this.seedGlow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), additive(0xffe08a, 1));
    this.seedGlow.position.set(SEED.x, 0.7, -3.4);
    this.sprout = new THREE.Group();
    const stem = new THREE.MeshStandardMaterial({ color: 0x7be3c4, emissive: 0x1f8f78, emissiveIntensity: 0.9, flatShading: true });
    for (let i = 0; i < 5; i++) {
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 5), stem);
      l.position.set(SEED.x + Math.cos(i * 1.26) * 0.14, 0.4, -3.4 + Math.sin(i * 1.26) * 0.14);
      l.rotation.set(Math.sin(i * 1.26) * 0.5, 0, -Math.cos(i * 1.26) * 0.5);
      this.sprout.add(l);
    }
    bed.add(dish, soil, this.seedGlow, this.sprout);
    const tree = SOLIDS.find((s) => s.look === 'leaf')!;
    this.part({ ...tree, id: 'tree' }, this.at('underfold', SEED.x), (root) => {
      const path = new THREE.CatmullRomCurve3([[226, 0, -3.8], [225.5, 1.6, -3.6], [226.8, 3, -3.9], [229.3, 4.2, -3.6], [229.8, 6.6, -4.2]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const trunk = new THREE.Mesh(new THREE.TubeGeometry(path, 28, 0.24, 7), this.goldU);
      trunk.castShadow = true;
      root.add(trunk);
      for (let i = 0; i < 9; i++) {
        const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), stem);
        l.position.copy(path.getPoint(0.45 + i * 0.06)).add(new THREE.Vector3(Math.sin(i * 2) * 0.9, 0.4 + Math.cos(i * 3) * 0.4, -0.3));
        l.scale.set(1.3, 0.35, 0.8);
        root.add(l);
      }
      return (a) => { root.scale.y = Math.max(0.001, a); root.visible = a > 0.01; };
    });
    const end = new THREE.Group();
    end.position.set(GOAL.x, 0, 0);
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(1.5 - i * 0.35, 0.06, 8, 48), i === 1 ? M.gold : this.lineCyan);
      t.position.set(0, 2.1, -3);
      t.userData.turn = 0.4 + i * 0.3;
      end.add(t);
      this.spin.push(t);
    }
    this.at('aetheria', GOAL.x).add(end);
  }

  // ---------------------------------------------------------------- portals
  private buildPortals(): void {
    for (const p of PORTALS) {
      const shot = { aetheria: new THREE.WebGLRenderTarget(384, 384, { type: THREE.HalfFloatType }), underfold: new THREE.WebGLRenderTarget(384, 384, { type: THREE.HalfFloatType }) };
      const mats = {} as Record<Dim, THREE.ShaderMaterial>, roots = {} as Record<Dim, THREE.Group>;
      for (const dim of DIMS) {
        const g = new THREE.Group();
        g.position.set(p.x, PORTAL_R + 0.12, PORTAL_Z);
        const metal = dim === 'aetheria' ? this.env.M.gold : this.goldU;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R, 0.17, 12, 64), metal);
        ring.castShadow = true;
        const inner = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_R - 0.24, 0.05, 8, 64), metal);
        g.add(ring, inner);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const t = this.box(g, metal, -0.12, 0.12, -0.2, 0.2, -0.13, 0.13);
          t.position.set(Math.cos(a) * (PORTAL_R + 0.18), Math.sin(a) * (PORTAL_R + 0.18), 0);
          t.rotation.z = a;
        }
        const other: Dim = dim === 'aetheria' ? 'underfold' : 'aetheria';
        const mat = mats[dim] = new THREE.ShaderMaterial({
          transparent: true, fog: false,
          uniforms: { map: { value: shot[other].texture }, time: { value: 0 }, near: { value: 0 } },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader: `uniform sampler2D map; uniform float time; uniform float near; varying vec2 vUv;
            float h(float n){ return fract(sin(n) * 43758.5453); }
            float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(h(i), h(i+1.0), f); }
            void main(){
              vec2 p = vUv * 2.0 - 1.0;
              float r = length(p), a = atan(p.y, p.x);
              // a tear in the world: ragged, slowly breathing
              float seam = n1(a * 5.0 + 20.0 + time * 0.25) * 0.6 + n1(a * 17.0 + 60.0 - time * 0.4) * 0.4;
              float lim = 0.80 + 0.15 * seam + 0.02 * near;
              if (r > lim) discard;
              float e = smoothstep(lim - 0.13, lim, r);
              vec2 uv = 0.5 + (vUv - 0.5) * (0.98 - 0.05 * e) + 0.006 * vec2(sin(vUv.y * 18.0 + time), cos(vUv.x * 16.0 - time)) ;
              vec3 c = texture2D(map, uv).rgb;
              vec3 cy = vec3(0.12, 0.85, 1.0);
              c = mix(c, cy * 1.5, e * 0.9);
              c += vec3(1.0) * smoothstep(lim - 0.025, lim, r) * 0.9;
              gl_FragColor = vec4(c, 1.0);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        });
        const disc = new THREE.Mesh(new THREE.PlaneGeometry(PORTAL_R * 2, PORTAL_R * 2), mat);
        disc.userData.keepUV = true;
        disc.position.z = -0.02;
        g.add(disc);
        this.at(dim, p.x).add(g);
        roots[dim] = g;
      }
      this.portals.push({ id: p.id, x: p.x, mats, roots, shot });
    }
  }

  /** Take the picture of the other world that a ring shows. Done when a world or the land changes, never per frame. */
  snapshot(hide: THREE.Object3D[]): void {
    const dim = this.dim, other: Dim = dim === 'aetheria' ? 'underfold' : 'aetheria';
    const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 500);
    const seen = hide.map((o) => o.visible);
    hide.forEach((o) => { o.visible = false; });
    const size = this.renderer.shadowMap.autoUpdate;
    this.setDim(other);
    this.place();
    for (const p of this.portals) {
      const x = this.land.toWorld(p.x);
      p.roots[other].visible = false;
      cam.position.set(x - 2, 3.4, 7);
      cam.lookAt(x + 2.4, 2.4, -6);
      this.env.update(0, cam.position, cam.position);
      this.skyU.position.copy(cam.position);
      this.renderer.setRenderTarget(p.shot[other]);
      this.renderer.render(this.scene, cam);
      p.roots[other].visible = true;
    }
    this.renderer.setRenderTarget(null);
    this.renderer.shadowMap.autoUpdate = size;
    hide.forEach((o, i) => { o.visible = seen[i]; });
    this.setDim(dim);
    this.place();
  }

  // ---------------------------------------------------------------- finishing and per-frame work
  private finish(): void {
    const kit = scenery();
    const wears = kit ? wearsScan(kit.surfaces) : () => false;
    const live = new Set(this.parts.map((p) => p.root));
    for (const dim of DIMS) for (const g of [...this.seg[dim], ...this.hinge[dim].flatMap((h) => [h.left, h.right])]) {
      // keep what moves by itself out of the merge
      const own = g.children.filter((c) => c.userData.seam || live.has(c as THREE.Group) || this.spin.includes(c) || [...this.pickups.values()].includes(c) || c.children.some((d) => this.spin.includes(d)));
      const rest = new THREE.Group();
      for (const c of [...g.children]) if (!own.includes(c) && c !== this.sprout && c !== this.seedGlow) rest.add(c);
      const boxes = new THREE.Group();
      for (const c of [...rest.children]) if ((c as THREE.Mesh).isMesh && !(c as THREE.InstancedMesh).isInstancedMesh) boxes.add(c);
      bakeWorldUVs(boxes, 2, (m) => wears(m) || m.material === this.ivory || m.material === this.ivoryDark);
      mergeByMaterial(boxes);
      g.add(boxes, ...rest.children);
    }
    for (const p of this.parts) bakeWorldUVs(p.root, 2, (m) => (wears(m) && !(m.material as THREE.Material).userData.fades) || m.material === this.ivory);
  }

  get blend(): number { return this.eraBlend; }

  setDim(dim: Dim): void {
    this.dim = dim;
    for (const d of DIMS) this.world[d].visible = d === dim;
    for (const o of this.envOnly) o.visible = dim === 'aetheria';
    if (dim === 'aetheria') this.env.setEraBlend(this.eraBlend);
    else {
      const fog = this.scene.fog as THREE.Fog;
      fog.color.set(SKY_U.fog);
      (this.scene.background as THREE.Color).set(SKY_U.fog);
      this.sun.color.set(0xffe2b8);
      this.sun.intensity = 2.3;
      this.hemi.color.set(0xd9c4ff);
      this.hemi.groundColor.set(0xe0c9b0);
      this.hemi.intensity = 0.95;
    }
    const fog = this.scene.fog as THREE.Fog;
    fog.near = dim === 'aetheria' ? 18 : 22;
    fog.far = dim === 'aetheria' ? 75 : 95;
  }

  /** Put every piece of land where the folds have moved it. */
  private place(): void {
    for (const dim of DIMS) {
      this.seg[dim].forEach((g, k) => { g.position.x = this.land.shift(k); });
      FOLDS.forEach((f, i) => {
        const h = this.hinge[dim][i], a = this.land.angle(f.id), p = this.land.folds.get(f.id)!.p;
        h.left.position.x = f.a + this.land.shift(i);
        h.right.position.x = f.b + this.land.shift(i + 1);
        h.left.rotation.z = -a;
        h.right.rotation.z = a;
        // folded shut there is nothing left to see but the seam
        for (const g of [h.left, h.right]) for (const c of g.children) if (!c.userData.seam) c.visible = p < 0.995;
        h.sheet.opacity = Math.sin(Math.PI * p) * (dim === 'aetheria' ? 0.3 : 0.4);
      });
    }
  }

  update(dt: number, time: number, opt: { focus: THREE.Vector3; camera: THREE.Vector3; got: readonly string[]; reached: string; near: string | null; sight: number; calm: boolean }): void {
    const land = this.land;
    const key = [...land.folds.values()].reduce((n, f) => n * 7 + f.p, 1);
    if (key !== this.closed) { this.closed = key; this.place(); }
    if (this.dim !== land.dim) this.setDim(land.dim);

    const goal = land.era === 'past' ? 1 : 0;
    if (this.eraBlend !== goal && this.dim === 'aetheria') {
      this.eraBlend += Math.sign(goal - this.eraBlend) * Math.min(Math.abs(goal - this.eraBlend), dt * 2.4);
      this.env.setEraBlend(this.eraBlend);
    } else if (this.eraBlend !== goal) this.eraBlend = goal;
    this.env.update(time, opt.focus, opt.camera);
    this.floor.position.x = opt.focus.x;
    this.skyU.position.copy(opt.camera);
    this.skyMat.uniforms.time.value = opt.calm ? 0 : time;

    for (const p of this.parts) {
      if (p.s.dim !== this.dim) continue;
      let want = land.solid(p.s) ? 1 : 0;
      const w = p.s.when;
      if (w && 'possible' in w) want = opt.sight;
      if (w && 'fragment' in w) {
        const left = land.whole.get(w.fragment) ?? 0;
        if (left > 0 && left < 2) want = 0.93 + Math.sin(time * 22) * 0.05; // shivers before it falls apart
      }
      if (p.amount < 0) p.amount = want;
      const d = want - p.amount;
      p.amount += Math.sign(d) * Math.min(Math.abs(d), dt * 3.2);
      p.show(p.amount, opt.calm ? 0 : time);
    }
    for (const [id, m] of this.pickups) {
      m.visible = !opt.got.includes(id);
      if (!m.visible) continue;
      m.rotation.y = time * 1.6;
      m.position.y = PICKUPS.find((p) => p.id === id)!.y + (opt.calm ? 0 : Math.sin(time * 2 + m.position.x) * 0.09);
    }
    for (const s of this.stones) {
      const f = land.folds.get(s.fold)!;
      const cracked = s.glow.color.getHex() === 0x7a6a50;
      if (cracked) { s.glow.opacity = 0.25 + (Math.sin(time * 9) > 0.93 ? 0.5 : 0); continue; }
      s.glow.opacity = f.p > 0 && f.p < 1 ? 1 : 0.65 + Math.sin(time * 2.6) * 0.25;
      s.leaf.rotation.y = -f.p * 1.35;
    }
    for (const [id, mat] of this.lamps) {
      const on = id === opt.reached;
      mat.color.setHex(on ? 0x9ff4ff : 0x4a6470);
      mat.emissive.setHex(on ? 0x22d3ee : 0x000000);
      mat.emissiveIntensity = on ? 1.6 : 0;
    }
    const planted = land.flags.has(SEED.flag);
    this.sprout.visible = planted;
    this.seedGlow.visible = !planted;
    this.seedGlow.scale.setScalar(1 + Math.sin(time * 3) * 0.12);
    for (const m of this.spin) m.rotation.z += dt * (m.userData.turn ?? 0.06) * (opt.calm ? 0.2 : 1);
    for (const p of this.portals) {
      const u = p.mats[this.dim].uniforms;
      u.time.value = opt.calm ? 0 : time;
      u.near.value += ((opt.near === p.id ? 1 : 0) - u.near.value) * Math.min(1, dt * 6);
    }
    this.lineCyan.opacity = 0.75 + Math.sin(time * 2) * 0.15;
    this.rune.opacity = 0.55 + Math.sin(time * 1.7) * 0.2;
  }

  /** Can a ring be seen from here? Its picture is only retaken when it matters. */
  portalNear(x: number): boolean { return this.portals.some((p) => Math.abs(this.land.toWorld(p.x) - x) < 32); }
}

/** The soft disc under a body: on three paths, where someone stands must be plain at a glance. */
export class GroundMark {
  readonly root = new THREE.Group();
  private disc: THREE.Mesh;
  constructor(scene: THREE.Scene, ring: boolean) {
    const flat = new THREE.PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2);
    this.disc = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: radialTexture(64, 'rgba(0,0,0,0.75)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
    this.root.add(this.disc);
    if (ring) this.root.add(new THREE.Mesh(new THREE.RingGeometry(0.52, 0.58, 40).rotateX(-Math.PI / 2), additive(CYAN, 0.55)));
    scene.add(this.root);
  }
  set(land: FoldWorld, x: number, y: number, z: number): void {
    let top = -Infinity;
    for (const b of land.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y - HALF.y + 0.3) top = Math.max(top, b.y1);
    this.root.visible = top > -5;
    this.root.position.set(x, top + 0.035, z);
    this.root.scale.setScalar(Math.max(0.45, 1 - (y - HALF.y - top) * 0.1));
  }
}
