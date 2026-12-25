import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AncientForest } from '../src/environments/AncientForest';
import { landAt, pierUnder, RAVINE } from '../src/environments/footing';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { GRAPHICS_PRESETS } from '../src/config/graphics';

describe('Nothing floats', () => {
  it.each(CAMPAIGN_LEVELS.filter((l) => l.environment === CAMPAIGN_LEVELS[0].environment).map((l) => [l.name, l] as const))('%s: every tree stands on ground or on the bottom of a chasm', (_n, level) => {
    const env = new AncientForest(new THREE.Scene(), level, { ...GRAPHICS_PRESETS.medium, godRays: false, particleCount: 0 });
    const trunks = env.group.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).material === env.M.bark);
    expect(trunks.length).toBeGreaterThan(0);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    let seen = 0;
    for (const im of trunks) for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      const land = landAt(level, p.x, 0);
      expect(land).not.toBeNull();
      expect(p.y).toBeLessThanOrEqual(land!);
      seen++;
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('every slab that touches nothing gets a pier down to what is under it', () => {
    let piers = 0;
    for (const l of CAMPAIGN_LEVELS) for (const b of l.blocks) {
      const foot = pierUnder(b, l.blocks);
      if (foot === null) continue;
      piers++;
      expect(foot).toBeGreaterThanOrEqual(RAVINE);
      expect(foot).toBeLessThan(b.y - b.h / 2);
    }
    expect(piers).toBeGreaterThan(20);
  });
});
