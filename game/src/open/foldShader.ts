import * as THREE from 'three';
import { smooth, type V3 } from './land';
import type { Fold, Side } from './fold';

/**
 * Bends the whole land on the graphics chip. One set of 16 numbers is read by every material, so any
 * place can be folded and nothing is rebuilt:
 *   [ox, oz, dx, dz]  where the fold starts and which way it runs
 *   [a, b, k, dy]     the strip along that way, how far it is closed, the difference in height
 *   [far, phi, y0, side limit]  far = 1: the hero stands on the far side, so that side stays still
 *   [on, clearance, time, near]  near: land closer to the camera than this fades out of its way
 * Every shader learns to bend, but only the land's own materials (`bends`) and their shadows get the
 * live numbers: heroes and enemies are placed by `bent` and keep their shape.
 * Only the open place calls `installFoldShader`; no other mode is touched.
 */
export const foldData = new Float32Array(16);
/** Never folded. */
const FLAT = new Float32Array(16);

const HEAD = `
uniform mat4 uFold;
varying vec3 vFold;
`;
const BEND = `
vec3 foldBend(vec3 w) {
  vFold = vec3(-1.0e5, 0.0, 0.0);
  if (uFold[3].x < 0.5) return w;
  vec2 d = uFold[0].zw, rel = w.xz - uFold[0].xy;
  float s = dot(rel, d), a = uFold[1].x, b = uFold[1].y, k = uFold[1].z, dy = uFold[1].w, L = b - a;
  vFold = vec3(s, 0.0, dot(rel, vec2(-d.y, d.x)));
  vec3 shift = -vec3(d.x * L, dy, d.y * L) * k;
  vec3 r = w;
  // a little flat ground on both sides of the cut, so that the two halves meet cleanly
  float m = min(1.7, L * 0.2);
  if (s >= b - m) r = w + shift;
  else if (s > a + m) {
    float phi = uFold[2].y, y0 = uFold[2].z, u = (s - a) / L, R = L / (2.0 * phi), t = phi * (2.0 * u - 1.0);
    float h = w.y - y0 - dy * u;
    float along = a + R * (sin(t) + sin(phi)) + sin(t) * h;
    float up = R * (cos(t) - cos(phi)) + cos(t) * h;
    vFold.y = R * (cos(t) - cos(phi));
    r = vec3(w.xz + d * (along - s), y0 + dy * (1.0 - k) * u + up).xzy;
  }
  return r - shift * uFold[2].x;
}
`;
const PROJECT = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
if (uFold[3].x < 0.5) { vFold = vec3(-1.0e5, 0.0, 0.0); mvPosition = modelViewMatrix * mvPosition; }
else mvPosition = viewMatrix * vec4(foldBend((modelMatrix * mvPosition).xyz), 1.0);
gl_Position = projectionMatrix * mvPosition;
`;
const CUT = `
float foldGlow = 0.0;
// a trunk that passes right before the camera turns to dust there; the sun's straight rays (w = 1) still see it whole
if (uFold[3].w > 0.0 && abs(gl_FragCoord.w - 1.0) > 1.0e-6) {
  float nearBy = (1.0 / gl_FragCoord.w) / uFold[3].w;
  if (nearBy < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > nearBy * 1.6 - 0.6) discard;
}
if (uFold[3].x > 0.5) {
  float fs = vFold.x, fa = uFold[1].x, fb = uFold[1].y, fk = uFold[1].z;
  if (fs > fa && fs < fb) {
    float rag = sin(fs * 1.9 + vFold.z * 0.7) * 0.35 + sin(vFold.z * 2.3 - fs) * 0.25;
    float clear = uFold[3].y, wide = uFold[2].w + rag * 2.0;
    if (vFold.y + rag < clear || abs(vFold.z) > wide) discard;
    float e = min((vFold.y + rag - clear) / 0.5, (wide - abs(vFold.z)) / 0.5);
    foldGlow = clear > 0.01 ? clamp(1.0 - e, 0.0, 1.0) : 0.0;
  } else {
    // the seam itself: a thin line of light where the two places meet
    float e = min(abs(fs - fa), abs(fs - fb));
    foldGlow = smoothstep(0.14, 0.0, e) * fk;
  }
}
`;

let installed = false;
export function installFoldShader(): void {
  if (installed) return;
  installed = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  // three writes `#define attribute in` into vertex programs only
  C.common += `${HEAD}#ifdef attribute\n${BEND}\n#endif\n`;
  C.project_vertex = PROJECT;
  C.worldpos_vertex = C.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;\n\tif (uFold[3].x > 0.5) worldPosition.xyz = foldBend(worldPosition.xyz);');
  C.clipping_planes_fragment = CUT + C.clipping_planes_fragment;
  C.opaque_fragment += '\ngl_FragColor.rgb += vec3(0.25, 0.95, 1.15) * foldGlow * 1.4;\n';
  // sprites have no bent vertices, but their fragments read the same note
  const sprite = THREE.ShaderLib.sprite;
  sprite.vertexShader = sprite.vertexShader.replace('void main() {', 'void main() {\n\tvFold = vec3(-1.0e5, 0.0, 0.0);');
  // the one shader that cuts without the common part (ambient occlusion draws the land with it)
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.fragmentShader.includes('clipping_planes_fragment') && !lib.fragmentShader.includes('#include <common>')) lib.fragmentShader = HEAD + lib.fragmentShader;
  for (const [name, lib] of Object.entries(THREE.ShaderLib)) (lib.uniforms as Record<string, { value: unknown }>).uFold = { value: name === 'depth' || name === 'normal' ? foldData : FLAT };
}

const taught = new WeakSet<THREE.Material>();
/** This material belongs to the land: it bends. Call before its first drawing. */
export function bends(m: THREE.Material): void {
  if (taught.has(m) || (m as THREE.ShaderMaterial).isShaderMaterial) return;
  taught.add(m);
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m);
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.uFold = { value: foldData }; };
  m.customProgramCacheKey = () => key;
}

let straight: THREE.MeshDepthMaterial | null = null;
/** Heroes and enemies: their shadows do not bend either. */
export function standsFree(root: THREE.Object3D): void {
  if (!straight) {
    straight = new THREE.MeshDepthMaterial();
    straight.onBeforeCompile = (sh) => { sh.uniforms.uFold = { value: FLAT }; };
  }
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.customDepthMaterial = straight!; });
}

/** sin(x)/x = c, for the bow that keeps the land its true length while its ends come together. */
export function bow(c: number): number {
  let lo = 0.02, hi = Math.PI;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (Math.sin(m) / m > c) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Slow at both ends. */
export const eased = (k: number): number => smooth(0, 1, k);

export function writeFold(f: Fold | null, side: Side, time: number): void {
  const m = foldData;
  if (!f) { m[12] = 0; return; }
  const k = eased(f.k);
  m[0] = f.ox; m[1] = f.oz; m[2] = f.dx; m[3] = f.dz;
  m[4] = f.a; m[5] = f.b; m[6] = k; m[7] = f.dy;
  m[8] = side === 'far' ? 1 : 0; m[9] = bow(1 - k); m[10] = f.y0; m[11] = 240 + (15 - 240) * smooth(0.25, 0.9, k);
  m[12] = 1; m[13] = 4.4 * smooth(0.6, 1, k); m[14] = time;
}

/** How near land may come before it fades: less when the camera is low, so that the ground stays whole. */
export function writeNear(metres: number): void { foldData[15] = metres; }

/** Where something at `p` on the flat land is drawn right now. */
export function bent(p: V3, out: THREE.Vector3): THREE.Vector3 {
  out.set(p.x, p.y, p.z);
  const m = foldData;
  if (m[12] < 0.5) return out;
  const dx = m[2], dz = m[3], s = (p.x - m[0]) * dx + (p.z - m[1]) * dz, a = m[4], b = m[5], k = m[6], dy = m[7], L = b - a;
  const sx = -dx * L * k, sy = -dy * k, sz = -dz * L * k, edge = Math.min(1.7, L * 0.2);
  if (s >= b - edge) out.set(p.x + sx, p.y + sy, p.z + sz);
  else if (s > a + edge) {
    const phi = m[9], y0 = m[10], u = (s - a) / L, R = L / (2 * phi), t = phi * (2 * u - 1), h = p.y - y0 - dy * u;
    const along = a + R * (Math.sin(t) + Math.sin(phi)) + Math.sin(t) * h;
    out.set(p.x + dx * (along - s), y0 + dy * (1 - k) * u + R * (Math.cos(t) - Math.cos(phi)) + Math.cos(t) * h, p.z + dz * (along - s));
  }
  if (m[8]) { out.x -= sx; out.y -= sy; out.z -= sz; }
  return out;
}
