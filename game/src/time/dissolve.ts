import * as THREE from 'three';

/**
 * Things of one age come and go by dissolving, grain by grain, with a thin glowing edge. They stay
 * solid while they do: nothing is ever drawn half see-through, so no program changes and no part
 * of a thing shows through another (both were visible as a glitch in the middle of a time change).
 */
export interface Dissolve { value: number }

export function dissolves(m: THREE.Material, from: THREE.Material, here: Dissolve): void {
  // a copied material forgets its shader (fine detail, snow): it is given back here
  const was = from.onBeforeCompile, key = from.customProgramCacheKey.call(from);
  m.onBeforeCompile = (sh, r) => {
    was.call(m, sh, r);
    sh.uniforms.uHere = here;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHereP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHereP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vHereP; uniform float uHere;
        float hereH(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float hereN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hereH(i), hereH(i + vec3(1,0,0)), f.x), mix(hereH(i + vec3(0,1,0)), hereH(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hereH(i + vec3(0,0,1)), hereH(i + vec3(1,0,1)), f.x), mix(hereH(i + vec3(0,1,1)), hereH(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float hereEdge = 0.0;
        if (uHere < 1.0) {
          float left = uHere * 1.12 - 0.06 - (hereN(vHereP * 2.1) * 0.65 + hereN(vHereP * 6.3) * 0.35);
          if (left < 0.0) discard;
          hereEdge = 1.0 - smoothstep(0.0, 0.07, left);
        }`)
      .replace('#include <opaque_fragment>', `outgoingLight += vec3(0.25, 0.75, 0.85) * hereEdge * 0.7;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|here`;
}
