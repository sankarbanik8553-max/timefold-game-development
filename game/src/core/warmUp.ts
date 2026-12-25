import * as THREE from 'three';

/**
 * Draw everything once, very small, behind the loading screen. The graphics chip builds its
 * programs and receives its pictures then, instead of freezing the game for a moment when an
 * enemy, an effect or the other age appears for the first time.
 *
 * Materials marked `userData.fades` are drawn see-through as well: that is a program of its own.
 */
export function warmUp(scene: THREE.Scene, draw: () => void): void {
  const undo: (() => void)[] = [];
  const fading = new Set<THREE.Material>();
  const reveal = (o: THREE.Object3D, hidden: boolean): void => {
    const off = !o.visible;
    if ((o as THREE.Light).isLight) {
      // the number of lights is part of every program: keep it as it is in play
      if (hidden) { const mask = o.layers.mask; o.layers.disableAll(); undo.push(() => { o.layers.mask = mask; }); }
      return;
    }
    if (off) { o.visible = true; undo.push(() => { o.visible = false; }); }
    if (o.frustumCulled) { o.frustumCulled = false; undo.push(() => { o.frustumCulled = true; }); }
    const m = (o as THREE.Mesh).material;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) if (x.userData.fades) fading.add(x);
    for (const c of o.children) reveal(c, hidden || off);
  };
  reveal(scene, false);
  const flip = () => { for (const m of fading) { m.transparent = !m.transparent; m.needsUpdate = true; } };
  try {
    draw();
    if (fading.size) { flip(); draw(); flip(); draw(); }
  } finally {
    for (const u of undo.reverse()) u();
  }
}

/** Something that never moves: work its place out once and leave it out of the per-frame bookkeeping. */
export function freeze(o: THREE.Object3D): void {
  o.updateWorldMatrix(true, true);
  o.traverse((c) => { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; });
}

/**
 * Two habits of the drawing library cost time in every frame, for nothing:
 * - a see-through thing drawn on both sides is set up twice for each object;
 * - a material worn by single things and by crowds (instances) is worked out anew at every change
 *   from one to the other. The crowd gets a twin: it reads everything from the first one, so a new
 *   colour still reaches both, but it keeps its own program.
 */
export function calmMaterials(scene: THREE.Object3D): void {
  const kinds = new Map<THREE.Material, Map<string, THREE.Mesh[]>>();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh, m = mesh.material;
    if (!m || Array.isArray(m)) return;
    if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
    const crowd = o as THREE.InstancedMesh;
    const kind = crowd.isInstancedMesh ? (crowd.instanceColor ? 'coloured' : 'crowd') : 'one';
    const of = kinds.get(m) ?? kinds.set(m, new Map()).get(m)!;
    (of.get(kind) ?? of.set(kind, []).get(kind)!).push(mesh);
  });
  for (const [m, of] of kinds) {
    if (of.size < 2 || m.userData.fades) continue;
    for (const [, meshes] of [...of].slice(1)) {
      const twin = Object.create(m) as THREE.Material;
      for (const mesh of meshes) mesh.material = twin;
    }
  }
}
