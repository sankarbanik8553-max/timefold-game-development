// @ts-expect-error -- the project has no Node typings; Vitest runs in Node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAST } from '../src/characters/SculptedModel';
import { POWER_CUES } from '../src/characters/PowerFx';

const HEROES = ['aaron', 'aerin', 'kael', 'nyra'] as const;

describe('signature moves in play', () => {
  it('the game and the lobby show the same effects', () => {
    expect(readFileSync('src/characters/PowerFx.ts', 'utf8')).toBe(readFileSync('../website/src/characters/PowerFx.ts', 'utf8'));
  });

  it('each hero has a move, a quick cut of it, and effects inside that cut', () => {
    for (const id of HEROES) {
      const b = readFileSync(`public/models/characters/${id}.glb`);
      const json = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
      const clip = json.animations.find((a: { name: string }) => a.name === 'power');
      expect(clip, id).toBeTruthy();
      const length = Math.max(...clip.samplers.map((x: { input: number }) => json.accessors[x.input].max[0]));
      const c = CAST[id];
      expect(c.to).toBeLessThanOrEqual(length);
      expect((c.to - c.from) / c.rate, `${id} seconds on screen`).toBeLessThan(1.7);
      expect(POWER_CUES[id].filter((q) => q.t[1] > c.from && q.t[0] < c.to).length, id).toBeGreaterThan(4);
    }
  });
});
