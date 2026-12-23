// @ts-expect-error -- the project has no Node typings; Vitest runs in Node
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../src/levels/data/encounters';
import { enemyModelPath, SCULPT_IDS } from '../src/enemies/SculptedEnemy';

/** The JSON part of a GLB file. */
function glb(path: string) {
  const b = readFileSync(path);
  expect(b.toString('ascii', 0, 4)).toBe('glTF');
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
}
const file = (id: (typeof SCULPT_IDS)[number]) => `public/${enemyModelPath(id)}`;

describe('Sculpted monsters', () => {
  it('every enemy that appears in a level has a model', () => {
    for (const e of new Set(ENCOUNTERS.flatMap((d) => d.spawns.map((s) => s.enemy)))) expect(SCULPT_IDS).toContain(e);
  });

  it.each(SCULPT_IDS.map((id) => [id]))('%s is one textured mesh, light enough for a phone', (id) => {
    const g = glb(file(id));
    expect(g.meshes).toHaveLength(1);
    const p = g.meshes[0].primitives[0];
    expect(g.accessors[p.indices].count / 3).toBeLessThanOrEqual(11000);
    expect(g.materials[0].pbrMetallicRoughness.baseColorTexture).toBeDefined();
    expect(statSync(file(id)).size).toBeLessThan(700_000);
  });
});
