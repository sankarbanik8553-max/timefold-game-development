import * as THREE from 'three';

/**
 * "Lite" drawing for phones. Every light that shines is worked out again for every point on the
 * screen, so the small glow lights (waystones, gems, the shrine) are the dearest thing in the
 * picture for what they add. In lite mode they stay in place but do not shine: the crystals keep
 * their own glow. Set once, before the level is built.
 */
let on = false;
export const setLite = (v: boolean): void => { on = v; };
export const lite = (): boolean => on;

export function glowLight(color: THREE.ColorRepresentation, intensity: number, distance: number, decay = 2): THREE.PointLight {
  const l = new THREE.PointLight(color, intensity * 0.5, distance, decay);
  if (on) l.layers.disableAll(); // the renderer leaves it out completely
  return l;
}
