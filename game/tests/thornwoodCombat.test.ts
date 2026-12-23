import { describe, expect, it } from 'vitest';
import { Sim } from './helpers/sim';
import { THORNWOOD } from '../src/levels/data/thornwood';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { encountersForLevel } from '../src/levels/data/encounters';
import { FIXED_DT } from '../src/config/physics';

/**
 * Level 3 with the real player physics and the combat manager stepped together:
 * the Shadowling encounter never blocks the route (enemies have no colliders and
 * the encounter is optional), so the level can be finished without fighting.
 */
describe('Level 3 · combat never blocks progression', () => {
  it('Aerin opens the root door and runs through the active encounter to the goal', async () => {
    const s = await Sim.create(THORNWOOD);
    s.level.mech.restore(null);
    const cm = new CombatManager(THORNWOOD, encountersForLevel(THORNWOOD.id));
    cm.startLevel();
    const log: CombatEvent[] = [];
    const tick = () => {
      const p = s.pos;
      log.push(...cm.update(FIXED_DT, {
        attackPressed: false,
        player: { x: p.x, y: p.y, facing: s.player.facing, character: s.player.character, era: s.time.era },
        field: null,
      }));
    };
    const orig = s.step.bind(s);
    s.step = (n = 1) => { for (let i = 0; i < n; i++) { orig(1); tick(); } };

    s.player.setCharacter('aerin');
    s.player.teleport(54.9, 0.82);
    s.step(30);
    expect(s.interact().map((e) => e.type)).toContain('doorOpened');
    s.step(150);
    expect(s.run(1, (p) => p.x > 66, 4)).toBe(true);
    expect(cm.encounters.stateOf('l3-root-yard')).toBe('active');
    const goal = THORNWOOD.triggers.find((t) => t.kind === 'goal')!;
    expect(s.run(1, (p) => Math.abs(p.x - goal.x) < goal.w / 2, 10)).toBe(true);
    expect(s.level.query(s.pos.x, s.pos.y, s.time.era).goal?.id).toBe('goal');
    expect(log.some((e) => e.type === 'warning')).toBe(true);
    expect(log.some((e) => e.type === 'playerDown')).toBe(false);
    // left behind, the encounter ended unfinished and its enemies were removed
    expect(log.some((e) => e.type === 'abandoned')).toBe(true);
    expect(cm.enemies.count).toBe(0);
  });
});
