import * as THREE from 'three';

/**
 * One rule for everything in the game that shines (crystals, lamps, gems, runes, weapons): it glows
 * in its own colour and keeps its shape, and never burns out to a white blot. The brighter a thing
 * is set, the more it is held back, so "lit" and "unlit" still differ clearly. Pale things also
 * reflect less of the sun while they shine, which is what used to turn them white.
 */
export const GLOW_HOLD = 1.6;
let done = false;
export function softenGlow(): void {
  if (done) return;
  done = true;
  THREE.ShaderChunk.emissivemap_fragment += `
    {
      float shine = dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722));
      totalEmissiveRadiance /= 1.0 + ${GLOW_HOLD.toFixed(2)} * shine;
      diffuseColor.rgb /= 1.0 + 1.2 * shine;
    }`;
  // the library's shaders were put together when it loaded
  for (const lib of Object.values(THREE.ShaderLib)) lib.fragmentShader = lib.fragmentShader.replace('#include <emissivemap_fragment>', THREE.ShaderChunk.emissivemap_fragment);
}
