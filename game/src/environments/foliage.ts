import * as THREE from 'three';
import { lite } from '../effects/glowLight';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Leaves, grass and distant trees drawn as photographed cards. One card shows dozens of real
 * leaves for two triangles, which is what lets a phone draw a whole forest.
 */
export interface FoliageOptions {
  map: THREE.Texture;
  color: THREE.Color;
  /** Which way each leaf on the card faces (fine set). */
  normals?: THREE.Texture;
  /** Use only these pictures: the first, and how many. */
  only?: [number, number];
  /** Pictures in the texture, across and down; each card picks one by where it stands. */
  tiles: [number, number];
  /** Shared clock for the wind (seconds). */
  time: { value: number };
  /** How far the tip moves, metres. */
  sway: number;
  /** 'round': lit like a ball of leaves. 'turf': lit like the ground it grows from. */
  light: 'round' | 'turf' | 'flat';
  /** Blur of a lens focused on the road in front (0 = sharp). */
  soft?: number;
  /** Darker towards the root (0 = not at all). */
  rootShade?: number;
}

export type LeafMaterial = THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;

export function foliageMaterial(o: FoliageOptions): LeafMaterial {
  const look = { map: o.map, color: o.color, side: THREE.DoubleSide, forceSinglePass: true, alphaTest: 0.4 };
  // leaves cover the screen many times over; on phones they use the simpler, much cheaper lighting
  const m: LeafMaterial = lite() ? new THREE.MeshLambertMaterial(look) : new THREE.MeshStandardMaterial({ ...look, roughness: 0.8 });
  m.alphaToCoverage = true; // with multisampling the leaf edges are smooth instead of crawling
  if (m instanceof THREE.MeshStandardMaterial) m.envMapIntensity = 0.7;
  const [tx, ty] = o.tiles, [first, count] = o.only ?? [0, tx * ty], leafy = o.normals && !lite();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = o.time;
    if (leafy) sh.uniforms.tLeafN = { value: o.normals };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec2 vCard;\nvarying float vTurned;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 at = instanceMatrix[3].xyz;
        vCard = uv; vTurned = instanceMatrix[0].x < 0.0 ? -1.0 : 1.0;
        float pick = ${first.toFixed(1)} + floor(fract(sin(dot(at.xz, vec2(12.99, 78.23))) * 437.58) * ${count.toFixed(1)});
        vMapUv = (vec2(mod(pick, ${tx.toFixed(1)}), floor(pick / ${tx.toFixed(1)})) + uv) / vec2(${tx.toFixed(1)}, ${ty.toFixed(1)});`)
      .replace('#include <beginnormal_vertex>', o.light === 'turf'
        ? 'vec3 objectNormal = normalize(vec3(0.0, 0.9, 0.42));'
        : o.light === 'round'
          ? 'vec3 objectNormal = normalize(vec3((uv - vec2(0.5, 0.35)) * 1.7, 0.55));'
          : 'vec3 objectNormal = normalize(vec3((uv.x - 0.5) * 1.2, 0.35 + uv.y * 0.4, 0.8));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float wind = sin(uTime * 1.3 + at.x * 0.45 + at.z * 0.3) + 0.35 * sin(uTime * 3.1 + at.x * 1.7 + position.x * 2.0);
        transformed.x += wind * ${o.sway.toFixed(4)} * uv.y * uv.y / max(0.001, length(instanceMatrix[0].xyz));`);
    // normals stand in the world, not on the turned card: every leaf of a crown agrees where the sun is
    if (o.light !== 'flat') {
      sh.vertexShader = sh.vertexShader.replace('#include <defaultnormal_vertex>', o.light === 'turf'
        ? 'vec3 transformedNormal = normalize((viewMatrix * vec4(objectNormal, 0.0)).xyz);'
        : 'vec3 transformedNormal = normalize(normalMatrix * mat3(instanceMatrix) * vec3(objectNormal.xy, 0.0) + (viewMatrix * vec4(-0.15, 0.7, 0.75, 0.0)).xyz);');
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vCard;\nvarying float vTurned;${leafy ? '\nuniform sampler2D tLeafN;' : ''}`)
      // read a little sharper than the distance asks for, with more light and dark between the leaves:
      // far crowns stay thousands of leaves instead of melting into green balls
      .replace('#include <map_fragment>', o.normals ? `
        vec4 sampledDiffuseColor = texture2D(map, vMapUv, ${((o.soft ?? 0) - 0.6).toFixed(2)});
        // far away the thin leaves average out to nothing: give the card its cover back
        vec2 texels = vec2(textureSize(map, 0)) * fwidth(vMapUv);
        sampledDiffuseColor.a *= 1.0 + 0.28 * max(0.0, log2(max(texels.x, texels.y)));
        diffuseColor *= sampledDiffuseColor;` : `
        vec4 sampledDiffuseColor = texture2D(map, vMapUv, -0.8);
        vec3 leafMean = textureLod(map, vMapUv, 6.0).rgb;
        sampledDiffuseColor.rgb = max(mix(leafMean, sampledDiffuseColor.rgb, 1.45), sampledDiffuseColor.rgb * 0.35);
        diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(${(1 - (o.rootShade ?? 0)).toFixed(3)}, 1.0, smoothstep(0.0, 0.55, vCard.y));`)
      // leaves are not varnished: no white sheen when the sun stands low behind them…
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.specularColor *= 0.35; material.specularF90 = 0.12;`)
      // …instead the light shines through them, brightest looking towards the sun
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float through = pow(saturate(dot(normalize(vViewPosition), -directionalLights[0].direction)), 3.0);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.9, 1.0, 0.45) * directionalLights[0].color * through * 0.22;
        #endif`)
      // both sides of a leaf are lit alike (no black backs)
      .replace('#include <normal_fragment_begin>', leafy
        ? `vec3 leafN = texture2D(tLeafN, vMapUv).xyz * 2.0 - 1.0; leafN.x *= vTurned;
        vec3 normal = normalize(normalize(vNormal) * 0.75 + leafN * 0.8);\nvec3 nonPerturbedNormal = normal;`
        : 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `foliage-${leafy ? 'n' : o.normals ? 'h' : ''}${first}/${count}-${o.tiles.join('x')}-${o.sway}-${o.light}-${o.rootShade ?? 0}-${o.soft ?? 0}`;
  return m;
}

/** One upright card, foot at y = 0 (`centred`: middle at the origin). */
export function card(w: number, h: number, centred = false): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  if (!centred) g.translate(0, h / 2, 0);
  return g;
}

/** Two cards crossed at `angle`, so a tuft has depth from every side. */
export function crossed(w: number, h: number, angle = 1.1): THREE.BufferGeometry {
  return mergeGeometries([card(w, h).rotateY(angle / 2), card(w, h).rotateY(-angle / 2)])!;
}

/** Instanced mesh from ready matrices, with an optional brightness per instance. */
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, list: readonly THREE.Matrix4[], shade?: (i: number) => THREE.Color): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  im.count = list.length;
  list.forEach((m, i) => { im.setMatrixAt(i, m); if (shade) im.setColorAt(i, shade(i)); });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return im;
}
