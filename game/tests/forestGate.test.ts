import { beforeEach, describe, expect, it } from 'vitest';
import { ROADS } from '../src/levels/data/roads';
import { Sim } from './helpers/sim';
import { FOREST_GATE } from '../src/levels/data/forestGatePrototype';

/** The road's bridge stands in the Past, where the last stone leaves the player. */
const ROAD_SHIFTS = 0;

/**
 * Headless traversal of the Milestone 1 test puzzle with the real physics,
 * player controller and level runtime. Proves the puzzle is solvable by Aaron
 * alone (spec §8 rule 8) and that each obstacle actually requires its era.
 */
describe('Forest Gate puzzle (headless physics)', () => {
  let s: Sim;
  beforeEach(async () => {
    s = await Sim.create(FOREST_GATE);
    s.settle();
  });

  it('spawns Aaron grounded', () => {
    expect(s.player.move.grounded).toBe(true);
    expect(s.pos.y).toBeCloseTo(0.82, 1);
  });

  it('the chasm cannot be crossed in the Present', () => {
    s.player.teleport(20, 1);
    s.settle();
    const crossed = s.run(1, (p) => p.x > 31 && p.y > -0.5, 6, true);
    expect(crossed).toBe(false);
    expect(s.pos.y).toBeLessThan(-3); // fell into the ravine
  });

  it('the Past bridge crosses the chasm', () => {
    s.player.teleport(20, 1);
    s.settle();
    expect(s.shift().ok).toBe(true);
    expect(s.time.era).toBe('past');
    expect(s.run(1, (p) => p.x > 32, 6)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the sealed gate blocks the Past, even with jumping', () => {
    s.player.teleport(36, 1);
    s.settle();
    s.shift();
    s.run(1, () => false, 4, true);
    expect(s.pos.x).toBeLessThan(41.4);
  });

  it('shifting back while pressed against the gate is allowed', () => {
    s.player.teleport(36, 1);
    s.settle();
    s.shift();
    s.run(1, () => false, 2);
    s.step(60); // cooldown
    expect(s.shift().ok).toBe(true);
    expect(s.time.era).toBe('present');
  });

  it('regression: jumping while pressed against short rubble clears it', () => {
    s.player.teleport(39, 1);
    s.settle();
    s.run(1, () => false, 1); // press into the rubble without jumping
    expect(s.run(1, (p) => p.x > 43, 3, true)).toBe(true);
  });

  it('the shrine cliff is too high in the Present', () => {
    s.player.teleport(45, 1);
    s.settle();
    s.run(1, () => false, 4, true);
    expect(s.pos.y).toBeLessThan(2);
  });

  it('blocks a shift that would materialise stairs inside Aaron', () => {
    s.player.teleport(50.5, 1);
    s.settle();
    const r = s.shift();
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/solid/i);
    expect(s.time.era).toBe('present');
  });

  it('full solution: Aaron alone reaches the Time Shrine (all mandatory stages)', () => {
    const goal = FOREST_GATE.triggers.find((t) => t.kind === 'goal')!;
    // 1. walk & hop the ruins to the chasm edge
    expect(s.run(1, (p) => p.x > 20.5, 10, true)).toBe(true);
    s.settle();
    // 2. Past: bridge
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 40.9, 8)).toBe(true);
    s.step(60);
    // 3. Present: gate has crumbled
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 47, 6, true)).toBe(true);
    s.settle();
    s.step(60);
    // 4. Past: ancient stairs
    expect(s.shift().ok).toBe(true);
    expect(s.run(1, (p) => p.x > 56 && p.y > 4, 8, true)).toBe(true);
    s.settle();
    // 5. Mural awakens Echo Sight (hop the fallen column base on the way)
    expect(s.goTo(63, true)).toBe(true);
    expect(s.interact().map((e) => e.type)).toContain('awaken');
    expect(s.echo.unlocked).toBe(true);
    // 6. The ancient tree bars the way in the Past
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(70.7);
    // 7. Present: the tree has fallen; light the star, then the sun
    expect(s.goTo(69)).toBe(true); // step clear of where the trunk stands
    s.step(60);
    expect(s.shift().ok).toBe(true);
    expect(s.goTo(85)).toBe(true);
    expect(s.interact()).toEqual([{ type: 'stone', id: 'stone-star', outcome: 'progress' }]);
    expect(s.goTo(75)).toBe(true);
    expect(s.interact()).toEqual([{ type: 'stone', id: 'stone-sun', outcome: 'progress' }]);
    // 8. The moon stone is dead in the Present…
    expect(s.goTo(80)).toBe(true);
    expect(s.interact()[0].type).toBe('dormant');
    // …but answers in the Past, which opens the shrine door
    s.step(60);
    expect(s.shift().ok).toBe(true);
    const ev = s.interact().map((e) => e.type);
    expect(ev).toEqual(['stone', 'doorOpened']);
    expect(s.level.mech.isDoorOpen('shrine-door')).toBe(true);
    // 9. Walk through the door and along the road to the shrine
    expect(s.travelRoad(ROADS.l2)).toBe('crossed');
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 8)).toBe(true);
    const hit = s.level.query(s.pos.x, s.pos.y, s.time.era);
    expect(hit.goal?.id).toBe('goal');
    expect(s.time.shiftsThisLevel).toBe(5 + ROAD_SHIFTS);
  });
});

describe('Echo Gate (Milestone 2 puzzle, headless physics)', () => {
  let s: Sim;
  beforeEach(async () => {
    s = await Sim.create(FOREST_GATE);
    s.settle();
  });
  const onCliff = (x: number) => {
    s.player.teleport(x, 4.5);
    s.settle();
  };

  it('the shrine door blocks the way until the seal is solved, even jumping', () => {
    onCliff(87);
    s.run(1, () => false, 3, true);
    expect(s.pos.x).toBeLessThan(89.4);
    expect(s.level.mech.isDoorOpen('shrine-door')).toBe(false);
  });

  it('the ancient tree cannot be jumped in the Past, even from the Echo ledge', () => {
    onCliff(68);
    s.step(60);
    s.shift();
    expect(s.time.era).toBe('past');
    s.player.teleport(68.9, 9.4); // standing on the hidden ledge
    s.echo.unlocked = true;
    s.echo.toggle();
    s.settle();
    s.run(1, () => false, 2.5, true);
    expect(s.pos.x).toBeLessThan(70.7);
  });

  it('Echo Sight stays locked until the mural is touched', () => {
    onCliff(63);
    expect(s.echo.toggle().ok).toBe(false);
    expect(s.level.mech.nearest(s.pos.x, s.pos.y)?.id).toBe('mural');
    const ev = s.interact();
    expect(ev[0]).toMatchObject({ type: 'awaken', ability: 'echoSight' });
    expect(s.echo.toggle().ok).toBe(true);
    // touching it again just shows its lore
    expect(s.interact()[0].type).toBe('lore');
  });

  it('a wrong order resets the stones', () => {
    onCliff(75);
    expect(s.interact()[0]).toMatchObject({ type: 'stone', outcome: 'wrong' });
    expect(s.level.mech.litStones('shrine-seal')).toEqual([]);
  });

  it('lit stones stay lit across Time Shifts', () => {
    onCliff(85);
    s.interact();
    s.step(60);
    s.shift();
    expect(s.level.mech.litStones('shrine-seal')).toEqual(['stone-star']);
  });

  it('the hidden path is solid only during Echo Sight and leads to the ledge', () => {
    onCliff(57);
    // without Echo Sight: the column base is as high as Aaron gets
    s.run(1, () => false, 2, true);
    expect(s.pos.y).toBeLessThan(6);
    // with Echo Sight: climb to the ledge
    onCliff(56.6);
    s.echo.unlocked = true;
    s.echo.toggle();
    s.step(20);
    expect(s.level.mech.pathSolid('echo-step-1')).toBe(true);
    // a player-like climb: walk to each edge, then one running jump
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 5.3, 58.0)).toBe(true); // column base
    expect(s.goTo(59.2, false, 3, 15)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 6.7, 61.2)).toBe(true); // step 1
    expect(s.goTo(62.6, false, 3, 15)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 8.0, 65.0)).toBe(true); // step 2
    // the Time Shard rests on step 2 (Milestone 4)
    const shard = s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, s.echo.strength);
    expect(shard.map((e) => e.type === 'collected' && e.def.id)).toContain('shard-echo');
    expect(s.goTo(66.4, false, 3, 15)).toBe(true);
    expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.y > 9.2, 68.4)).toBe(true); // ledge
    expect(s.pos.x).toBeGreaterThan(67.4);
    // standing on the ledge discovers the hidden place
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).secret?.id).toBe('secret-ledge');
    expect(s.echo.active).toBe(true); // a deliberate climb fits inside one Echo Sight
    // when the sight fades the path vanishes and Aaron drops safely to the cliff top
    s.echo.end();
    s.step(120);
    expect(s.level.mech.pathSolid('echo-ledge')).toBe(false);
    expect(s.pos.y).toBeLessThan(5);
    expect(s.pos.y).toBeGreaterThan(4);
  });

  it('a path never materialises inside Aaron', () => {
    s.player.teleport(61.6, 5.4); // where echo-step-1 would appear
    s.echo.unlocked = true;
    s.echo.toggle();
    s.step(1);
    expect(s.level.mech.pathSolid('echo-step-1')).toBe(false);
  });

  it('memory fragments can only be collected with Echo Sight', () => {
    onCliff(65);
    expect(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, s.echo.strength)).toEqual([]);
    s.echo.unlocked = true;
    s.echo.toggle();
    s.step(40);
    const ev = s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, s.echo.strength);
    expect(ev.map((e) => e.type === 'collected' && e.def.id)).toEqual(['memory-awakening']);
    // and only once
    expect(s.level.mech.checkPickups(s.pos.x, s.pos.y, s.time.era, s.echo.strength)).toEqual([]);
  });

  it('the Sun Disc relic only exists in the Past', () => {
    s.player.teleport(34.6, 1);
    s.settle();
    expect(s.level.mech.checkPickups(s.pos.x, s.pos.y, 'present', 0)).toEqual([]);
    const ev = s.level.mech.checkPickups(s.pos.x, s.pos.y, 'past', 0);
    expect(ev.length).toBe(1);
  });

  it('is Level 2 of Chapter 1, keeping its original id for old saves', () => {
    expect(FOREST_GATE.number).toBe(2);
    expect(FOREST_GATE.chapter).toBe(1);
    expect(FOREST_GATE.id).toBe('proto-forest-gate');
  });

  it('the gate-keeper data log lies in the clearing, in either era', () => {
    s.player.teleport(36.4, 1);
    s.settle();
    const ev = s.level.mech.checkPickups(s.pos.x, s.pos.y, 'present', 0);
    expect(ev.map((e) => e.type === 'collected' && e.def.id)).toEqual(['log-clearing']);
  });

  it('every collectible and Echo path is within reach (no unreachable optional content)', () => {
    // fragments/relic sit within jump height (2 m) of a standable surface
    const surfaces = [0, 3.6, 4.6, 6.0, 7.3, 8.5];
    for (const c of FOREST_GATE.collectibles ?? []) {
      expect(surfaces.some((y) => c.y - y > 0 && c.y - y < 2.0)).toBe(true);
    }
  });

  it('restoring a solved state reopens the door (resume at checkpoint)', () => {
    s.level.mech.restore({ used: ['mural'], solved: ['shrine-seal'] });
    expect(s.level.mech.isDoorOpen('shrine-door')).toBe(true);
    expect(s.level.mech.isUsed('mural')).toBe(true);
    s.level.mech.restore(null);
    expect(s.level.mech.isDoorOpen('shrine-door')).toBe(false);
  });
});
