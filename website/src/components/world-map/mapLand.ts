/**
 * The land of the 3D world map: ground shaped by scripts/map/bake.py, dressed in the game's own
 * photographed rock, grass and snow, standing in a sea of clouds.
 *
 * World units are map pixels: x = map x - 640, z = (map y - 360) * DEEP, y = metres up.
 */
import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

export const DEEP = 1.25;
export const COLS = 641, ROWS = 361;
export const wx = (mx: number) => mx - 640;
export const wz = (my: number) => (my - 360) * DEEP;

export interface LandData {
  heights: Float32Array;
  cover: ImageData;
  land: ImageData;
  legs: Record<string, [number, number][]>;
  tex: { normal: THREE.Texture; cover: THREE.Texture; land: THREE.Texture; noise: THREE.Texture };
}

const image = async (url: string): Promise<HTMLImageElement> => {
  const im = new Image();
  im.src = url;
  await im.decode();
  return im;
};
const pixels = (im: HTMLImageElement): ImageData => {
  const c = document.createElement('canvas');
  c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
};
const flat = (im: HTMLImageElement): THREE.Texture => {
  const t = new THREE.Texture(im);
  t.flipY = false;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
};

export async function loadLand(base = 'map/'): Promise<LandData> {
  const get = async (f: string) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
  const [raw, legs, normal, cover, land, noise] = await Promise.all([
    get('height.bin').then((r) => r.arrayBuffer()), get('roads.json').then((r) => r.json()),
    image(base + 'normal.webp'), image(base + 'cover.webp'), image(base + 'land.png'), image(base + 'noise.webp'),
  ]);
  const u = new Uint16Array(raw), heights = new Float32Array(u.length);
  if (u.length !== COLS * ROWS) throw new Error('height.bin has the wrong size');
  for (let i = 0; i < u.length; i++) heights[i] = (u[i] / 65535) * 320 - 60;
  const tex = { normal: flat(normal), cover: flat(cover), land: flat(land), noise: flat(noise) };
  tex.normal.anisotropy = 4;
  tex.noise.wrapS = tex.noise.wrapT = THREE.RepeatWrapping;
  return { heights, legs, cover: pixels(cover), land: pixels(land), tex };
}

/** Height of the ground at a map point. */
export function heightAt(d: LandData, mx: number, my: number): number {
  const x = Math.min(COLS - 1.001, Math.max(0, mx / 2)), y = Math.min(ROWS - 1.001, Math.max(0, my / 2));
  const j = Math.floor(x), i = Math.floor(y), u = x - j, v = y - i, h = d.heights;
  const at = i * COLS + j;
  return (h[at] * (1 - u) + h[at + 1] * u) * (1 - v) + (h[at + COLS] * (1 - u) + h[at + COLS + 1] * u) * v;
}
const px = (im: ImageData, mx: number, my: number, c: number) => im.data[(Math.min(im.height - 1, Math.max(0, Math.round(my))) * im.width + Math.min(im.width - 1, Math.max(0, Math.round(mx)))) * 4 + c];
/** Which land a map point belongs to (chapter number, 9 the Chrono Engine, 0 none). */
export const landOf = (d: LandData, mx: number, my: number) => Math.round(px(d.land, mx, my, 0) / 28);
export const onRoad = (d: LandData, mx: number, my: number) => px(d.cover, mx, my, 0) / 255;
export const sunAt = (d: LandData, mx: number, my: number) => px(d.cover, mx, my, 2) / 255;
export const waterAt = (d: LandData, mx: number, my: number) => px(d.land, mx, my, 2) > 6;

export type Stuff = 'cliff' | 'rock' | 'grass' | 'litter' | 'path' | 'snow' | 'paving' | 'masonry' | 'metal' | 'wood' | 'trees';
export type Stuffs = Record<Stuff, THREE.Texture>;
/** Used when a file cannot be read, so the map is never without colour. */
const PLAIN: Record<Stuff, number> = { cliff: 0x7d776e, rock: 0x85807a, grass: 0x5a6534, litter: 0x6a5a40, path: 0x7a664c, snow: 0xe6ebf2, paving: 0x8d8576, masonry: 0x9a9284, metal: 0x8a6a42, wood: 0x6c5238, trees: 0x3e5028 };

export async function loadStuff(renderer: THREE.WebGLRenderer, base = 'game/'): Promise<Stuffs> {
  const ktx = new KTX2Loader().setTranscoderPath(`${base}basis/`).detectSupport(renderer);
  const one = async (n: Stuff): Promise<[Stuff, THREE.Texture]> => {
    let t: THREE.Texture;
    try {
      t = await ktx.loadAsync(`${base}scenery/hd/${n === 'trees' ? n : `${n}-color`}.ktx2`);
    } catch {
      const c = new THREE.Color(PLAIN[n]).convertLinearToSRGB();
      t = new THREE.DataTexture(new Uint8Array([c.r * 255, c.g * 255, c.b * 255, 255]), 1, 1);
      t.needsUpdate = true;
      t.userData.plain = true;
    }
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return [n, t];
  };
  const all = Object.fromEntries(await Promise.all((Object.keys(PLAIN) as Stuff[]).map(one))) as Stuffs;
  ktx.dispose();
  return all;
}

export interface Clock { time: { value: number }; flash: { value: number } }
export const SUN = new THREE.Vector3(-0.66, 0.5, 0.36).normalize();
export const CLOUD = { lit: new THREE.Color(0xecd3bd), shade: new THREE.Color(0x4a5a80), haze: new THREE.Color(0x75839f) };

/** Ground nearer than the clouds only; what lies under them is never seen. */
export function buildGround(d: LandData, st: Stuffs, clock: Clock, step: number): THREE.Mesh {
  const cols = (COLS - 1) / step + 1, rows = (ROWS - 1) / step + 1;
  const pos = new Float32Array(cols * rows * 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const at = (i * cols + j) * 3;
    pos[at] = wx(j * 2 * step); pos[at + 1] = d.heights[i * step * COLS + j * step]; pos[at + 2] = wz(i * 2 * step);
  }
  const index: number[] = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, e = c + 1;
    if (Math.max(pos[a * 3 + 1], pos[b * 3 + 1], pos[c * 3 + 1], pos[e * 3 + 1]) < -30) continue;
    // split along the flatter diagonal: ridges stay ridges instead of saw teeth
    if (Math.abs(pos[a * 3 + 1] - pos[e * 3 + 1]) < Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) index.push(a, c, e, a, e, b);
    else index.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      tSlope: { value: d.tex.normal }, tCover: { value: d.tex.cover }, tLand: { value: d.tex.land }, tNoise: { value: d.tex.noise },
      tCliff: { value: st.cliff }, tRock: { value: st.rock }, tGrass: { value: st.grass }, tLitter: { value: st.litter }, tPath: { value: st.path }, tSnow: { value: st.snow }, tPaving: { value: st.paving },
      uTime: clock.time, uMist: { value: CLOUD.shade.clone().lerp(CLOUD.lit, 0.45) },
    });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vAt;
        uniform sampler2D tSlope, tCover, tLand, tNoise, tCliff, tRock, tGrass, tLitter, tPath, tSnow, tPaving;
        uniform float uTime; uniform vec3 uMist;
        vec3 gCover; vec3 gGlow; vec3 gUp;
        // the same photograph at two sizes: near it has grain, from afar it never shows its repeat
        vec3 twice(sampler2D t, vec2 p) { return texture2D(t, p * 0.043).rgb * (0.45 + 1.1 * texture2D(t, p * 0.0091 + 0.37).g / 0.42); }`)
      .replace('#include <map_fragment>', `
        vec2 mapUv = vec2((vAt.x + 640.0) / 1280.0, (vAt.z / ${DEEP.toFixed(2)} + 360.0) / 720.0);
        gUp = normalize(texture2D(tSlope, mapUv).xyz * 2.0 - 1.0);
        gCover = texture2D(tCover, mapUv).rgb;
        vec3 info = texture2D(tLand, mapUv).rgb;
        int which = int(texelFetch(tLand, ivec2(mapUv * vec2(textureSize(tLand, 0))), 0).r * 255.0 / 28.0 + 0.5);
        vec2 p = vAt.xz; float up = vAt.y; float steep = 1.0 - gUp.y;
        vec3 cloudy = texture2D(tNoise, p * 0.0045).rgb;
        vec2 side = abs(gUp.xz) / (abs(gUp.x) + abs(gUp.z) + 0.001);
        // rock faces are read from the side, so they never smear
        vec3 face = twice(tCliff, vec2(p.y, -up * 1.1)) * side.x + twice(tCliff, vec2(p.x, -up * 1.1)) * side.y;
        vec3 bare = twice(tRock, p);
        float bands = texture2D(tNoise, vec2(up * 0.021 + cloudy.r * 0.12, p.x * 0.0006)).b;
        face *= 0.72 + 0.56 * bands;
        vec3 ground; float cliffy = smoothstep(0.2, 0.42, steep + (cloudy.b - 0.5) * 0.12);
        gGlow = vec3(0.0);
        vec3 grass = mix(twice(tGrass, p), twice(tLitter, p) * vec3(0.8, 0.85, 0.6), smoothstep(0.45, 0.75, cloudy.r) * 0.6);
        if (which == 1) { ground = grass * mix(vec3(0.85, 1.0, 0.62), vec3(0.6, 0.86, 0.46), info.g); }
        else if (which == 2) { ground = mix(grass * vec3(0.9, 1.0, 0.75), twice(tPaving, p), smoothstep(0.4, 0.65, cloudy.b)); ground *= mix(vec3(1.0), vec3(0.45, 0.62, 0.6), smoothstep(34.5, 30.0, up)); }
        else if (which == 3) { ground = bare * vec3(0.95, 0.82, 0.98); face *= mix(vec3(1.12, 0.86, 0.94), vec3(0.8, 0.72, 1.05), bands); }
        else if (which == 4) { ground = mix(twice(tPaving, p) * vec3(1.05, 0.93, 0.76), grass * vec3(1.05, 0.95, 0.7), smoothstep(0.46, 0.66, cloudy.r)); face *= vec3(1.12, 0.96, 0.8); }
        else if (which == 5) { ground = mix(grass * vec3(0.62, 0.78, 0.6), bare * vec3(0.8, 0.8, 0.9), smoothstep(80.0, 125.0, up + cloudy.r * 30.0)); face *= vec3(0.78, 0.76, 0.88); }
        else if (which == 6) {
          ground = bare * 0.6; face *= vec3(0.5, 0.55, 0.66);
          float snow = smoothstep(0.74, 0.5, steep + (cloudy.b - 0.5) * 0.3) * smoothstep(34.0, 84.0, up + cloudy.r * 34.0);
          vec3 white = vec3(0.9, 0.96, 1.08) * (0.72 + 0.5 * texture2D(tSnow, p * 0.03).g);
          ground = mix(ground, white, snow); face = mix(face, white, snow * 0.92);
        }
        else if (which == 7) { ground = mix(twice(tPaving, p) * vec3(0.98, 1.02, 1.08), grass * 0.9, smoothstep(0.62, 0.74, cloudy.r)); face *= vec3(0.86, 0.88, 0.94); }
        else if (which == 8) {
          ground = bare * vec3(0.42, 0.36, 0.44); face *= vec3(0.5, 0.42, 0.52);
          float crack = smoothstep(0.62, 0.3, gCover.g) * smoothstep(30.0, 52.0, up);
          gGlow = vec3(0.95, 0.12, 0.5) * crack * (0.55 + 0.25 * sin(uTime * 0.9 + cloudy.r * 12.0));
        }
        else { ground = mix(grass * vec3(0.95, 1.0, 0.75), bare * 1.1, smoothstep(0.5, 0.7, cloudy.r)); }
        diffuseColor.rgb = mix(ground, face, cliffy);
        diffuseColor.rgb *= 1.0 - 0.32 * info.g * (which == 6 ? 0.35 : 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, twice(tPath, p) * (which == 6 ? vec3(1.0, 1.02, 1.08) : vec3(1.25, 1.1, 0.9)), gCover.r * 0.85);
        diffuseColor.rgb *= 0.95;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(gUp, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= gCover.b;
        reflectedLight.indirectDiffuse *= gCover.g;`)
      .replace('#include <opaque_fragment>', `outgoingLight += gGlow;
        // the feet of the land dissolve in the cloud sea
        outgoingLight = mix(outgoingLight, uMist, smoothstep(26.0, -16.0, vAt.y + (cloudy.g - 0.5) * 22.0));
        #include <opaque_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'ground';
  return mesh;
}

/** Many thin sheets, each cut where the cloud is lower: together they heap up like real cumulus. */
export function buildClouds(d: LandData, clock: Clock, layers: number): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(5200, 3800).rotateX(-Math.PI / 2);
  g.index = plane.index; g.attributes.position = plane.attributes.position;
  g.instanceCount = layers;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tNoise: { value: d.tex.noise }, uTime: clock.time, uFlash: clock.flash, uLit: { value: CLOUD.lit }, uShade: { value: CLOUD.shade }, uHaze: { value: CLOUD.haze } },
    vertexShader: `varying vec3 vAt; varying float vLayer;
      void main() { vLayer = (float(gl_InstanceID) + 0.5) / ${layers.toFixed(1)}; vAt = position + vec3(0.0, -24.0 + vLayer * 46.0, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`,
    fragmentShader: `varying vec3 vAt; varying float vLayer;
      uniform sampler2D tNoise; uniform float uTime, uFlash; uniform vec3 uLit, uShade, uHaze;
      float heap(vec2 p) {
        vec2 w = vec2(uTime * 0.0011, uTime * 0.0004);
        float a = texture2D(tNoise, p * 0.00068 + w).g, b = texture2D(tNoise, p * 0.0021 - w * 1.7).g, c = texture2D(tNoise, p * 0.00031 + w * 0.5).r, f = texture2D(tNoise, p * 0.0069 + w).g;
        return clamp((a * 0.6 + b * 0.26 + f * 0.12 + c * 0.55 - 0.5) * 1.05, 0.0, 1.0);
      }
      void main() {
        float h = heap(vAt.xz), a = vLayer < 0.12 ? 1.0 : smoothstep(vLayer - 0.05, vLayer + 0.12, h);
        if (a < 0.01) discard;
        float toSun = h - heap(vAt.xz + vec2(-34.0, 19.0));
        float light = clamp(0.26 + toSun * 4.4 + (h - 0.5) * 0.5 + vLayer * 0.42, 0.0, 1.0);
        vec3 c = mix(uShade, uLit, light) + vec3(0.5, 0.6, 1.0) * uFlash * smoothstep(420.0, 60.0, distance(vAt.xz, vec2(-430.0, -170.0)));
        float far = smoothstep(700.0, 2100.0, length(vAt.xz * vec2(0.8, 1.0)));
        gl_FragColor = vec4(mix(c, uHaze, far), a * 0.7);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.name = 'clouds';
  return mesh;
}

/** The drowned city's lake: clear at the shore, deep blue-green further out, the sky and the sun on its ripples. */
export function buildLake(d: LandData, clock: Clock): THREE.Mesh {
  const g = new THREE.PlaneGeometry(540, 270).rotateX(-Math.PI / 2).translate(wx(800), 31, wz(562));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tLand: { value: d.tex.land }, tNoise: { value: d.tex.noise }, uTime: clock.time, uSun: { value: SUN } },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; uniform sampler2D tLand, tNoise; uniform float uTime; uniform vec3 uSun;
      void main() {
        vec2 uv = vec2((vAt.x + 640.0) / 1280.0, (vAt.z / ${DEEP.toFixed(2)} + 360.0) / 720.0);
        float deep = texture2D(tLand, uv).b;
        if (deep < 0.012) discard;
        vec2 q = vAt.xz * 0.021;
        vec2 r = texture2D(tNoise, q + uTime * 0.008).rb + texture2D(tNoise, q * 2.3 - uTime * 0.011).br - 1.0;
        vec3 n = normalize(vec3(r.x * 0.32, 1.0, r.y * 0.32)), v = normalize(cameraPosition - vAt);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 water = mix(vec3(0.05, 0.3, 0.32), vec3(0.008, 0.075, 0.13), smoothstep(0.03, 0.4, deep));
        vec3 sky = mix(vec3(0.42, 0.56, 0.8), vec3(0.95, 0.82, 0.66), max(0.0, dot(reflect(-v, n), uSun)) * 0.8);
        float glint = pow(max(dot(reflect(-v, n), uSun), 0.0), 60.0);
        float foam = smoothstep(0.05, 0.015, deep + (r.x) * 0.02) * 0.5;
        gl_FragColor = vec4(mix(water, sky, fres + 0.1) + glint * vec3(1.6, 1.3, 0.9) + foam, clamp(0.5 + deep * 3.0 + foam, 0.0, 0.94));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 2;
  mesh.name = 'lake';
  return mesh;
}
