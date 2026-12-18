import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import type { GraphicsPreset } from '../config/graphics';

/** Cinematic grade in linear HDR: saturation, split-toning, vignette, lens fringe, film grain. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uSat: { value: 1.08 },
    uLift: { value: new THREE.Color(0.93, 1.0, 1.04) },
    uGain: { value: new THREE.Color(1.05, 1.0, 0.94) },
    uVignette: { value: 0.32 },
    uGrain: { value: 0.035 },
    uFringe: { value: 0.0018 },
    uEcho: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAspect, uSat, uVignette, uGrain, uFringe, uEcho;
    uniform vec3 uLift, uGain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      vec2 off = d * uFringe * dot(d,d) * 8.0;
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, base.g, texture2D(tDiffuse, vUv - off).b);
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

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, preset: GraphicsPreset, noAO: THREE.Object3D[]) {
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
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.42, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  setSize(w: number, h: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.grade.uniforms.uAspect.value = w / h;
  }

  /** Era-specific grade: Present cooler/misty, Past warmer/golden. */
  setEraBlend(t: number): void {
    const u = this.grade.uniforms;
    (u.uLift.value as THREE.Color).setRGB(0.93 + 0.07 * t, 1.0, 1.04 - 0.08 * t);
    (u.uGain.value as THREE.Color).setRGB(1.04 + 0.04 * t, 1.0 + 0.01 * t, 0.95 - 0.05 * t);
    this.bloom.strength = 0.42 + 0.12 * t;
  }

  /** Echo Sight strength 0..1 (desaturate the world, keep glowing echoes). */
  setEcho(strength: number): void {
    this.grade.uniforms.uEcho.value = strength;
  }

  render(time: number, reduceMotion: boolean): void {
    this.grade.uniforms.uTime.value = reduceMotion ? 0 : time;
    this.composer.render();
  }

  /** Drop the most expensive effect first (used by adaptive quality). Returns false when nothing is left to drop. */
  degrade(): boolean {
    if (this.ao && this.ao.enabled) { this.ao.enabled = false; return true; }
    if (this.bloom.enabled) { this.bloom.enabled = false; return true; }
    return false;
  }

  dispose(): void {
    this.composer.dispose();
  }
}
