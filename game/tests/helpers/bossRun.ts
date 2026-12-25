import { CombatManager, type CombatEvent } from '../../src/combat/CombatManager';
import type { GuardianDef } from '../../src/bosses/GuardianConfig';
import type { LevelDef } from '../../src/levels/LevelData';
import type { CharacterId } from '../../src/config/characters';
import { encountersForLevel } from '../../src/levels/data/encounters';
import { FIXED_DT } from '../../src/config/physics';
import { TEMPORAL_FIELD } from '../../src/config/abilities';
import { Sim } from './sim';

/** A whole boss fight with real level, physics and combat, played by a simple but honest bot that sees only what the floor shows. */
export async function bossRun(level: LevelDef, boss: GuardianDef, character: CharacterId, sees: boolean) {
  const s = await Sim.create(level);
  const stand = boss.arena.groundY + 0.82;
  s.level.mech.restore(null);
  s.player.setCharacter(character);
  const cm = new CombatManager(level, encountersForLevel(level.id), new Set(), boss);
  cm.startLevel(encountersForLevel(level.id).map((e) => e.id));
  const g = cm.guardian!;
  const log: CombatEvent[] = [];
  const { minX, maxX } = boss.arena;
  s.player.teleport(minX - 2, stand);
  s.step(20);
  let jump = 0, tick = 0, falls = 0, seconds = 0;
  for (; seconds < 400 && g.spear !== 'free'; seconds += FIXED_DT) {
    const p = s.pos;
    // without Echo Sight: go for whichever figure is nearest
    const target = sees ? g.x : [g.x, ...g.decoys].reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a));
    const dx = target - p.x;
    const toward = Math.sign(dx) || 1;
    let x = 0, attackPressed = false;
    const wave = g.waves.some((w) => w.lane === undefined && w.era === s.time.era && Math.sign(p.x - w.x) === w.dir && Math.abs(p.x - w.x) < 1.8);
    const reach = 1.5 + 0.45;
    const under = g.attack === 'recall' && (g.state === 'windup' || g.state === 'strike') ? g.marks.filter((m) => Math.abs(m - p.x) < reach) : [];
    const free = [p.x];
    for (let d = 0.2; d < 9; d += 0.2) free.push(p.x - d, p.x + d);
    if (g.state === 'asleep') x = 1;
    else if (under.length) {
      const to = free.find((c) => c > minX - 1 && c < maxX - 0.6 && g.marks.every((m) => Math.abs(m - c) > reach));
      if (to !== undefined) x = Math.sign(to - p.x);
    } else if (g.state === 'windup' && (g.attack === 'slam' || g.attack === 'tidebreak') && Math.abs(g.x - p.x) < 3.4) x = p.x < minX + 1 ? 1 : p.x > maxX - 1 ? -1 : -Math.sign(g.x - p.x);
    else if (g.state === 'open' && !wave) {
      if (g.warded(s.time.era, false)) s.shift();
      if (Math.abs(dx) > 1.5) x = toward;
      else if (s.player.facing !== toward) x = toward * 0.3;
      else attackPressed = !g.warded(s.time.era, false);
    }
    // walls of sound: to the quiet path, one step at a time
    const sings = g.attack === 'chorus' && (g.state === 'windup' || g.state === 'strike' || g.waves.some((w) => w.lane !== undefined));
    s.script.y = sings && s.player.lane !== g.quiet && tick++ % 30 < 4 ? Math.sign(s.player.lane - g.quiet) : 0;
    if (!sings) tick = 0;
    if (wave && s.player.move.grounded) jump = 20;
    s.script.x = x;
    if (jump-- > 0) s.script.down.add('jump'); else s.script.down.delete('jump');
    s.step();
    const q = s.pos;
    const ev = cm.update(FIXED_DT, {
      attackPressed,
      player: { x: q.x, y: q.y, z: q.z, facing: s.player.facing, character, era: s.time.era },
      field: s.field.active ? { active: true, x: q.x, y: q.y, radius: TEMPORAL_FIELD.radius } : null,
    } as Parameters<CombatManager['update']>[1]);
    log.push(...ev);
    if (ev.some((e) => e.type === 'playerDown')) {
      falls++;
      cm.respawn();
      s.player.teleport(minX - 2, stand);
    }
  }
  s.script.down.delete('jump');
  s.goTo(boss.spear.x);
  return { falls, hurt: log.filter((e) => e.type === 'playerHurt').length, seconds, claimed: g.claim(s.pos.x, s.pos.y), count: (t: string) => log.filter((e) => e.type === t).length };
}
