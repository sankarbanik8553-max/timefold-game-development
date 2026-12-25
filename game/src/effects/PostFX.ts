import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import type { GraphicsPreset } from '../config/graphics';

/** Cinematic grade in linear HDR: saturation, split-toning, vignette, a little film grain. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uSat: { value: 1.02 },
    uLift: { value: new THREE.Color(0.93, 1.0, 1.04) },
    uGain: { value: new THREE.Color(1.05, 1.0, 0.94) },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.012 },
    uEcho: { value: 0 },
    uPixel: { value: new THREE.Vector2(1 / 800, 1 / 360) },
    /** Fine detail brought out (0 = off). */
    uSharp: { value: 0.18 },
    /** Light and dark pulled apart around middle grey. */
    uDepth: { value: 1.05 },
    /** The sun on the screen (0..1) and how strongly its rays reach in. */
    uSun: { value: new THREE.Vector3(0.5, 0.5, 0) },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAspect, uSat, uVignette, uGrain, uEcho, uSharp, uDepth;
    uniform vec2 uPixel; uniform vec3 uSun;
    uniform vec3 uLift, uGain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    vec3 soft(vec3 c){ return c / (1.0 + dot(c, vec3(0.3333))); }
    void main(){
      vec2 d = vUv - 0.5;
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;
      if (uSharp > 0.0) {
        // compared in a compressed range, so bright edges get no halo; strongest where the picture is calm
        vec3 c = soft(col), n = soft(texture2D(tDiffuse, vUv + vec2(0.0, uPixel.y)).rgb), s = soft(texture2D(tDiffuse, vUv - vec2(0.0, uPixel.y)).rgb),
          e = soft(texture2D(tDiffuse, vUv + vec2(uPixel.x, 0.0)).rgb), w = soft(texture2D(tDiffuse, vUv - vec2(uPixel.x, 0.0)).rgb);
        vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
        vec3 crisp = clamp(c + (c * 4.0 - n - s - e - w) * 0.25 * uSharp * (1.0 - smoothstep(0.1, 0.6, hi - lo)), lo * 0.8, hi * 1.12);
        col *= (crisp + 1e-4) / (c + 1e-4);
      }
      if (uSun.z > 0.001) {
        // rays: what is bright towards the sun shines on along the line to it
        vec2 step = (uSun.xy - vUv) / 14.0;
        vec2 at = vUv + step * hash(vUv * 997.0);
        vec3 rays = vec3(0.0);
        for (int i = 0; i < 14; i++) { vec3 r = texture2D(tDiffuse, clamp(at, 0.001, 0.999)).rgb; rays += min(max(r - 0.85, 0.0), 1.6) * (1.0 - float(i) / 20.0); at += step; }
        col += rays / 14.0 * uSun.z;
      }
      float grey = max(dot(col, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      col *= pow(grey / 0.18, uDepth - 1.0);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col *= mix(uLift, uGain, clamp(l / (l + 0.6), 0.0, 1.0));
      // Echo Sight: the living world fades to a cool, desaturated memory;
      // bright (emissive) echoes keep their colour so they read clearly.
      float keep = smoothstep(0.75, 2.2, l);
      vec3 memory = vec3(l) * vec3(0.72, 0.8, 1.12) * 0.82;
      col = mix(col, mix(memory, col, keep), uEcho * 0.7);
      vec2 dv = d; dv.x *= uAspect;
      col *= mix(1.0 - uVignette, 1.0, smoothstep(0.95, 0.28, length(dv)));
      col += (hash(vUv * 1024.0 + fract(uTime) * 61.0) - 0.5) * uGrain * (l + 0.04);
      gl_FragColor = vec4(max(col, 0.0), base.a);
    }`,
};

/** Toggles object visibility between passes (keeps light shafts/particles/grass out of the AO normal pass). */
class VisibilityPass extends Pass {
  constructor(private objects: THREE.Object3D[], private visible: boolean) {
    super();
    this.needsSwap = false;
  }
  render(): void {
    for (const o of this.objects) o.visible = this.visible ? (o.userData.wasVisible ?? true) : ((o.userData.wasVisible = o.visible), false);
  }
}

/**
 * Post-processing chain, scaled by preset:
 *  - low:    none (direct render, cheapest path for weak phones)
 *  - medium: HDR + bloom + grade
 *  - high:   HDR + MSAA + GTAO ambient occlusion + bloom + grade
 */
export class PostFX {
  readonly composer: EffectComposer;
  private grade: ShaderPass;
  private bloom: UnrealBloomPass;
  private ao: GTAOPass | null = null;
  private sunAt = new THREE.Vector3();

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, private camera: THREE.PerspectiveCamera, preset: GraphicsPreset, noAO: THREE.Object3D[]) {
    const size = renderer.getSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: preset.msaaSamples });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    if (preset.ambientOcclusion) {
      this.composer.addPass(new VisibilityPass(noAO, false));
      this.ao = new GTAOPass(scene, camera, size.x, size.y);
      this.ao.blendIntensity = 0.85;
      this.ao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.4, thickness: 1.5, scale: 1.1, samples: 12 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.composer.addPass(this.ao);
      this.composer.addPass(new VisibilityPass(noAO, true));
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.2, 0.4, 1);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  setSize(w: number, h: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.grade.uniforms.uAspect.value = w / h;
    (this.grade.uniforms.uPixel.value as THREE.Vector2).set(1 / (w * pixelRatio), 1 / (h * pixelRatio));
  }

  private sun: THREE.Vector3 | null = null;
  private sunPower = 0;
  /** Rays from a sun that can be seen (`dir`: towards it), or none. */
  setSun(dir: THREE.Vector3 | null, power = 0.5): void { this.sun = dir; if (!this.raysOff) this.sunPower = power; }
  private raysOff = false;

  /** Era-specific grade: Present cooler/misty, Past warmer/golden. */
  setEraBlend(t: number): void {
    const u = this.grade.uniforms;
    (u.uLift.value as THREE.Color).setRGB(0.93 + 0.07 * t, 1.0, 1.04 - 0.08 * t);
    (u.uGain.value as THREE.Color).setRGB(1.04 + 0.04 * t, 1.0 + 0.01 * t, 0.95 - 0.05 * t);
    this.bloom.strength = 0.2 + 0.05 * t;
  }

  /** Echo Sight strength 0..1 (desaturate the world, keep glowing echoes). */
  setEcho(strength: number): void {
    this.grade.uniforms.uEcho.value = strength;
  }

  render(time: number, reduceMotion: boolean): void {
    this.grade.uniforms.uTime.value = reduceMotion ? 0 : time;
    const s = this.grade.uniforms.uSun.value as THREE.Vector3;
    s.z = 0;
    if (this.sun && this.sunPower > 0) {
      const p = this.sunAt.copy(this.sun).multiplyScalar(300).add(this.camera.position).project(this.camera);
      if (p.z < 1) s.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, this.sunPower * (1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x), Math.abs(p.y)), 0.8, 1.7)));
    }
    this.composer.render();
  }

  /** Drop the most expensive effect first (used by adaptive quality). Returns false when nothing is left to drop. */
  degrade(): boolean {
    if (this.ao && this.ao.enabled) { this.ao.enabled = false; return true; }
    if (this.sun && !this.raysOff) { this.raysOff = true; this.sunPower = 0; return true; }
    if (this.bloom.enabled) { this.bloom.enabled = false; return true; }
    return false;
  }

  dispose(): void {
    this.composer.dispose();
  }
}
