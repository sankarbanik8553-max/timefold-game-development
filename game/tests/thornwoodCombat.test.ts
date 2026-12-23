import { describe, expect, it } from 'vitest';
import { Sim } from './helpers/sim';
import { THORNWOOD } from '../src/levels/data/thornwood';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { encountersForLevel } from '../src/levels/data/encounters';
import { sealId } from '../src/levels/road';
import { FIXED_DT } from '../src/config/physics';

/** Level 3 with the real player physics, the seals and the combat manager stepped together. */
describe('Level 3 · the first fight holds the road', () => {
  it('Aerin opens the root door, cannot run through, and can always step back', async () => {
    const s = await Sim.create(THORNWOOD);
    s.level.mech.restore(null);
    const cm = new CombatManager(THORNWOOD, encountersForLevel(THORNWOOD.id));
    cm.startLevel();
    const log: CombatEvent[] = [];
    const orig = s.step.bind(s);
    s.step = (n = 1) => {
      for (let i = 0; i < n; i++) {
        s.player.bodies = cm.bodies();
        orig(1);
        cm.vitality.heal();
        log.push(...cm.update(FIXED_DT, {
          attackPressed: false,
          player: { x: s.pos.x, y: s.pos.y, facing: s.player.facing, character: s.player.character, era: s.time.era },
          field: null,
        }));
        for (const d of cm.encounters.defs) s.level.mech.setSeal(sealId(d.id), cm.encounters.sealed(d.id));
      }
    };
    s.player.setCharacter('aerin');
    s.player.teleport(54.9, 0.82);
    s.step(30);
    expect(s.interact().map((e) => e.type)).toContain('doorOpened');
    s.step(150);
    expect(s.run(1, (p) => p.x > 66, 4)).toBe(true);
    expect(cm.encounters.stateOf('l3-root-yard')).toBe('active');
    expect(s.run(1, (p) => p.x > 80.5, 12, true)).toBe(false);
    expect(log.some((e) => e.type === 'warning')).toBe(true);
    // walking back out ends the fight; it waits, still sealed, for the next try
    expect(s.run(-1, (p) => p.x < 54.5, 12, true)).toBe(true);
    expect(log.some((e) => e.type === 'abandoned')).toBe(true);
    expect(cm.enemies.count).toBe(0);
    expect(cm.encounters.sealed('l3-root-yard')).toBe(true);
  });
});
