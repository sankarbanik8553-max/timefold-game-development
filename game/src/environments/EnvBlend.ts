import * as THREE from 'three';

/** Turns the surrounding light from one age to the other in small steps, always in the same picture. */
export class EnvBlend {
  readonly target: THREE.WebGLCubeRenderTarget;
  private at = -1;
  private box: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;
  private eye: THREE.CubeCamera;

  constructor(private renderer: THREE.WebGLRenderer, a: THREE.CubeTexture, b: THREE.CubeTexture) {
    const mips = a.mipmaps as unknown as { width: number; height: number }[];
    const size = mips[0].width;
    this.target = new THREE.WebGLCubeRenderTarget(size, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
    for (const { width, height } of mips) (this.target.texture.mipmaps as unknown[]).push({ width, height });
    this.target.texture.name = 'EnvBlend';
    (this.target.texture as unknown as { isPMREMTexture: boolean }).isPMREMTexture = true;
    this.box = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({
      uniforms: { a: { value: a }, b: { value: b }, k: { value: 0 }, lod: { value: 0 } },
      vertexShader: THREE.ShaderChunk.cube_vert,
      fragmentShader: `uniform samplerCube a, b; uniform float k, lod; varying vec3 vWorldDirection;
        void main() { gl_FragColor = mix(textureCubeLodEXT(a, vWorldDirection, lod), textureCubeLodEXT(b, vWorldDirection, lod), k); }`,
      side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    }));
    this.eye = new THREE.CubeCamera(1, 10, this.target);
  }

  get texture(): THREE.CubeTexture { return this.target.texture; }

  /** 0: the first, 1: the second. Drawn again only when it has moved on by a visible step. */
  set(k: number): void {
    if (k === this.at || (k > 0 && k < 1 && Math.abs(k - this.at) < 0.07)) return;
    this.at = k;
    const u = this.box.material.uniforms, tone = this.renderer.toneMapping;
    u.k.value = k;
    this.renderer.toneMapping = THREE.NoToneMapping;
    const levels = this.target.texture.mipmaps.length;
    for (let lod = 0; lod < levels; lod++) {
      const n = this.target.width >> lod;
      u.lod.value = lod;
      this.target.viewport.set(0, 0, n, n);
      this.eye.activeMipmapLevel = lod;
      this.eye.update(this.renderer, this.box as unknown as THREE.Scene);
    }
    this.target.viewport.set(0, 0, this.target.width, this.target.width);
    this.renderer.toneMapping = tone;
  }

  dispose(): void {
    this.target.dispose();
    this.box.geometry.dispose();
    this.box.material.dispose();
  }
}
