/**
 * The world map as a real place (three.js): a camera flies over the land and the page's level
 * markers and region names are pinned to it. Panning and zooming come from usePanZoom, in the
 * same map pixels as before, so dragging moves the ground under the finger one to one.
 *
 * low: coarser ground, no shadows, 30 pictures a second; medium: shadows; high: full pixel ratio.
 */
import * as THREE from 'three';
import { MAP_HEIGHT, MAP_WIDTH } from '../../data/regions';
import { LEVELS } from '../../data/levels';
import type { Quality } from '../../lobby/LobbyStage';
import type { View } from '../../utils/usePanZoom';
import { buildClouds, buildGround, buildLake, CLOUD, DEEP, heightAt, loadLand, loadStuff, SUN, wx, wz, type Clock, type LandData } from './mapLand';
import { buildSights, type Sights } from './mapSights';

const FOV = 26;
export interface Pin { el: HTMLElement; x: number; y: number; lift: number; /** Names stay whole at the window's sides: half their width on screen. */ half?: number }

export class MapStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 10, 6000);
  private clock: Clock = { time: { value: 0 }, flash: { value: 0 } };
  private unit = { value: 2 };
  private land: LandData | null = null;
  private sights: Sights | null = null;
  private pins: Pin[] = [];
  private goal = { cx: MAP_WIDTH / 2, cy: MAP_HEIGHT / 2, s: 1 };
  private now: { cx: number; cy: number; s: number } | null = null;
  private glide = false;
  private size = { w: 1, h: 1 };
  private raf = 0;
  private last = 0;
  private gone = false;
  private wide = true;
  private stale = true;
  /** The way to each level, as points in the world. */
  private ways: Record<number, THREE.Vector3[]> = {};

  constructor(private host: HTMLElement, private quality: Quality, private calm: boolean, private built: number) {
    this.renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'map-3d';
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.setClearColor(CLOUD.haze);
    host.append(this.canvas);
  }

  /** Builds the land; rejects if a file is missing or the graphics chip refuses. */
  async load(): Promise<void> {
    const [land, stuff] = await Promise.all([loadLand(), loadStuff(this.renderer)]);
    if (this.gone) return;
    this.land = land;
    const low = this.quality === 'low';
    const sun = new THREE.DirectionalLight(0xffd2a0, 3.9);
    sun.position.copy(SUN).multiplyScalar(1100);
    if (!low) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      this.renderer.shadowMap.autoUpdate = false; // nothing that throws a shadow walks about: drawn once
      this.renderer.shadowMap.needsUpdate = true;
      sun.castShadow = true;
      sun.shadow.mapSize.setScalar(this.quality === 'high' ? 4096 : 2048);
      Object.assign(sun.shadow.camera, { left: -700, right: 700, top: 420, bottom: -420, near: 200, far: 2100 });
      sun.shadow.bias = -0.0012;
      sun.shadow.normalBias = 0.8;
    }
    this.scene.add(sun, new THREE.HemisphereLight(0xa6b6da, 0x6a5b4c, 1.2));
    this.sights = buildSights(land, stuff, this.clock, this.unit, !low, this.calm);
    this.scene.add(buildGround(land, stuff, this.clock, low ? 2 : 1), buildClouds(land, this.clock, low ? 6 : 11), buildLake(land, this.clock), this.road(land), this.sights.group);
    if (location.search.includes('mapdebug')) (window as unknown as { __map: MapStage }).__map = this;
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.gone) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The way from level to level: light running along the ground, and through the air between lands. */
  private road(d: LandData): THREE.Mesh {
    const pos: number[] = [], uv: number[] = [], open: number[] = [], index: number[] = [];
    let run = 0;
    for (let n = 2; n <= LEVELS.length; n++) {
      const a = LEVELS[n - 2].pos, b = LEVELS[n - 1].pos, own = d.legs[n];
      let line: THREE.Vector3[];
      if (own) line = own.map(([x, y]) => new THREE.Vector3(wx(x), heightAt(d, x, y) + 1.5, wz(y)));
      else {
        const p = new THREE.Vector3(wx(a.x), heightAt(d, a.x, a.y) + 1.5, wz(a.y)), q = new THREE.Vector3(wx(b.x), heightAt(d, b.x, b.y) + 1.5, wz(b.y));
        const up = p.distanceTo(q) * 0.22;
        line = new THREE.QuadraticBezierCurve3(p, p.clone().lerp(q, 0.5).setY(Math.max(p.y, q.y) + up), q).getPoints(36);
      }
      this.ways[n] = line;
      const start = pos.length / 3, w = n <= this.built ? 1.7 : 1.1;
      line.forEach((p, i) => {
        const t = line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]).setY(0).normalize();
        if (i) run += p.distanceTo(line[i - 1]);
        for (const s of [-1, 1]) { pos.push(p.x - t.z * s * w, p.y, p.z + t.x * s * w); uv.push(s, run); open.push(n <= this.built ? 1 : 0); }
        if (i) { const k = start + i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aOpen', new THREE.Float32BufferAttribute(open, 1));
    g.setIndex(index);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: this.clock.time },
      vertexShader: 'attribute float aOpen; varying vec2 vUv; varying float vO; void main() { vUv = uv; vO = aOpen; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vO; void main() {
        float e = 1.0 - vUv.x * vUv.x, go = fract(vUv.y / 9.0 - uTime * 0.9 * vO), dash = smoothstep(0.0, 0.12, go) * smoothstep(0.62, 0.5, go);
        vec3 c = mix(vec3(0.75, 0.83, 1.0), vec3(1.0, 0.8, 0.36), vO);
        gl_FragColor = vec4(c, e * mix(dash * 0.35, 0.3 + dash * 0.7, vO)); }`,
    }));
    m.renderOrder = 4; m.name = 'road';
    return m;
  }

  setPins(pins: Pin[]): void { this.pins = pins; this.stale = true; }

  resize(w: number, h: number, ratio: number): void {
    if (w < 2 || h < 2) return;
    this.size = { w, h };
    const cap = this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(ratio, cap));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.stale = true;
  }

  /** Where usePanZoom wants to be. */
  setView(v: View): void {
    const { w, h } = this.size;
    this.goal = { cx: (w / 2 - v.x) / v.s, cy: (h / 2 - v.y) / v.s, s: v.s };
    this.glide = v.animate && !this.calm && this.now !== null;
    this.stale = true;
    if (!this.glide) this.now = { ...this.goal };
  }

  private aim(): void {
    const c = this.now!, { w, h } = this.size;
    const fit = Math.min(w / MAP_WIDTH, h / MAP_HEIGHT);
    const k = Math.min(1, Math.max(0, (c.s / fit - 1) / 2.4)), near = c.s < fit ? 0 : k * k * (3 - 2 * k);
    const pitch = 0.98 - near * 0.36, far = h / (2 * Math.tan((FOV * Math.PI) / 360) * c.s);
    // looking a little inwards from either side: hills slide past each other as the view moves
    const turn = ((c.cx - MAP_WIDTH / 2) / MAP_WIDTH) * 0.24 * (0.4 + 0.6 * near);
    const at = new THREE.Vector3(wx(c.cx), 26 + near * 22, wz(c.cy) + (1 - near) * 12);
    this.camera.position.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch)).multiplyScalar(far).add(at);
    this.camera.lookAt(at);
    this.camera.near = Math.max(5, far * 0.25);
    this.camera.far = far + 3200;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.unit.value = c.s * 1.5 * this.renderer.getPixelRatio();
    this.wide = c.s < fit * 1.25;
  }

  /** Where a place on the map stands on the screen, in pixels. */
  place(x: number, y: number, lift = 0): [number, number] {
    return this.onScreen(new THREE.Vector3(wx(x), Math.max(0, heightAt(this.land!, x, y)) + lift, wz(y)));
  }
  private onScreen(v: THREE.Vector3): [number, number] {
    v.project(this.camera);
    return [((v.x + 1) / 2) * this.size.w, ((1 - v.y) / 2) * this.size.h];
  }

  /** One still picture of the whole map with the levels and roads on it (scripts/map/travel.mjs, for the game's travel map). */
  still(w: number, h: number, zoom: number, t: number) {
    cancelAnimationFrame(this.raf);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.size = { w, h };
    this.camera.aspect = w / h;
    this.now = { cx: MAP_WIDTH / 2, cy: MAP_HEIGHT / 2 - 16, s: zoom * Math.min(w / MAP_WIDTH, h / MAP_HEIGHT) };
    this.clock.time.value = t;
    this.aim();
    const road = this.scene.getObjectByName('road');
    if (road) road.visible = false; // the game draws the way itself, as far as the player has come
    this.renderer.render(this.scene, this.camera);
    return {
      picture: this.canvas.toDataURL('image/jpeg', 0.9),
      map: LEVELS.map((l) => [l.pos.x, l.pos.y]),
      spots: LEVELS.map((l) => this.place(l.pos.x, l.pos.y, 1)),
      ways: Object.entries(this.ways).map(([n, line]) => [Number(n), line.map((p) => this.onScreen(p.clone()))] as const),
    };
  }

  /** Puts every marker over its place on the ground. */
  private pin(): void {
    for (const p of this.pins) {
      let [x, y] = this.place(p.x, p.y, p.lift);
      const edge = (p.half ?? 0) + 6;
      if (p.half && x > 0 && x < this.size.w) x = Math.min(this.size.w - edge, Math.max(edge, x));
      const at = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      if (p.el.dataset.at !== at) { p.el.dataset.at = at; p.el.style.translate = at; }
    }
    this.host.dataset.still = String(!this.glide);
    this.host.dataset.at = this.now ? `${this.now.cx.toFixed(1)},${this.now.cy.toFixed(1)},${this.now.s.toFixed(3)}` : '';
  }

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = (ms - this.last) / 1000;
    if (this.last && dt < (this.quality === 'low' && !this.glide ? 0.031 : 0.012)) return;
    this.last = ms;
    if (!this.now || document.hidden) return;
    this.step(Math.min(0.4, Math.max(0, dt)));
  };

  private step(dt: number): void {
    if (this.calm && !this.stale) return; // nothing moves for players who asked for that: nothing to draw again
    this.stale = false;
    if (!this.calm) this.clock.time.value += dt;
    if (this.glide && this.now) {
      const k = 1 - Math.exp(-dt * 6.5), g = this.goal, n = this.now;
      n.cx += (g.cx - n.cx) * k; n.cy += (g.cy - n.cy) * k; n.s *= (g.s / n.s) ** k;
      if (Math.abs(g.cx - n.cx) + Math.abs(g.cy - n.cy) < 0.4 && Math.abs(g.s / n.s - 1) < 0.002) { this.now = { ...g }; this.glide = false; }
    }
    this.aim();
    this.pin();
    this.sights?.tick(this.clock.time.value, dt);
    this.renderer.render(this.scene, this.camera);
  }

  get settled(): boolean { return !this.glide && this.now !== null && this.land !== null; }
  get info() { return { calls: this.renderer.info.render.calls, tris: this.renderer.info.render.triangles, wide: this.wide }; }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) if (x) { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); }
    });
    if (this.land) Object.values(this.land.tex).forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
export { DEEP };
