import * as THREE from 'three';

/**
 * A closed hand for models that have no finger bones. The hand's own points are bent once around
 * the handle of the weapon, so the fingers really go round it. Bone space of a hand: +Y runs to
 * the fingertips, the four fingers lie side by side along Z, and the thumb stands on the palm's side of X.
 */
export interface Grip { geometry: THREE.BufferGeometry; /** Middle of the handle, in the bone's space. */ at: THREE.Vector3 }

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** `handle`: radius of the handle, in the bone's units. Returns null when the mesh has no such hand. */
export function closeHand(mesh: THREE.SkinnedMesh, bone: string, handle: number, from = mesh.geometry): Grip | null {
  const i = mesh.skeleton.bones.findIndex((b) => b.name === bone);
  if (i < 0) return null;
  const pos = from.attributes.position, nor = from.attributes.normal, idx = from.attributes.skinIndex, wgt = from.attributes.skinWeight;
  const to = mesh.skeleton.boneInverses[i].clone().multiply(mesh.bindMatrix), back = to.clone().invert();
  const palm = bone.startsWith('Left') ? 1 : -1; // the side of X the palm looks to
  const pts: { k: number; p: THREE.Vector3 }[] = [];
  for (let k = 0; k < pos.count; k++) {
    let w = 0;
    for (let q = 0; q < 4; q++) if (idx.getComponent(k, q) === i) w += wgt.getComponent(k, q);
    if (w > 0.5) pts.push({ k, p: new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(to) });
  }
  if (pts.length < 50) return null;
  // measure this hand: its length, and the curve its fingers follow (they are a little bent already)
  const len = pts.reduce((m, { p }) => Math.max(m, p.y), 0), knuckle = len * 0.47;
  const at = (y: number) => {
    let s = 0, n = 0;
    for (const { p } of pts) if (Math.abs(p.y - y) < len * 0.06 && p.x * palm < len * 0.17) { s += p.x; n++; }
    return n ? s / n : 0;
  };
  const line = Array.from({ length: 12 }, (_, j) => at(knuckle + (len - knuckle) * (j / 11)));
  const middle = (y: number) => {
    const f = Math.min(10.999, Math.max(0, ((y - knuckle) / (len - knuckle)) * 11)), j = Math.floor(f);
    return line[j] + (line[j + 1] - line[j]) * (f - j);
  };
  const thick = len * 0.045, round = handle + thick;
  const cx = line[0] + palm * round;
  const position = new Float32Array(pos.count * 3), normal = new Float32Array(pos.count * 3), v = new THREE.Vector3();
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k).toArray(position, k * 3);
    v.fromBufferAttribute(nor, k).toArray(normal, k * 3);
  }
  const turnTo = new THREE.Matrix3().setFromMatrix4(to), turnBack = new THREE.Matrix3().setFromMatrix4(back);
  let zs = 0, zn = 0;
  for (const { k, p } of pts) {
    const out = (p.x - middle(Math.max(knuckle, p.y))) * palm; // how far to the palm's side of the finger line
    const thumb = smooth(len * 0.13, len * 0.2, out);
    const n = v.fromBufferAttribute(nor, k).applyMatrix3(turnTo).clone();
    const q = p.clone();
    let turn = 0;
    if (p.y > knuckle && thumb < 1) {
      turn = Math.min(Math.PI * 1.05, (p.y - knuckle) / round) * (1 - thumb);
      const r = round - out;
      q.set(cx - palm * r * Math.cos(turn), knuckle + r * Math.sin(turn), p.z);
      zs += p.z; zn++;
    }
    if (thumb > 0) {
      // the thumb closes over the fingers: lower and further out, so it lies on them
      const f = smooth(len * 0.25, len * 0.62, p.y) * thumb;
      q.x += palm * f * thick * 1.2;
      q.y -= f * len * 0.03;
    }
    q.applyMatrix4(back).toArray(position, k * 3);
    n.applyAxisAngle(new THREE.Vector3(0, 0, 1), palm * -turn).applyMatrix3(turnBack).normalize().toArray(normal, k * 3);
  }
  const g = new THREE.BufferGeometry();
  g.name = `${from.name}-grip`;
  g.setIndex(from.index);
  for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  for (const s of from.groups) g.addGroup(s.start, s.count, s.materialIndex);
  g.boundingBox = from.boundingBox; g.boundingSphere = from.boundingSphere;
  return { geometry: g, at: new THREE.Vector3(cx, knuckle, zn ? zs / zn : 0) };
}
