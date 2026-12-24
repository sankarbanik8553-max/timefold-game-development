import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { closeHand } from '../src/characters/handGrip';

/** A stand-in hand 20 units long: a flat palm with straight fingers along +Y, and a thumb on the palm's side. */
function hand(name: 'RightHand' | 'LeftHand') {
  const palm = name === 'LeftHand' ? 1 : -1, p: number[] = [];
  for (let y = 0; y <= 20; y++) for (let z = -4; z <= 4; z++) for (const x of [-0.8, 0.8]) p.push(x, y, z);
  const fingers = p.length / 3;
  for (let y = 5; y <= 11; y++) p.push(palm * 5.5, y, 4);
  const n = p.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0]).flat(), 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [1, 0, 0, 0]).flat(), 4));
  const bone = new THREE.Bone();
  bone.name = name;
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
  mesh.add(bone);
  mesh.bind(new THREE.Skeleton([bone]));
  return { mesh, palm, fingers };
}

describe('closed hand', () => {
  for (const side of ['RightHand', 'LeftHand'] as const) {
    it(`${side}: the fingers go round the handle and none goes through it`, () => {
      const { mesh, palm, fingers } = hand(side), before = mesh.geometry.attributes.position.array.slice();
      const grip = closeHand(mesh, side, 2.5)!;
      expect(Math.sign(grip.at.x)).toBe(palm);
      const pos = grip.geometry.attributes.position, sides = new Set<string>();
      for (let k = 0; k < fingers; k++) {
        const x = pos.getX(k) - grip.at.x, y = pos.getY(k) - grip.at.y;
        expect(Math.hypot(x, y)).toBeGreaterThan(2.3);
        if (mesh.geometry.attributes.position.getY(k) > 10) sides.add(x * palm < -1 ? 'back' : x * palm > 1 ? 'front' : 'under');
      }
      expect([...sides].sort()).toEqual(['back', 'front', 'under']);
      expect(mesh.geometry.attributes.position.array).toEqual(before); // the model itself is untouched
    });
  }
  it('leaves a mesh without that hand alone', () => {
    expect(closeHand(hand('RightHand').mesh, 'LeftHand', 2.5)).toBeNull();
  });
});
