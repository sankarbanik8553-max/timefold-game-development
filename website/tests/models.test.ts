import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The nine character models themselves: the face must be one piece with the head, or it comes apart when the head turns.
const IDS = ['aaron', 'aerin', 'kael', 'nyra', 'solaris', 'vexa', 'orion', 'lyra', 'darius'];
const SIZE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const PARTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function open(path: string) {
  const b = readFileSync(path);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + jsonLength)));
  const bin = 20 + jsonLength + 8;
  const read = (index: number, i: number, c: number): number => {
    const a = json.accessors[index];
    const v = json.bufferViews[a.bufferView];
    const step = v.byteStride ?? SIZE[a.componentType] * PARTS[a.type];
    const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * step + c * SIZE[a.componentType];
    switch (a.componentType) {
      case 5121: return view.getUint8(at) / (a.normalized ? 255 : 1);
      case 5123: return view.getUint16(at, true) / (a.normalized ? 65535 : 1);
      case 5125: return view.getUint32(at, true);
      default: return view.getFloat32(at, true);
    }
  };
  return { json, read, bytes: b.byteLength };
}

describe('character models', () => {
  for (const id of IDS) {
    it(`${id}: the whole face moves with the head, and every movement is there`, () => {
      const { json, read, bytes } = open(`public/models/characters/${id}.glb`);
      const clips = json.animations.map((a: { name: string }) => a.name);
      expect(clips).toEqual(expect.arrayContaining(['idle', 'walk', 'run', 'jump', 'talk', 'power']));
      expect(bytes).toBeLessThan(2_400_000);

      const at = json.meshes[0].primitives[0].attributes;
      const skin = json.skins[0];
      const head = skin.joints.findIndex((j: number) => json.nodes[j].name === 'Head');
      // height of the head bone in the model's own space: -(rotation transposed x translation) of its inverse bind matrix
      const m = Array.from({ length: 16 }, (_, k) => read(skin.inverseBindMatrices, head, k));
      const s2 = m[4] ** 2 + m[5] ** 2 + m[6] ** 2;
      const headY = -(m[4] * m[12] + m[5] * m[13] + m[6] * m[14]) / s2;
      let top = -Infinity;
      const count = json.accessors[at.POSITION].count;
      for (let i = 0; i < count; i++) top = Math.max(top, read(at.POSITION, i, 1));
      const from = headY + (top - headY) * 0.12;
      let face = 0;
      let loose = 0;
      for (let i = 0; i < count; i++) {
        // the front of the head, close to the middle: brow, eyes, nose, mouth
        if (read(at.POSITION, i, 1) < from || read(at.POSITION, i, 2) < 0 || Math.abs(read(at.POSITION, i, 0)) > (top - headY) * 0.25) continue;
        face++;
        let w = 0;
        for (let k = 0; k < 4; k++) if (read(at.JOINTS_0, i, k) === head) w += read(at.WEIGHTS_0, i, k);
        if (w < 0.98) loose++;
      }
      expect(face).toBeGreaterThan(500);
      expect(loose).toBe(0);
    });
  }
});
