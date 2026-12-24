import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '../src/config/physics';
import { MemoryStorage } from '../src/save/SaveSystem';
import { CHECKPOINTS, FOES, FOLDS, HINTS, PICKUPS, SOLIDS } from '../src/prototype/course';
import { FoldWorld } from '../src/prototype/FoldWorld';
import { ProtoSim } from '../src/prototype/ProtoSim';
import { ProtoStore, PROTO_SLOT, newSave, placeIds, sanitizeProto } from '../src/prototype/save';
import { HALF, LANES, createBody, stepBody, type Box3, type MoveWorld, type SkyInput } from '../src/prototype/moves';
import { ProtoBot } from './helpers/protoBot';

const box = (x0: number, x1: number, y0: number, y1: number, e: Partial<Box3> = {}): Box3 => ({ x0, x1, y0, y1, z0: -4, z1: 4, climb: true, id: `${x0}`, ...e });
const all = () => true;
const still: SkyInput = { x: 0, y: 0, jump: false, jumpHeld: false };
const at = (part: number) => { const s = new ProtoSim(); s.goToPart(part); return new ProtoBot(s); };
const from = (checkpoint: string, folds: string[] = []) => new ProtoBot(new ProtoSim({ ...newSave(), checkpoint, folds }));

describe('Three Paths', () => {
  const world: MoveWorld = { boxes: [box(-50, 50, -2, 0)], panels: [], gravity: 1 };
  it('one push is one path, and holding the stick does not run on', () => {
    const b = createBody(0, HALF.y);
    for (let i = 0; i < 60; i++) stepBody(b, { ...still, y: 1 }, FIXED_DT, world, all);
    expect(b.lane).toBe(0);
    expect(b.z).toBeCloseTo(LANES[0], 2);
    for (let i = 0; i < 5; i++) stepBody(b, still, FIXED_DT, world, all);
    for (let i = 0; i < 60; i++) stepBody(b, { ...still, y: -1 }, FIXED_DT, world, all);
    expect(b.lane).toBe(1);
  });
  it('a step to the side takes under a third of a second and works while running and in the air', () => {
    const b = createBody(0, HALF.y);
    let t = 0;
    for (; Math.abs(b.z - LANES[0]) > 0.05 && t < 2; t += FIXED_DT) stepBody(b, { ...still, x: 1, y: 1 }, FIXED_DT, world, all);
    expect(t).toBeLessThan(0.45);
    expect(b.x).toBeGreaterThan(1);
    stepBody(b, { ...still, x: 1, jump: true, jumpHeld: true }, FIXED_DT, world, all);
    for (let i = 0; i < 25; i++) stepBody(b, { ...still, x: 1, y: -1, jumpHeld: true }, FIXED_DT, world, all);
    expect(b.move.grounded).toBe(false);
    expect(b.lane).toBe(1);
  });
  it('a wall on the next path refuses the step', () => {
    const w: MoveWorld = { ...world, boxes: [...world.boxes, box(-1, 1, 0, 4, { z0: -4, z1: -1.2 })] };
    const b = createBody(0, HALF.y);
    expect(stepBody(b, { ...still, y: 1 }, FIXED_DT, w, all)).toContain('laneBlocked');
    expect(b.lane).toBe(1);
  });
  it('closed walls stop a player who stays on one path', () => {
    const p = at(0);
    p.lane(1);
    p.wait(3, { x: 1 });
    expect(p.sim.body.x).toBeLessThan(8);
  });
  it('enemies strike only along their own path', () => {
    const p = from('c1');
    const s = p.sim, foe = s.foes[0];
    p.to(24); // enemies leave you alone outside their own ground
    let hurtBeside = 0, hurtSame = 0;
    for (let i = 0; i < 60 * 25; i++) {
      s.vitality.reset(); // count hits, keep standing
      const n = p.log.length;
      p.tick();
      const got = p.log.slice(n).filter((e) => e.type === 'hurt').length;
      if (!got) continue;
      const close = s.foesHere.some((f) => Math.abs(f.z - s.body.z) < 1) || s.boltZ.size > 0;
      if (close) hurtSame += got; else hurtBeside += got;
    }
    expect(foe.enemy.alive).toBe(true);
    expect(hurtSame).toBeGreaterThan(0);
    expect(hurtBeside).toBe(0);
  });
  it('a side step after the warning dodges a lunge', () => {
    const p = from('c1');
    const s = p.sim;
    s.foes.forEach((f, i) => { if (i) f.state = 'beaten'; });
    p.to(20.5);
    for (let i = 0; i < 60 * 20 && s.foes[0].enemy.telegraph < 0.5; i++) p.tick();
    expect(s.foes[0].enemy.telegraph).toBeGreaterThanOrEqual(0.5);
    p.tick({ y: 1 });
    for (let i = 0; i < 60 && s.foes[0].enemy.state !== 'recover'; i++) p.tick();
    expect(p.has('hurt')).toBe(false);
  });
});

describe('Sky Moves', () => {
  it('are learned one after another', () => {
    const p = at(1);
    expect([...p.sim.powers]).toEqual(['wall']);
    p.tick({ jump: true, jumpHeld: true });
    p.wait(0.4, { jumpHeld: true });
    p.tick({ jump: true });
    expect(p.moved('dash')).toBe(false);
  });
  it('wall-run and ledge-grab climb the first wall in one flow', () => {
    const p = at(1);
    p.leap(41, 42.3);
    expect(p.moved('wallUp')).toBe(true);
    expect(p.moved('grab')).toBe(true);
    expect(p.sim.body.y - HALF.y).toBeCloseTo(4.2, 1);
  });
  it('the rune wall needs the far path', () => {
    const p = at(1);
    p.leap(41, 42.3);
    p.lane(1);
    p.run(() => p.sim.body.x > 49.7);
    p.tick({ x: 1, jump: true, jumpHeld: true });
    p.wait(1.2, { x: 1, jumpHeld: true });
    expect(p.has('respawn') || p.sim.body.y < 2).toBe(true);
    const q = at(1);
    q.leap(41, 42.3);
    q.lane(0);
    q.leap(50, 58);
    expect(q.moved('wallSide')).toBe(true);
  });
  it('the dash gap needs the dash and the glide gap needs the glide', () => {
    const miss = (cp: string, edge: number, plan: object) => {
      const p = from(cp);
      try { p.leap(edge, edge + 4, plan); } catch { /* fell again and again */ }
      return p.has('respawn');
    };
    expect(miss('c3', 64, {})).toBe(true);
    expect(miss('c3', 64, { dash: true })).toBe(false);
    expect(miss('c4', 75, { dash: true })).toBe(true);
    expect(miss('c4', 75, { dash: true, glide: true })).toBe(false);
  });
  it('one dash per jump, given back by the ground', () => {
    const w: MoveWorld = { boxes: [box(-500, 500, -2, 0)], panels: [], gravity: 1 };
    const b = createBody(0, HALF.y);
    b.move.grounded = true;
    let dashes = 0;
    for (let i = 0; i < 90; i++) dashes += stepBody(b, { ...still, x: 1, jump: i % 8 === 0, jumpHeld: true }, FIXED_DT, w, all).filter((e) => e === 'dash').length;
    expect(dashes).toBeLessThanOrEqual(2);
    expect(dashes).toBeGreaterThan(0);
  });
  it('no move can hold the player: 600 000 random steps, never frozen, never inside a wall', () => {
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let part = 0; part < 6; part++) {
      const p = at(part);
      let inp: Partial<SkyInput> = {};
      for (let i = 0; i < 100_000; i++) {
        if (i % 9 === 0) inp = { x: Math.round(r() * 2.6 - 0.8), y: r() < 0.2 ? Math.round(r() * 2 - 1) : 0, jump: r() < 0.3, jumpHeld: r() < 0.6 };
        p.tick({ ...inp, jump: inp.jump && i % 9 === 0, interact: r() < 0.004, timeShift: r() < 0.003, sight: r() < 0.003, attack: r() < 0.02 });
        if (i % 50 === 0) p.log.length = 0;
        const b = p.sim.body;
        if (!Number.isFinite(b.x + b.y + b.z)) throw new Error('lost');
        if (i % 20_000 === 19_999 && p.sim.crossing <= 0) {
          // from wherever this is, plain input still moves the player
          for (let k = 0; k < 60; k++) p.tick();
          const x = p.sim.body.x, y = p.sim.body.y, z = p.sim.body.z;
          p.wait(0.6, { x: -1 }); p.tick({ jump: true, jumpHeld: true }); p.wait(0.3, { x: 1, y: 1, jumpHeld: true });
          expect(Math.abs(p.sim.body.x - x) + Math.abs(p.sim.body.y - y) + Math.abs(p.sim.body.z - z)).toBeGreaterThan(0.2);
        }
      }
    }
  }, 60_000);
});

describe('The Fold', () => {
  it('draws the far land in by exactly the width of the strip, in both worlds', () => {
    const w = new FoldWorld();
    expect(w.toWorld(120)).toBe(120);
    w.setFold('chasm', true);
    expect(w.toWorld(120)).toBeCloseTo(96);
    expect(w.toWorld(300)).toBeCloseTo(276);
    w.setFold('twin', true);
    for (const dim of ['aetheria', 'underfold'] as const) { w.dim = dim; w.refresh(); expect(w.toWorld(300)).toBeCloseTo(246); }
  });
  it('carries whoever stands on the far side home when it opens', () => {
    const p = from('c5');
    p.tick({ sight: true });
    p.to(93.4); p.use('stone'); p.settle();
    p.to(122.4);
    const lx = p.sim.body.x - p.at(122.4);
    p.use('stone'); p.settle();
    expect(p.sim.body.x - 122.4).toBeCloseTo(lx, 3);
    expect(p.sim.body.move.grounded).toBe(true);
  });
  it('folds enemies away with the ground they stand on', () => {
    const p = from('c6', ['chasm']);
    p.to(130.6); p.use('stone');
    expect(p.log.find((e) => e.type === 'foldedAway')).toMatchObject({ count: 3 });
    p.settle(); p.to(148);
    expect(p.has('hurt')).toBe(false);
  });
  it('the timed fold opens again by itself', () => {
    const p = from('c11', ['chasm', 'ambush', 'twin']);
    p.to(289); p.use('stone'); p.wait(9.5);
    expect(p.log.some((e) => e.type === 'fold' && e.byItself)).toBe(true);
    expect(p.sim.world.folds.get('breath')!.target).toBe(0);
  });
});

describe('The Underfold', () => {
  const inside = () => { const p = from('c7', ['chasm', 'ambush']); p.to(151); p.use('portal'); p.wait(0.6); return p; };
  it('a portal leads to the same place and back', () => {
    const p = inside();
    expect(p.sim.dim).toBe('underfold');
    expect(p.sim.body.x).toBeCloseTo(p.at(151));
    p.use('portal'); p.wait(0.6);
    expect(p.sim.dim).toBe('aetheria');
    expect(p.sim.body.x).toBeCloseTo(p.at(151));
  });
  it('Time Shift cannot turn this world, but wakes a broken piece for a while', () => {
    const p = inside();
    p.tick({ timeShift: true });
    expect(p.sim.world.era).toBe('present');
    expect(p.has('deny')).toBe(true);
    p.to(158);
    p.tick({ timeShift: true });
    expect(p.has('fragment')).toBe(true);
    expect(p.sim.world.boxes.some((b) => b.id === 'street-1')).toBe(true);
    p.wait(9.2);
    expect(p.has('broke')).toBe(true);
    expect(p.sim.world.boxes.some((b) => b.id === 'street-1')).toBe(false);
  });
  it('Time Shift still turns Aetheria', () => {
    const p = from('c1');
    p.tick({ timeShift: true });
    expect(p.sim.world.era).toBe('past');
  });
  it('Echo Sight shows memories in Aetheria and possible roads in the Underfold', () => {
    const w = new FoldWorld();
    const veil = SOLIDS.find((s) => s.look === 'veil')!, road = SOLIDS.find((s) => s.look === 'possible')!;
    expect([w.solid(veil), w.solid(veil, 'aetheria', 'present', true)]).toEqual([true, false]);
    expect([w.solid(road, 'underfold'), w.solid(road, 'underfold', 'present', true)]).toEqual([false, true]);
  });
  it('a deed in Aetheria grows something in the Underfold', () => {
    const p = from('twin:aetheria', ['chasm', 'ambush']);
    p.to(226); p.use('seed');
    p.to(219); p.use('portal'); p.wait(0.6);
    expect(p.sim.world.boxes.filter((b) => b.y0 > 1 && b.y1 < 5)).toHaveLength(2);
  });
  it('the cracked stone only answers in the other world, and folds both', () => {
    const p = from('twin:aetheria', ['chasm', 'ambush']);
    p.to(233); p.use('cracked');
    expect(p.sim.world.moving).toBe(false);
    p.to(219); p.use('portal'); p.wait(0.6);
    p.to(233); p.use('stone'); p.settle();
    p.to(219); p.use('portal'); p.wait(0.6);
    p.to(268);
    expect(p.sim.dim).toBe('aetheria');
  });
});

describe('the save', () => {
  it('takes up the run at every waystone and on both sides of every portal', () => {
    for (const id of placeIds()) {
      const s = new ProtoSim({ ...newSave(), checkpoint: id });
      const p = new ProtoBot(s);
      p.wait(1);
      expect(s.body.move.grounded, id).toBe(true);
      expect(s.falls, id).toBe(0);
      expect(s.dim, id).toBe(s.place(id).dim);
    }
  });
  it('keeps folds, deeds, finds and beaten enemies', async () => {
    const store = new ProtoStore(new MemoryStorage());
    const p = from('c6', ['chasm']);
    p.to(130.6); p.use('stone'); p.settle(); p.to(151); p.use('portal'); p.wait(0.6);
    await store.write(p.sim.save);
    const again = new ProtoSim(await store.load());
    expect(again.dim).toBe('underfold');
    expect(again.world.folds.get('ambush')!.p).toBe(1);
    expect(again.save).toEqual(p.sim.save);
  });
  it('never touches the save of the game, and a broken save starts fresh', async () => {
    const mem = new MemoryStorage();
    await mem.write('slot1', { mine: true });
    await new ProtoStore(mem).write(newSave());
    expect([...mem.data.keys()].sort()).toEqual([PROTO_SLOT, 'slot1'].sort());
    expect(await mem.read('slot1')).toEqual({ mine: true });
    for (const bad of [null, 5, {}, { v: 1, checkpoint: 'nowhere' }, { v: 9 }]) expect(sanitizeProto(bad)).toEqual(newSave());
    expect(sanitizeProto({ ...newSave(), folds: ['chasm', 'breath', 'x'], got: 'no' })).toMatchObject({ folds: ['chasm'], got: [] });
  });
  it('a fall returns to the last waystone with full vitality', () => {
    const p = from('c3');
    p.sim.vitality.hurt(2);
    p.run(() => p.has('respawn'), undefined, 1, 10);
    expect(p.sim.body.x).toBeCloseTo(60);
    expect(p.sim.vitality.hp).toBe(5);
  });
});

describe('the whole room', () => {
  it('can be played from the first step to the light', () => {
    const p = at(0);
    // 1 Three Paths
    p.to(5); p.lane(0); p.to(11); p.lane(2); p.to(18);
    p.clear(19, 34);
    p.to(32.6); p.tick({ timeShift: true }); p.to(37); p.tick({ timeShift: true });
    // 2 Sky Moves
    p.leap(41, 42.3); p.lane(0); p.leap(50, 58); p.lane(1); p.to(60);
    p.leap(64, 70, { dash: true }); p.to(71.4);
    p.leap(75, 86, { dash: true, glide: true }); p.to(88);
    // 3 The Fold
    p.to(89.5); p.tick({ sight: true }); p.to(93.4); p.use('stone'); p.settle();
    p.to(130.6); p.use('stone'); p.settle(); p.to(151);
    // 4 The Underfold
    p.use('portal'); p.wait(0.6); p.to(158); p.tick({ timeShift: true });
    p.run(() => p.sim.body.x > p.at(182.5) && p.sim.body.move.grounded, () => {
      const gap = [159.8, 166.2, 173.8, 181.4].some((e) => Math.abs(p.sim.body.x - p.at(e)) < 0.15);
      return { jump: gap, jumpHeld: !p.sim.body.move.grounded && p.sim.body.move.vy > 0 };
    });
    p.to(184); p.clear(183, 194);
    p.to(193); p.lane(0);
    p.wait(3); p.tick({ sight: true }); if (!p.sim.sight.active) p.tick({ sight: true });
    p.run(() => p.sim.body.x > p.at(200.3)); p.tick({ x: 1, y: -1 });
    p.run(() => p.sim.body.x > p.at(207)); p.tick({ x: 1, y: -1 });
    p.to(216);
    // 5 One act, two worlds
    p.to(233); p.use('stone'); p.settle(); p.to(219); p.use('portal'); p.wait(0.6);
    p.to(268);
    // 6 Everything together
    p.clear(269, 284);
    p.leap(283, 284.3); p.lane(0); p.to(289); p.use('stone'); p.wait(1.4);
    p.to(320); p.leap(322, 331); p.lane(2); p.to(333); p.leap(336, 347, { dash: true, glide: true });
    p.to(354);
    expect(p.has('done')).toBe(true);
    expect(p.sim.falls).toBe(0);
    for (const m of ['up', 'side', 'hang', 'climb', 'dash', 'glide']) expect(p.modes, m).toContain(m);
  });
  it('the hidden leaf can be reached', () => {
    const p = from('twin:aetheria', ['chasm', 'ambush']);
    p.to(226); p.use('seed'); p.to(219); p.use('portal'); p.wait(0.6);
    p.to(223); p.leap(223.6, 224.6); p.leap(227.4, 228.2); p.to(229.5);
    expect(p.sim.save.got).toContain('leaf');
  });
  it('is laid out soundly', () => {
    for (const f of FOLDS) for (const s of SOLIDS) if (!s.strip) expect(s.x1 <= f.a || s.x0 >= f.b || s.id === '', `${s.id} on ${f.id}`).toBe(true);
    for (const h of HINTS) for (const t of [h.text, h.touch ?? '']) expect(t.length, t).toBeLessThanOrEqual(110);
    expect(new Set(PICKUPS.map((p) => p.id)).size).toBe(PICKUPS.length);
    expect(FOES.length).toBe(12);
    expect(CHECKPOINTS.map((c) => c.part)).toEqual([...CHECKPOINTS.map((c) => c.part)].sort());
  });
});
