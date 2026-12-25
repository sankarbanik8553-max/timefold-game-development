/**
 * The light, smoke and lightning that go with each hero's signature move (the `power` clip in their model).
 * What happens when is written as a list of cues per hero; the times match the poses in
 * game/scripts/characters/poses.mjs. Used by the lobby and the Characters page, and by the game when a power is used: the game keeps an
 * identical copy (game/src/characters/PowerFx.ts; a test compares the two), as with the hero models.
 */
import * as THREE from 'three';

type Spot = 'L' | 'R' | 'mid' | 'chest' | 'floor' | 'front' | 'sky';
export interface Cue {
  /** Start and end, seconds into the move. */
  t: [number, number];
  /** orb: glow held in the hand · sparks: particles streaming from a spot · burst: one shower · ring/clock/runes: a drawn disc that grows · bolt: lightning between two spots · smoke: dark cloud · shade: the light goes out behind the hero · vines: stems winding up round the hero · shards: crystals hanging in the air · flash: light on the hero */
  kind: 'orb' | 'sparks' | 'burst' | 'ring' | 'clock' | 'runes' | 'bolt' | 'smoke' | 'shade' | 'vines' | 'shards' | 'rays' | 'flash';
  at: Spot;
  to?: Spot;
  color?: number;
  /** Size from and to, metres. */
  size?: [number, number];
  /** Lies on the ground instead of standing upright. */
  flat?: boolean;
  /** sparks: how they move. */
  move?: 'rise' | 'fall' | 'out' | 'gather' | 'swirl';
}

export const POWER_CUES: Record<string, Cue[]> = {
  aaron: [ // Time Shift: the Time Core opens like a clock
    { t: [0.4, 1.6], kind: 'orb', at: 'L', size: [0.15, 0.4] },
    { t: [0.5, 1.45], kind: 'clock', at: 'L', size: [0.12, 0.42] },
    { t: [0.5, 1.4], kind: 'sparks', at: 'R', move: 'gather' },
    { t: [1.45, 2.7], kind: 'clock', at: 'L', size: [0.35, 1.9] },
    { t: [1.45, 2.5], kind: 'ring', at: 'floor', size: [0.4, 3], flat: true },
    { t: [1.45, 1.6], kind: 'burst', at: 'L' },
    { t: [1.4, 2.2], kind: 'flash', at: 'L' },
  ],
  aerin: [ // Nature: seeds wake, stems climb, leaves turn in the air
    { t: [0.6, 1.5], kind: 'ring', at: 'floor', size: [0.2, 1.6], flat: true },
    { t: [0.8, 2.4], kind: 'orb', at: 'L', size: [0.1, 0.32] },
    { t: [0.8, 2.4], kind: 'orb', at: 'R', size: [0.1, 0.32] },
    { t: [1.0, 3.7], kind: 'vines', at: 'floor' },
    { t: [1.2, 3.0], kind: 'sparks', at: 'floor', move: 'swirl', color: 0xa8ff7a },
    { t: [1.9, 2.05], kind: 'burst', at: 'chest', color: 0xc8ff8a },
    { t: [1.3, 2.8], kind: 'flash', at: 'floor' },
  ],
  kael: [ // Temporal Control: the moment stops in front of his hand
    { t: [0.4, 2.6], kind: 'orb', at: 'R', size: [0.12, 0.42] },
    { t: [1.2, 2.75], kind: 'clock', at: 'R', size: [0.3, 1.0] },
    { t: [0.8, 3.1], kind: 'shards', at: 'chest' },
    { t: [1.25, 2.3], kind: 'ring', at: 'floor', size: [0.4, 2.6], flat: true },
    { t: [1.1, 2.4], kind: 'flash', at: 'R' },
    { t: [2.6, 2.75], kind: 'burst', at: 'R' },
  ],
  nyra: [ // Tech and energy: a spark between the palms, then full power
    { t: [0.55, 1.7], kind: 'bolt', at: 'L', to: 'R', color: 0xffc46a },
    { t: [0.6, 1.8], kind: 'orb', at: 'mid', size: [0.12, 0.5] },
    { t: [0.6, 1.7], kind: 'sparks', at: 'mid', move: 'fall' },
    { t: [1.9, 2.05], kind: 'burst', at: 'R', color: 0xffd98a },
    { t: [1.85, 2.7], kind: 'orb', at: 'R', size: [0.6, 0.25] },
    { t: [1.9, 2.7], kind: 'runes', at: 'floor', size: [0.4, 2.4], flat: true },
    { t: [1.95, 2.8], kind: 'sparks', at: 'R', move: 'fall' },
    { t: [1.85, 2.5], kind: 'flash', at: 'R' },
  ],
  solaris: [ // Radiant Burst: gathered to the heart, then thrown wide
    { t: [0.4, 1.7], kind: 'sparks', at: 'chest', move: 'gather', color: 0xffe9a8 },
    { t: [0.7, 1.8], kind: 'orb', at: 'chest', size: [0.15, 0.7] },
    { t: [1.7, 3.0], kind: 'rays', at: 'chest', size: [0.6, 3.4] },
    { t: [1.7, 2.6], kind: 'ring', at: 'chest', size: [0.3, 3.2] },
    { t: [1.7, 1.9], kind: 'burst', at: 'chest', color: 0xfff0c0 },
    { t: [1.75, 3.0], kind: 'orb', at: 'L', size: [0.45, 0.2] },
    { t: [1.75, 3.0], kind: 'orb', at: 'R', size: [0.45, 0.2] },
    { t: [1.8, 3.0], kind: 'sparks', at: 'chest', move: 'rise', color: 0xffe9a8 },
    { t: [1.6, 2.7], kind: 'flash', at: 'front' },
  ],
  vexa: [ // Umbral Bind: the dark folds in, sweeps out and is caught in a claw
    { t: [0.2, 3.6], kind: 'shade', at: 'chest', size: [1.6, 3.6] },
    { t: [0.2, 3.5], kind: 'smoke', at: 'floor' },
    { t: [0.4, 2.9], kind: 'smoke', at: 'R' },
    { t: [0.4, 1.9], kind: 'smoke', at: 'L' },
    { t: [0.5, 2.9], kind: 'orb', at: 'R', size: [0.15, 0.4] },
    { t: [0.5, 1.9], kind: 'orb', at: 'L', size: [0.15, 0.3] },
    { t: [1.2, 2.4], kind: 'runes', at: 'floor', size: [0.5, 2.6], flat: true },
    { t: [1.9, 2.9], kind: 'ring', at: 'R', size: [0.9, 0.2] },
    { t: [1.0, 2.8], kind: 'sparks', at: 'floor', move: 'swirl', color: 0x9a4dff },
    { t: [1.8, 2.8], kind: 'flash', at: 'R' },
  ],
  orion: [ // Tempest Strike: the bolt comes down onto the fist and is hurled on
    { t: [0.8, 1.6], kind: 'bolt', at: 'sky', to: 'R' },
    { t: [0.7, 2.3], kind: 'orb', at: 'R', size: [0.2, 0.6] },
    { t: [0.85, 1.7], kind: 'sparks', at: 'R', move: 'out' },
    { t: [1.72, 2.25], kind: 'bolt', at: 'R', to: 'floor' },
    { t: [1.72, 1.85], kind: 'burst', at: 'R' },
    { t: [1.72, 2.5], kind: 'ring', at: 'floor', size: [0.3, 3], flat: true },
    { t: [0.85, 2.1], kind: 'flash', at: 'R' },
  ],
  lyra: [ // Echo Vision: listens, then draws the echo out through the air
    { t: [0.6, 1.9], kind: 'ring', at: 'R', size: [0.1, 0.8] },
    { t: [1.0, 2.2], kind: 'ring', at: 'R', size: [0.1, 1.0] },
    { t: [0.6, 3.2], kind: 'orb', at: 'R', size: [0.12, 0.34] },
    { t: [1.7, 3.3], kind: 'sparks', at: 'R', move: 'rise' },
    { t: [1.8, 3.2], kind: 'runes', at: 'chest', size: [0.7, 2.3] },
    { t: [2.2, 3.1], kind: 'ring', at: 'floor', size: [0.4, 2.8], flat: true },
    { t: [1.8, 2.9], kind: 'flash', at: 'R' },
  ],
  darius: [ // Terrain Scan: a pulse through the ground finds the way
    { t: [0.7, 1.6], kind: 'ring', at: 'floor', size: [0.2, 2.2], flat: true },
    { t: [1.0, 1.9], kind: 'ring', at: 'floor', size: [0.2, 2.8], flat: true },
    { t: [1.3, 2.4], kind: 'runes', at: 'floor', size: [0.4, 3.2], flat: true },
    { t: [0.6, 1.8], kind: 'orb', at: 'R', size: [0.2, 0.4] },
    { t: [0.8, 2.6], kind: 'sparks', at: 'floor', move: 'rise' },
    { t: [2.3, 3.0], kind: 'orb', at: 'R', size: [0.3, 0.12] },
    { t: [0.7, 2.0], kind: 'flash', at: 'floor' },
  ],
};

const TAU = Math.PI * 2;
const MAX = 240;
/** In at the start, out at the end, 0..1. */
const envelope = (u: number, rise = 0.18, fall = 0.35) => Math.min(1, u / rise, (1 - u) / fall);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Live { cue: Cue; obj?: THREE.Object3D; tick?: number; fired?: boolean }

export class PowerFx {
  private group = new THREE.Group();
  private live: Live[] = [];
  private time = -1;
  private light: THREE.PointLight | null;
  private rate = 1;
  private points: THREE.Points;
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private span = new Float32Array(MAX).fill(1);
  private tint: THREE.Color[] = Array.from({ length: MAX }, () => new THREE.Color());
  private next = 0;
  private bones: Record<'L' | 'R', THREE.Object3D | null> = { L: null, R: null };
  private accent = new THREE.Color();
  private cues: Cue[] = [];

  /** `parent` is the group that turns with the hero; its units are metres. */
  constructor(private parent: THREE.Object3D, private density = 1, lit = true) {
    this.light = lit ? new THREE.PointLight(0xffffff, 0, 5, 1.6) : null; // present from the start: adding a light later stalls on new shaders
    if (this.light) this.group.add(this.light);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.055, map: art('dot'), vertexColors: true, ...additive }));
    this.points.frustumCulled = false;
    this.group.add(this.points);
    parent.add(this.group);
  }

  /** Point the effects at a hero's model. */
  bind(id: string, accent: string, model: THREE.Object3D): void {
    this.stop();
    this.cues = POWER_CUES[id] ?? [];
    this.accent.set(accent);
    this.bones = { L: model.getObjectByName('LeftHand') ?? null, R: model.getObjectByName('RightHand') ?? null };
    this.light?.color.copy(this.accent);
  }

  get playing(): boolean { return this.time >= 0; }

  /** `from`: seconds into the move to begin at; `rate`: how fast it runs. */
  play(from = 0, rate = 1): void {
    this.stop();
    this.time = from;
    this.rate = rate;
    this.live = this.cues.map((cue) => ({ cue }));
  }

  stop(): void {
    this.time = -1;
    for (const l of this.live) this.drop(l);
    this.live = [];
    if (this.light) this.light.intensity = 0;
    this.life.fill(0);
    this.col.fill(0);
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  dispose(): void {
    this.stop();
    this.group.removeFromParent();
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }

  update(dt: number): void {
    if (this.time < 0) return;
    dt *= this.rate;
    this.time += dt;
    let flash = 0;
    let busy = false;
    for (const l of this.live) {
      const [a, b] = l.cue.t;
      if (this.time < b) busy = true;
      const u = (this.time - a) / (b - a);
      if (u < 0) continue;
      if (u >= 1) { this.drop(l); continue; }
      if (l.cue.kind !== 'flash') this.run(l, u, dt);
      else if (this.light) { flash = Math.max(flash, envelope(u)); this.spot(l.cue.at, this.light.position); this.light.position.z += 0.5; }
    }
    if (this.light) this.light.intensity = flash * 6;
    const alive = this.moveParticles(dt);
    if (!busy && !alive) this.stop();
  }

  // ------------------------------------------------------------------ cues

  private spot(at: Spot, out: THREE.Vector3): THREE.Vector3 {
    if (at === 'mid') { const r = this.spot('R', new THREE.Vector3()); return this.spot('L', out).lerp(r, 0.5); }
    if (at === 'L' || at === 'R') {
      const hand = this.bones[at];
      if (!hand) return out.set(at === 'L' ? 0.4 : -0.4, 1.1, 0.3);
      hand.getWorldPosition(out);
      // the bone is the wrist: the palm is a little further along
      const tip = hand.localToWorld(new THREE.Vector3(0, 1, 0)).sub(out).normalize();
      const scale = this.parent.getWorldScale(new THREE.Vector3()).x;
      return this.parent.worldToLocal(out.addScaledVector(tip, 0.09 * scale));
    }
    const [x, y, z] = ({ chest: [0, 1.25, 0.25], floor: [0, 0.02, 0], front: [0, 1.4, 1], sky: [-0.7, 3.4, -0.3] } as const)[at];
    return out.set(x, y, z);
  }

  private run(l: Live, u: number, dt: number): void {
    const { cue } = l;
    const color = cue.color !== undefined ? new THREE.Color(cue.color) : this.accent;
    const k = envelope(u);
    const [s0, s1] = cue.size ?? [0.3, 0.6];
    const ease = 1 - Math.pow(1 - u, 2.6);
    switch (cue.kind) {
      case 'orb': {
        const o = (l.obj ??= this.add(sprite('glow', color))) as THREE.Sprite;
        const size = THREE.MathUtils.lerp(s0, s1, u) * (0.92 + Math.random() * 0.16);
        o.scale.setScalar(size * 1.7);
        this.spot(cue.at, o.position);
        o.position.z += 0.04;
        o.material.opacity = k;
        break;
      }
      case 'ring': case 'clock': case 'runes': case 'rays': {
        const o = (l.obj ??= this.add(disc(cue.kind, color))) as THREE.Mesh;
        const size = THREE.MathUtils.lerp(s0, s1, ease);
        o.scale.setScalar(size);
        this.spot(cue.at, o.position);
        if (cue.flat) { o.rotation.set(-Math.PI / 2, 0, this.time * 0.8); o.position.y = 0.03; } else {
          o.rotation.set(0, 0, cue.kind === 'clock' ? -this.time * 1.6 : this.time * 0.5);
          o.position.z += cue.kind === 'rays' ? -0.7 : s1 > 1.5 ? -0.75 : 0.12; // the big ones open behind the hero, clear of the face
        }
        (o.material as THREE.MeshBasicMaterial).opacity = k * (cue.kind === 'rays' ? 0.75 : 0.95);
        break;
      }
      case 'bolt': {
        l.tick = (l.tick ?? 0) - dt;
        if (l.tick > 0 && l.obj) break;
        l.tick = 0.055;
        this.drop(l);
        const a = this.spot(cue.at, new THREE.Vector3()), b = this.spot(cue.to ?? 'floor', new THREE.Vector3());
        if (cue.at === 'sky') a.x += b.x + rnd(-0.25, 0.25);
        if (cue.to === 'floor') b.set(a.x + rnd(-0.5, 0.2), 0, a.z + rnd(0.1, 0.5));
        l.obj = this.add(bolt(a, b, color));
        break;
      }
      case 'shade': {
        const o = (l.obj ??= this.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: art('smoke'), color: 0x0b0316, transparent: true, depthWrite: false })))) as THREE.Sprite;
        this.spot(cue.at, o.position);
        o.position.z = -0.9;
        o.scale.setScalar(THREE.MathUtils.lerp(s0, s1, ease));
        o.material.rotation = this.time * 0.35;
        o.material.opacity = k * 0.95;
        break;
      }
      case 'smoke': {
        const g = (l.obj ??= this.add(cloud(cue.at === 'floor' ? 16 : 7))) as THREE.Group;
        const p = this.spot(cue.at, new THREE.Vector3());
        g.children.forEach((c, i) => {
          const s = c as THREE.Sprite, ph = (i / g.children.length) * TAU, floor = cue.at === 'floor';
          const r = floor ? 0.5 + 0.2 * Math.sin(this.time * 1.7 + i * 2) : 0.1;
          const a = ph + this.time * (floor ? 1.5 : 3.2);
          const want = new THREE.Vector3(p.x + Math.cos(a) * r, p.y + (floor ? 0.1 + 0.95 * ((i * 0.37 + this.time * 0.3) % 1) : Math.sin(a * 1.3) * 0.08), p.z + Math.sin(a) * r - (floor ? 0 : 0.28)); // behind the hands, so it never hides the face
          // trails behind the hand like real smoke
          if (s.userData.set) s.position.lerp(want, Math.min(1, dt * (floor ? 8 : 10 - i))); else { s.position.copy(want); s.userData.set = true; }
          s.scale.setScalar((floor ? 0.85 : 0.5) * (0.85 + 0.2 * Math.sin(this.time * 2 + i)));
          s.material.rotation = a * 0.6;
          s.material.opacity = k * (floor ? 0.8 * (1 - ((i * 0.37 + this.time * 0.3) % 1)) : 0.85);
        });
        break;
      }
      case 'vines': {
        const g = (l.obj ??= this.add(vines(color))) as THREE.Group;
        const grow = Math.min(1, u / 0.5), fade = Math.min(1, (1 - u) / 0.22);
        for (const c of g.children) {
          const m = c as THREE.Mesh;
          if (m.userData.count) m.geometry.setDrawRange(0, Math.floor((m.userData.count * grow) / 6) * 6);
          else { const at = m.userData.at as number; m.scale.setScalar(THREE.MathUtils.smoothstep(grow, at, Math.min(1, at + 0.12)) * (m.userData.size as number)); }
          (m.material as THREE.MeshStandardMaterial).opacity = fade;
        }
        break;
      }
      case 'shards': {
        const g = (l.obj ??= this.add(shards(color))) as THREE.Group;
        // drift in, hang perfectly still while he holds the moment, then fall away
        const held = THREE.MathUtils.smoothstep(this.time, 1.15, 1.4) * (1 - THREE.MathUtils.smoothstep(this.time, 2.55, 2.65));
        l.tick = (l.tick ?? 0) + dt * (1 - held);
        const fall = Math.max(0, this.time - 2.6);
        g.children.forEach((c, i) => {
          const a = (i / g.children.length) * TAU + l.tick! * 1.4;
          c.position.set(Math.cos(a) * 0.72, 0.45 + ((i * 0.618) % 1) * 1.35 - fall * fall * 5, Math.sin(a) * 0.6);
          c.rotation.set(l.tick! * 3 + i, l.tick! * 2, 0);
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = k * 0.85;
        });
        break;
      }
      case 'burst':
        if (!l.fired) { l.fired = true; for (let i = 0; i < 55 * this.density; i++) this.emit(cue.at, 'out', color, 2.4); }
        break;
      case 'sparks': {
        l.tick = (l.tick ?? 0) + dt * 55 * this.density;
        while (l.tick >= 1) { l.tick--; this.emit(cue.at, cue.move ?? 'rise', color, 1); }
        break;
      }
    }
  }

  // ------------------------------------------------------------------ particles

  private emit(at: Spot, move: NonNullable<Cue['move']>, color: THREE.Color, power: number): void {
    const i = this.next; this.next = (this.next + 1) % MAX;
    const p = this.spot(at, new THREE.Vector3()), v = new THREE.Vector3();
    const dir = new THREE.Vector3().randomDirection();
    let span = rnd(0.5, 1.1);
    if (move === 'gather') { p.addScaledVector(dir, rnd(0.5, 0.9)); span = rnd(0.35, 0.6); v.copy(dir).multiplyScalar(-0.7 / span); } else if (move === 'out') v.copy(dir).multiplyScalar(rnd(0.5, 1.1) * power);
    else if (move === 'fall') { v.copy(dir).multiplyScalar(rnd(0.3, 0.9)); v.y += 0.6; } else {
      const a = Math.random() * TAU, r = at === 'floor' ? rnd(0.35, 0.85) : 0.06;
      p.x += Math.cos(a) * r; p.z += Math.sin(a) * r;
      if (move === 'swirl') v.set(-Math.sin(a) * 1.2, rnd(0.7, 1.4), Math.cos(a) * 1.2); else v.set(rnd(-0.1, 0.1), rnd(0.4, 1.1), rnd(-0.1, 0.1));
      span = rnd(0.7, 1.4);
    }
    p.toArray(this.pos, i * 3); v.toArray(this.vel, i * 3);
    this.life[i] = this.span[i] = span;
    this.tint[i].copy(color).lerp(new THREE.Color(0xffffff), Math.random() * 0.35);
    this.fallers[i] = move === 'fall' || (move === 'out' && power > 1) ? 1 : 0;
    this.swirlers[i] = move === 'swirl' ? 1 : 0;
  }
  private fallers = new Uint8Array(MAX);
  private swirlers = new Uint8Array(MAX);

  private moveParticles(dt: number): boolean {
    let alive = false;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const j = i * 3, k = Math.max(0, this.life[i] / this.span[i]);
      if (this.fallers[i]) this.vel[j + 1] -= 3.4 * dt;
      if (this.swirlers[i]) { // stay on the circle round the hero
        const x = this.pos[j], z = this.pos[j + 2], r = Math.hypot(x, z) || 1;
        this.vel[j] = (-z / r) * 1.5; this.vel[j + 2] = (x / r) * 1.5;
      }
      for (let c = 0; c < 3; c++) this.pos[j + c] += this.vel[j + c] * dt;
      if (this.pos[j + 1] < 0.02) this.pos[j + 1] = 0.02;
      const f = Math.min(1, (1 - k) * 8) * k;
      this.col[j] = this.tint[i].r * f; this.col[j + 1] = this.tint[i].g * f; this.col[j + 2] = this.tint[i].b * f;
      alive = true;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    return alive;
  }

  // ------------------------------------------------------------------ pieces

  private add<T extends THREE.Object3D>(o: T): T { this.group.add(o); return o; }

  private drop(l: Live): void {
    if (!l.obj) return;
    l.obj.removeFromParent();
    l.obj.traverse((o) => { // textures are shared and kept
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    l.obj = undefined;
  }
}

/** Adds light without touching the canvas's own transparency, so glows brighten the painting behind instead of darkening it. */
export const additive = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;

function sprite(name: Art, color: THREE.Color): THREE.Sprite {
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: art(name), color, ...additive }));
}

function disc(name: 'ring' | 'clock' | 'runes' | 'rays', color: THREE.Color): THREE.Mesh {
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: art(name), color: new THREE.Color(color.r ** 1.8, color.g ** 1.8, color.b ** 1.8), side: THREE.DoubleSide, forceSinglePass: true, ...additive }));
}

function cloud(n: number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: art('smoke'), color: i % 3 === 2 ? 0x5a22a8 : 0x0d0418, transparent: true, depthWrite: false })));
  return g;
}

/** A jagged ribbon facing the player: a white core inside a wide coloured glow, with two forks. */
function bolt(a: THREE.Vector3, b: THREE.Vector3, color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const line = (from: THREE.Vector3, to: THREE.Vector3, wide: number) => {
    const len = from.distanceTo(to), n = Math.max(5, Math.round(len * 7)), pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n), j = i === 0 || i === n ? 0 : Math.min(0.13, len * 0.12);
      p.x += rnd(-j, j); p.y += rnd(-j, j) * 0.6; p.z += rnd(-j, j) * 0.4;
      pts.push(p);
    }
    for (const [w, c, o] of [[wide * 5, color, 0.35], [wide, new THREE.Color(0xffffff), 1]] as const) {
      const v: number[] = [], ix: number[] = [];
      pts.forEach((p, i) => {
        const d = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p), side = new THREE.Vector3(-d.y, d.x, 0).normalize().multiplyScalar((w / 2) * (1 - 0.6 * (i / n)));
        v.push(p.x + side.x, p.y + side.y, p.z, p.x - side.x, p.y - side.y, p.z);
        if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      geo.setIndex(ix);
      g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, opacity: o, side: THREE.DoubleSide, forceSinglePass: true, ...additive })));
    }
    return pts;
  };
  const main = line(a, b, 0.022);
  if (main.length > 8) for (let f = 0; f < 2; f++) {
    const s = main[Math.floor(rnd(2, main.length - 3))];
    line(s, s.clone().add(new THREE.Vector3(rnd(-0.5, 0.5), -rnd(0.2, 0.5), 0)), 0.011);
  }
  return g;
}

function vines(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Color(0x3f6b2a), leafC = new THREE.Color(0x6fae3f).lerp(color, 0.25);
  for (let v = 0; v < 3; v++) {
    const pts: THREE.Vector3[] = [], h = 1.25 + v * 0.22;
    for (let i = 0; i <= 26; i++) { const u = i / 26, a = v * 2.1 + u * TAU * 1.15, r = 0.62 - u * 0.12 + Math.sin(u * 9 + v) * 0.03; pts.push(new THREE.Vector3(Math.cos(a) * r, u * h, Math.sin(a) * r)); }
    const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 90, 0.016 - v * 0.002, 5);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: stem, emissive: color, emissiveIntensity: 0.12, roughness: 0.8, transparent: true }));
    m.userData.count = geo.index!.count; geo.setDrawRange(0, 0);
    g.add(m);
    for (let i = 1; i < 12; i++) {
      const u = i / 12, leaf = new THREE.Mesh(leafShape(), new THREE.MeshStandardMaterial({ color: leafC, emissive: color, emissiveIntensity: 0.15, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.7, transparent: true }));
      leaf.position.copy(curve.getPoint(u));
      leaf.rotation.set(rnd(-0.6, 0.6), Math.atan2(leaf.position.x, leaf.position.z), i % 2 ? 0.9 : -0.9);
      leaf.scale.setScalar(0);
      leaf.userData = { at: u * 0.95, size: rnd(0.8, 1.3) };
      g.add(leaf);
    }
  }
  return g;
}

function leafShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.quadraticCurveTo(0.05, 0.05, 0, 0.13); s.quadraticCurveTo(-0.05, 0.05, 0, 0);
  return new THREE.ShapeGeometry(s, 4);
}

function shards(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(rnd(0.022, 0.05)), new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color(0xffffff), Math.random() * 0.4), ...additive }));
    m.scale.y = 1.9;
    g.add(m);
  }
  return g;
}

/** One of everything the powers can show, for the warm-up behind the loading screen. */
export function powerSamples(): THREE.Object3D {
  const g = new THREE.Group(), c = new THREE.Color(0xffffff);
  new PowerFx(g, 0, false); // the sparks
  g.add(sprite('glow', c), cloud(1), vines(c), shards(c), bolt(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), c));
  for (const kind of ['ring', 'clock', 'runes', 'rays'] as const) g.add(disc(kind, c));
  return g;
}

// ------------------------------------------------------------------ drawn textures, made once

type Art = 'dot' | 'glow' | 'smoke' | 'ring' | 'clock' | 'runes' | 'rays';
const made = new Map<Art, THREE.Texture>();

function art(name: Art): THREE.Texture {
  const have = made.get(name);
  if (have) return have;
  const size = name === 'dot' ? 32 : name === 'glow' ? 128 : name === 'smoke' ? 128 : 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!, h = size / 2;
  const radial = (stops: [number, string][]) => { const g = c.createRadialGradient(h, h, 0, h, h, h); stops.forEach(([o, s]) => g.addColorStop(o, s)); c.fillStyle = g; c.fillRect(0, 0, size, size); };
  const circle = (r: number, w: number, a: number) => { c.beginPath(); c.arc(h, h, r * h, 0, TAU); c.lineWidth = w; c.strokeStyle = `rgba(255,255,255,${a})`; c.stroke(); };
  const ray = (ang: number, r0: number, r1: number, w: number, a: number) => { c.beginPath(); c.moveTo(h + Math.cos(ang) * r0 * h, h + Math.sin(ang) * r0 * h); c.lineTo(h + Math.cos(ang) * r1 * h, h + Math.sin(ang) * r1 * h); c.lineWidth = w; c.strokeStyle = `rgba(255,255,255,${a})`; c.stroke(); };
  if (name === 'dot') radial([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]);
  if (name === 'glow') radial([[0, 'rgba(255,255,255,1)'], [0.14, 'rgba(255,255,255,0.75)'], [0.4, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]);
  if (name === 'smoke') for (let i = 0; i < 26; i++) {
    const a = Math.random() * TAU, r = Math.random() * h * 0.5, q = h * rnd(0.22, 0.48), x = h + Math.cos(a) * r, y = h + Math.sin(a) * r;
    const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,0.34)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, size, size);
  }
  if (name === 'ring') { circle(0.94, 5, 1); circle(0.94, 18, 0.22); circle(0.86, 2, 0.5); }
  if (name === 'clock') {
    circle(0.95, 6, 1); circle(0.95, 20, 0.2); circle(0.8, 2, 0.6); circle(0.42, 2, 0.45);
    for (let i = 0; i < 60; i++) ray((i / 60) * TAU, i % 5 ? 0.88 : 0.8, 0.94, i % 5 ? 2 : 6, i % 5 ? 0.6 : 1);
    ray(-Math.PI / 2, 0, 0.7, 7, 1); ray(0.35, 0, 0.5, 9, 1); circle(0.05, 9, 1);
  }
  if (name === 'runes') {
    circle(0.95, 4, 0.9); circle(0.72, 3, 0.8); circle(0.95, 14, 0.18);
    c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 16; i++) {
      c.save(); c.translate(h, h); c.rotate((i / 16) * TAU); c.translate(0, -0.835 * h);
      const q = 15; c.beginPath(); // simple angular marks, a different one each time
      c.moveTo(-q * 0.6, q); c.lineTo(-q * 0.6 + (i % 3) * 5, -q); if (i % 2) c.lineTo(q * 0.6, 0); if (i % 4 < 2) { c.moveTo(q * 0.5, -q); c.lineTo(q * 0.5, q); } if (i % 5 === 0) c.lineTo(-q * 0.4, 0);
      c.stroke(); c.restore();
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 2) / 6) * TAU; c.beginPath(); c.moveTo(h + Math.cos(a) * h * 0.72, h + Math.sin(a) * h * 0.72); c.lineTo(h + Math.cos(b) * h * 0.72, h + Math.sin(b) * h * 0.72); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.45)'; c.stroke(); }
  }
  if (name === 'rays') {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + rnd(-0.06, 0.06), w = rnd(0.012, 0.05), r = rnd(0.55, 1);
      const g = c.createRadialGradient(h, h, 0, h, h, h * r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(h, h); c.arc(h, h, h * r, a - w, a + w); c.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  made.set(name, t);
  return t;
}
