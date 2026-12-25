import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { rectsOverlap, type PhysicsWorld, type Rect } from '../physics/PhysicsWorld';
import type { Materials } from '../environments/materials';
import { existsIn, type Era } from '../time/TimeState';
import { DIR_VEC, dirBetween, traceBeam, type BeamTrace, type Dir, type Point, type SolidRect } from '../puzzles/LightBeam';
import { prismHead, type BeamDef, type InteractableDef, type LevelDef } from './LevelData';
import { ROAD } from '../config/road';

const LIGHT = 0x8ff4ff;
const CHARGED = 0xd58cff;
const DARK = new THREE.Color(0x3a4a52);
/** Everything a beam touches sits just behind the walking plane, like the other interactables. */
const Z = -0.95;

interface Prism {
  def: InteractableDef;
  turn: number;
  /** Shown angle, easing towards the facing. */
  angle: number;
  crystal: THREE.Group;
  glow: THREE.MeshStandardMaterial;
}
interface Beam {
  def: BeamDef;
  solved: boolean;
  trace: BeamTrace;
  segments: THREE.Mesh[];
  mat: THREE.MeshBasicMaterial;
  echo: THREE.Mesh[];
  emitter: THREE.MeshStandardMaterial;
  receiver: THREE.MeshStandardMaterial;
  spark: THREE.Mesh;
  bridge: { rect: Rect; collider: RAPIER.Collider; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; solid: boolean; anim: number } | null;
}

const UNIT = new THREE.BoxGeometry(1, 1, 1);
const angleOf = (d: Dir): number => Math.atan2(DIR_VEC[d].y, DIR_VEC[d].x);

/**
 * Light-beam puzzles of the Crystal Canyons: prisms, fixed mirrors, emitters, receivers
 * and hard-light bridges. The tracing itself is pure (puzzles/LightBeam.ts).
 */
export class Beams {
  readonly root = new THREE.Group();
  private prisms = new Map<string, Prism>();
  private beams: Beam[] = [];
  private echoMat = new THREE.MeshBasicMaterial({ color: 0xa9b8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  private era: Era = 'present';

  constructor(private def: LevelDef, private physics: PhysicsWorld, private M: Materials, private doorClosed: (id: string) => boolean) {
    for (const i of def.interactables ?? []) if (i.kind === 'prism') this.buildPrism(i);
    for (const m of def.mirrors ?? []) this.buildMirror(m.x, m.y, m.dir);
    for (const b of def.beams ?? []) this.buildBeam(b);
    this.validate();
  }

  // ------------------------------------------------------------------ queries
  get all(): readonly { def: BeamDef; solved: boolean; trace: BeamTrace }[] {
    return this.beams;
  }
  isSolved(id: string): boolean {
    return this.beams.find((b) => b.def.id === id)?.solved ?? false;
  }
  facing(prismId: string): Dir | null {
    const p = this.prisms.get(prismId);
    return p ? p.def.facings![p.turn] : null;
  }
  bridgeSolid(beamId: string): boolean {
    return this.beams.find((b) => b.def.id === beamId)?.bridge?.solid ?? false;
  }
  /** Every beam this prism belongs to is charged: turning it would change nothing. */
  isSettled(prismId: string): boolean {
    const mine = this.beams.filter((b) => b.def.route.includes(prismId));
    return mine.length > 0 && mine.every((b) => b.solved);
  }
  /** Is this door held by beams, and are all of them charged? */
  opensDoor(doorId: string): boolean {
    const own = this.beams.filter((b) => b.def.opens === doorId);
    return own.length > 0 && own.every((b) => b.solved);
  }
  solvedIds(): string[] {
    return this.beams.filter((b) => b.solved).map((b) => b.def.id);
  }

  // ------------------------------------------------------------------ actions
  turn(prismId: string): void {
    const p = this.prisms.get(prismId);
    if (p) p.turn = (p.turn + 1) % p.def.facings!.length;
  }

  setEra(era: Era): void {
    this.era = era;
  }

  restore(solved: readonly string[]): void {
    for (const p of this.prisms.values()) p.turn = 0;
    for (const b of this.beams) {
      b.solved = solved.includes(b.def.id);
      if (b.solved) this.align(b.def);
      if (b.bridge) {
        b.bridge.solid = b.solved;
        b.bridge.anim = b.solved ? 1 : 0;
        b.bridge.collider.setEnabled(b.solved);
      }
    }
    for (const p of this.prisms.values()) p.angle = angleOf(p.def.facings![p.turn]);
    this.retrace();
  }

  /** Re-trace every beam; returns the beams whose receiver has just been reached. */
  retrace(): BeamDef[] {
    const solids: SolidRect[] = this.def.blocks
      .filter((b) => b.solid !== false && existsIn(b.presence ?? 'both', this.era));
    for (const d of this.def.doors ?? []) if (this.doorClosed(d.id)) solids.push(d);
    const turners = [
      ...[...this.prisms.values()].map((p) => ({ id: p.def.id, dir: p.def.facings![p.turn], ...prismHead(p.def) })),
      ...(this.def.mirrors ?? []),
    ];
    const targets = this.beams.map((b) => ({ id: b.def.id, ...b.def.receiver }));
    const fresh: BeamDef[] = [];
    for (const b of this.beams) {
      const on = existsIn(b.def.worksIn ?? 'both', this.era);
      b.trace = on ? traceBeam(b.def, b.def.dir, turners, targets, solids) : { points: [], via: [], hit: null };
      if (!b.solved && b.trace.hit === b.def.id) {
        b.solved = true;
        fresh.push(b.def);
      }
      this.place(b.segments, b.trace.points, 0.07);
    }
    return fresh;
  }

  /** Light bridges turn solid once the player is clear of them (same rule as every platform). */
  step(player: Rect): void {
    for (const b of this.beams) {
      const br = b.bridge;
      if (!br || br.solid || !b.solved || rectsOverlap(player, br.rect, 0.02)) continue;
      br.solid = true;
      br.collider.setEnabled(true);
    }
  }

  update(dt: number, time: number, echo: number): void {
    for (const p of this.prisms.values()) {
      const target = angleOf(p.def.facings![p.turn]);
      const diff = Math.atan2(Math.sin(target - p.angle), Math.cos(target - p.angle));
      p.angle += diff * Math.min(1, dt * 12);
      p.crystal.rotation.z = p.angle;
      const lit = this.beams.some((b) => b.trace.via.includes(p.def.id));
      p.glow.emissiveIntensity = lit ? 2.2 + Math.sin(time * 5) * 0.3 : 0.55;
    }
    this.echoMat.opacity = 0.5 * echo;
    for (const b of this.beams) {
      const on = b.trace.points.length > 0;
      b.mat.opacity = 0.75 + Math.sin(time * 9 + b.def.x) * 0.12;
      b.mat.color.setHex(b.solved ? CHARGED : LIGHT);
      b.emitter.emissiveIntensity = on ? 2.4 : 0.1;
      b.receiver.emissive.setHex(b.solved ? CHARGED : LIGHT);
      if (!b.solved) b.receiver.emissive.lerp(DARK, 0.75);
      b.receiver.emissiveIntensity = b.solved ? 2.6 + Math.sin(time * 3) * 0.4 : 0.5;
      const end = b.trace.points[b.trace.points.length - 1];
      b.spark.visible = on;
      if (end) b.spark.position.set(end.x, end.y, Z);
      b.spark.scale.setScalar(0.9 + Math.sin(time * 14) * 0.2);
      for (const m of b.echo) m.visible = echo > 0.02 && !b.solved;
      const br = b.bridge;
      if (br) {
        if (b.solved && br.anim < 1) br.anim = Math.min(1, br.anim + dt * 1.6);
        br.mesh.visible = br.anim > 0.01;
        br.mesh.scale.x = Math.max(0.001, br.anim);
        br.mesh.position.x = br.rect.x - (br.rect.w / 2) * (1 - br.anim);
        br.mat.opacity = 0.62 + Math.sin(time * 4) * 0.08;
      }
    }
  }

  // ------------------------------------------------------------------ internals
  /** Point the route's prisms the way the solved beam needs them. */
  private align(def: BeamDef): void {
    const nodes = this.routePoints(def);
    def.route.forEach((id, n) => {
      const p = this.prisms.get(id);
      if (!p) return;
      const k = p.def.facings!.indexOf(dirBetween(nodes[n + 1], nodes[n + 2])!);
      if (k >= 0) p.turn = k;
    });
  }

  /** Emitter → every prism / mirror of the route → receiver. */
  private routePoints(def: BeamDef): Point[] {
    const at = (id: string): Point => {
      const p = this.prisms.get(id);
      const m = p ? prismHead(p.def) : (this.def.mirrors ?? []).find((v) => v.id === id);
      if (!m) throw new Error(`Beam ${def.id}: unknown prism or mirror ${id}`);
      return m;
    };
    return [def, ...def.route.map(at), def.receiver];
  }

  private validate(): void {
    const doors = new Set((this.def.doors ?? []).map((d) => d.id));
    for (const b of this.beams) {
      if (!b.def.opens && !b.def.bridge) throw new Error(`Beam ${b.def.id}: opens nothing`);
      if (b.def.opens && !doors.has(b.def.opens)) throw new Error(`Beam ${b.def.id}: unknown door ${b.def.opens}`);
      const pts = this.routePoints(b.def);
      if (dirBetween(pts[0], pts[1]) !== b.def.dir) throw new Error(`Beam ${b.def.id}: the emitter points away from its route`);
      b.def.route.forEach((id, n) => {
        const d = dirBetween(pts[n + 1], pts[n + 2]);
        const p = this.prisms.get(id);
        const ok = d && (p ? p.def.facings!.includes(d) : this.def.mirrors!.find((m) => m.id === id)!.dir === d);
        if (!ok) throw new Error(`Beam ${b.def.id}: ${id} cannot send light to the next point`);
      });
    }
  }

  private place(meshes: THREE.Mesh[], pts: readonly Point[], thick: number): void {
    meshes.forEach((m, i) => {
      const a = pts[i];
      const b = pts[i + 1];
      m.visible = !!(a && b);
      if (!a || !b) return;
      m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, Z);
      m.scale.set(Math.max(thick, Math.abs(b.x - a.x)), Math.max(thick, Math.abs(b.y - a.y)), thick);
    });
  }

  private crystalHead(color: number): { group: THREE.Group; glow: THREE.MeshStandardMaterial } {
    const glow = new THREE.MeshStandardMaterial({ color: 0xcfeaff, emissive: color, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.9 });
    const group = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), glow);
    gem.scale.set(1.15, 0.8, 0.8);
    // a golden pointer shows which way the light will leave, even without a beam
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 4), this.M.gold);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.5;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.07), this.M.gold);
    tail.position.x = -0.36;
    group.add(gem, tip, tail);
    return { group, glow };
  }

  private buildPrism(i: InteractableDef): void {
    if (!i.facings || i.facings.length < 2) throw new Error(`Prism ${i.id}: needs at least two facings`);
    const h = prismHead(i);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = Z) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      this.root.add(o);
      return o;
    };
    add(new THREE.CylinderGeometry(0.36, 0.48, 0.3, 8), this.M.ruinPast, i.x, i.y + 0.15);
    add(new THREE.CylinderGeometry(0.09, 0.13, 0.8, 8), this.M.gold, i.x, i.y + 0.65);
    if (i.head) { // a bracket carries the crystal out over the edge
      const len = Math.hypot(h.x - i.x, h.y - (i.y + 1.05));
      const arm = add(new THREE.BoxGeometry(len, 0.09, 0.09), this.M.gold, (h.x + i.x) / 2, (h.y + i.y + 1.05) / 2, Z - 0.25);
      arm.rotation.z = Math.atan2(h.y - (i.y + 1.05), h.x - i.x);
    }
    add(new THREE.TorusGeometry(0.42, 0.04, 6, 28), this.M.gold, h.x, h.y, Z - 0.12);
    const { group, glow } = this.crystalHead(LIGHT);
    group.position.set(h.x, h.y, Z);
    this.root.add(group);
    this.prisms.set(i.id, { def: i, turn: 0, angle: angleOf(i.facings[0]), crystal: group, glow });
  }

  private buildMirror(x: number, y: number, dir: Dir): void {
    const { group, glow } = this.crystalHead(CHARGED);
    glow.emissiveIntensity = 1.1;
    group.position.set(x, y, Z);
    group.rotation.z = angleOf(dir);
    // held by a small floating rock behind it
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.M.rock);
    rock.position.set(x, y + 0.1, Z - 0.75);
    this.root.add(group, rock);
  }

  private buildBeam(def: BeamDef): void {
    const mat = new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const mk = (m: THREE.Material) => {
      const o = new THREE.Mesh(UNIT, m);
      o.visible = false;
      o.renderOrder = 4;
      this.root.add(o);
      return o;
    };
    const node = (p: Point, geo: THREE.BufferGeometry): THREE.MeshStandardMaterial => {
      const glow = new THREE.MeshStandardMaterial({ color: 0x14202a, emissive: LIGHT, emissiveIntensity: 0.4, roughness: 0.4 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 8, 28), this.M.gold);
      ring.position.set(p.x, p.y, Z);
      const lens = new THREE.Mesh(geo, glow);
      lens.position.set(p.x, p.y, Z);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 0.35, 10), this.M.ruinPast);
      back.rotation.x = Math.PI / 2;
      back.position.set(p.x, p.y, Z - 0.3);
      this.root.add(ring, lens, back);
      return glow;
    };
    const emitter = node(def, new THREE.IcosahedronGeometry(0.24, 1));
    const receiver = node(def.receiver, new THREE.OctahedronGeometry(0.26, 0));
    const spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), mat);
    spark.renderOrder = 5;
    this.root.add(spark);
    // what Echo Sight remembers: the path the light once took
    const pts = this.routePoints(def);
    const echo = pts.slice(1).map(() => mk(this.echoMat));
    this.place(echo, pts, 0.16);
    let bridge: Beam['bridge'] = null;
    if (def.bridge) {
      const r = def.bridge;
      const collider = this.physics.addStaticBox({ x: r.x, y: r.y, w: r.w, h: r.h, d: 4 });
      collider.setEnabled(false);
      const bm = new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.6, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, ROAD.slab), bm);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0xffffff })));
      mesh.position.set(r.x, r.y, 0);
      mesh.visible = false;
      this.root.add(mesh);
      bridge = { rect: r, collider, mesh, mat: bm, solid: false, anim: 0 };
    }
    this.beams.push({
      def, solved: false, trace: { points: [], via: [], hit: null },
      segments: Array.from({ length: 13 }, () => mk(mat)), mat, echo, emitter, receiver, spark, bridge,
    });
  }
}
