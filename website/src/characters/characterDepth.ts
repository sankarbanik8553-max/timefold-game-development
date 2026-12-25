import * as THREE from 'three';

/**
 * Depth for the characters: dark creases, soft skin, sheen on hair and leather, and the bright edge
 * the sun draws around a body. Everything is read from the pictures the models already have, so no
 * model was changed. The lobby uses the same file (website/src/characters/characterDepth.ts): keep both alike.
 */
const N = 256;
const made: Partial<Record<'cloth' | 'skin', THREE.DataTexture>> = {};
/** Small tiling pictures, made once: relief in red and green, height in blue. Cloth: threads over and under. Skin: pores and fine lines. */
function micro(kind: 'cloth' | 'skin'): THREE.DataTexture {
  if (made[kind]) return made[kind];
  const h = new Float32Array(N * N), px = new Uint8Array(N * N * 4);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (kind === 'cloth') {
    // every thread has its own thickness, as in woven wool
    const thick = Array.from({ length: 128 }, () => 0.1 + rnd() * 0.12);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const over = ((x >> 2) + (y >> 2)) % 2;
      h[y * N + x] = 0.5 + (over ? thick[x >> 2] * Math.sin((x / 4) * Math.PI * 2) : thick[64 + (y >> 2)] * Math.sin((y / 4) * Math.PI * 2)) + (rnd() - 0.5) * 0.3;
    }
  } else {
    h.fill(0.55);
    const dip = (cx: number, cy: number, r: number, deep: number, stretch: number) => {
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
        const d = Math.hypot(x, y * stretch) / r;
        if (d < 1) h[((Math.round(cy) + y + N) % N) * N + ((Math.round(cx) + x + N) % N)] -= deep * (1 - d * d);
      }
    };
    // pores, a few in every centimetre and none quite like the next
    for (let j = 0; j < 26; j++) for (let i = 0; i < 26; i++) dip((i + rnd() * 0.9) * (N / 26), (j + rnd() * 0.9) * (N / 26), 1.8 + rnd() * 2.2, 0.12 + rnd() * 0.22, 0.8 + rnd() * 0.5);
    for (let i = 0; i < h.length; i++) h[i] += (rnd() - 0.5) * 0.09;
  }
  const at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4;
    px[o] = 128 + (at(x - 1, y) - at(x + 1, y)) * 120; px[o + 1] = 128 + (at(x, y - 1) - at(x, y + 1)) * 120; px[o + 2] = Math.max(0, Math.min(1, at(x, y))) * 255; px[o + 3] = 255;
  }
  const t = made[kind] = new THREE.DataTexture(px, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const done = new WeakSet<THREE.Material>();
/** `fine`: with threads and pores (needs a sharp screen); without it only the shading, for weak phones. */
/** `stage`: how much light is kept for him in the game world, so he always stands out from the scenery (0 in the lobby, which has its own lamps). */
export function characterDepth(m: THREE.Material, fine: boolean, stage = 0): void {
  const std = m as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial || !std.map || done.has(m)) return;
  done.add(m);
  if (fine) std.map.anisotropy = 8;
  if (std.normalMap) std.normalScale.setScalar(1.35);
  m.onBeforeCompile = (sh) => {
    if (fine) Object.assign(sh.uniforms, { tCloth: { value: micro('cloth') }, tSkin: { value: micro('skin') } });
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${fine ? '\nuniform sampler2D tCloth;\nuniform sampler2D tSkin;' : ''}`)
      .replace('#include <map_fragment>', `
        vec4 sampledDiffuseColor = texture2D(map, vMapUv${fine ? ', -0.7' : ''});
        vec3 around = texture2D(map, vMapUv, 2.0).rgb;
        float lum = dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), lumAround = dot(around, vec3(0.2126, 0.7152, 0.0722));
        // darker than what is around it: a crease, a seam, the inside of a fold
        float crease = clamp((lum - lumAround) / (lumAround + 0.03), -1.0, 1.0);
        // what it is made of, by colour: skin is warm and light, hair is near black
        float warm = around.r - around.b;
        float skin = smoothstep(0.16, 0.34, around.r) * smoothstep(0.06, 0.16, warm) * smoothstep(0.42, 0.6, around.g / max(around.r, 0.01));
        // at the edge of a piece of the picture "around" is another piece: trust it less the more it differs
        float same = 1.0 - smoothstep(0.12, 0.35, length(sampledDiffuseColor.rgb - around));
        crease *= same;
        // the wide shapes of the face: eye sockets, under the nose and lip, the side of the jaw
        vec3 wide = texture2D(map, vMapUv, 4.0).rgb;
        float hollow = clamp((lumAround - dot(wide, vec3(0.2126, 0.7152, 0.0722))) / (lumAround + 0.05), -0.6, 0.0) * skin * (1.0 - smoothstep(0.15, 0.4, length(around - wide)));
        float cavity = 1.0 + min(crease, 0.0) * mix(0.45, 0.7, skin) + hollow * 0.5;
        float lips = skin * smoothstep(0.42, 0.56, 1.0 - around.g / max(around.r, 0.01));
        float hair = 1.0 - smoothstep(0.012, 0.035, lumAround);
        sampledDiffuseColor.rgb = max(sampledDiffuseColor.rgb + (sampledDiffuseColor.rgb - around) * same * mix(0.35, 0.18, skin), 0.0);
        // skin under real light is warmer than its picture
        float tone = dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, max(tone + (sampledDiffuseColor.rgb - tone) * 1.1, 0.0) * vec3(0.95, 0.88, 0.84), skin);
        diffuseColor *= sampledDiffuseColor;
        // even black cloth and hair give back some light; without it they are holes in the picture
        diffuseColor.rgb += vec3(0.030, 0.027, 0.025) * ${stage.toFixed(2)} * (1.0 - 0.8 * hair) * (1.0 - smoothstep(0.0, 0.07, dot(diffuseColor.rgb, vec3(0.333))));
${fine ? `
        vec3 pores = texture2D(tSkin, vMapUv * 26.0).xyz, fibre = mix(texture2D(tCloth, vMapUv * 14.0).xyz, pores, skin);
        // living skin is never one colour: warmer and paler patches, darker pores
        float blush = texture2D(tSkin, vMapUv * 1.7 + 0.2, 4.0).z - 0.5;
        diffuseColor.rgb *= mix(vec3(1.0 + (fibre.z - 0.5) * 0.42), vec3(1.0 + blush * 0.3, 1.0 - blush * 0.25, 1.0 - blush * 0.3) * (0.78 + 0.4 * pores.z), skin);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // raised threads and worn edges shine, creases stay dull
        roughnessFactor = clamp(mix(mix(roughnessFactor, 0.44 - lips * 0.12, skin), 0.42, hair * 0.7) - crease * 0.16${fine ? ' + (0.5 - fibre.z) * 0.35' : ''}, 0.28, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${fine ? '\n        normal = normalize(normal + vec3(fibre.xy * 2.0 - 1.0, 0.0) * mix(0.5, 0.34, skin));' : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n        totalEmissiveRadiance *= cavity * cavity;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n        material.specularColor *= mix(1.0, 0.5, hair);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= cavity * cavity;
        reflectedLight.indirectSpecular *= cavity;
        reflectedLight.directDiffuse *= mix(1.0, cavity, 0.6);
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 toEye = normalize(vViewPosition), toSun = directionalLights[0].direction;
          float facing = dot(normal, toSun), edge = pow(1.0 - saturate(dot(normal, toEye)), 3.0);
          // light goes a little way into skin: the line between light and shade is soft and red
          float into = saturate((facing + 0.35) / 1.35) - saturate(facing);
          reflectedLight.directDiffuse += skin * into * diffuseColor.rgb * vec3(1.0, 0.34, 0.2) * directionalLights[0].color * RECIPROCAL_PI * 0.55;
          // the rim of light, strongest with the sun behind the body
          float rim = edge * saturate(facing * 0.6 + 0.4) * (0.2 + 0.8 * saturate(0.3 - dot(toEye, toSun)));
          reflectedLight.directSpecular += rim * directionalLights[0].color * (diffuseColor.rgb * 0.5 + 0.035) * ${(0.55 + stage * 0.75).toFixed(3)};
          // a warm light that goes with him, from beside the camera
          float key = saturate(dot(normal, normalize(toEye + vec3(-0.45, 0.55, 0.0))) * 0.8 + 0.2);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.93, 0.82) * (1.0 - 0.6 * hair) * key * ${(stage * 0.55).toFixed(3)};
          reflectedLight.directSpecular += vec3(1.0, 0.95, 0.86) * (1.0 - 0.7 * hair) * edge * ${(stage * 0.05).toFixed(3)};
        }
        #endif`);
  };
  m.customProgramCacheKey = () => `character-depth-${fine}-${stage}`;
  m.needsUpdate = true;
}
