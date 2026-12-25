import { startUidsAt } from '../../src/enemies/EnemyAI';
import { Sim } from './sim';
import { CAMPAIGN_LEVELS } from '../../src/levels/campaign';
import { sealId, type RoadDef } from '../../src/levels/road';
import { encountersForLevel } from '../../src/levels/data/encounters';
import { CombatManager, type CombatEvent } from '../../src/combat/CombatManager';
import { weaponFor } from '../../src/combat/WeaponManager';
import { FIXED_DT } from '../../src/config/physics';
import type { LevelDef } from '../../src/levels/LevelData';

export const levelOf = (r: RoadDef): LevelDef => CAMPAIGN_LEVELS.find((l) => l.id === r.levelId)!;

/** A level with its fights, seals and enemy bodies wired up as the game does it. */
export async function battlefield(r: RoadDef, uid = 1) {
  startUidsAt(uid);
  const def = levelOf(r);
  const s = await Sim.create(def);
  const cm = new CombatManager(def, encountersForLevel(def.id));
  cm.startLevel();
  const log: CombatEvent[] = [];
  let attack = false;
  const inner = s.step.bind(s);
  s.step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      s.player.bodies = cm.bodies();
      inner(1);
      log.push(...cm.update(FIXED_DT, { attackPressed: attack, player: { x: s.pos.x, y: s.pos.y, facing: s.player.facing, character: s.player.character, era: s.time.era }, field: null }));
      attack = false;
      for (const d of cm.encounters.defs) s.level.mech.setSeal(sealId(d.id), cm.encounters.sealed(d.id));
    }
  };
  /** Plays a fight with strikes, steps and jumps only (no skills, no upgrades). Returns the falls it took, or -1. */
  const fight = (id: string, dodges = true, limit = 150): number => {
    let falls = 0;
    const d = cm.encounters.defs.find((e) => e.id === id)!;
    const start = d.arena.minX - 1.6;
    let jump = 0;
    for (let i = 0; i < limit / FIXED_DT; i++) {
      if (cm.encounters.stateOf(id) === 'cleared') {
        s.script.x = 0;
        s.script.down.clear();
        return falls;
      }
      if (!cm.vitality.alive) {
        falls++;
        cm.respawn();
        s.player.teleport(start, d.arena.groundY + 0.82);
        s.step(20);
      }
      const p = s.pos;
      const foes = cm.enemies.active.filter((e) => e.alive);
      const e = foes.filter((f) => f.vulnerable).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
      const threat = dodges && foes.find((f) => (f.state === 'prepareAttack' && f.telegraph > 0.35 || f.state === 'attack') && f.cfg.attack.shape !== 'bolt' && Math.abs(f.x - p.x) < f.cfg.attack.reach + 1.4);
      s.script.x = 0;
      jump--;
      // a careful player hops over a bolt that is about to arrive, and uses the post when it is at hand
      if (dodges && s.player.move.grounded && cm.bolts.live.some((b) => (p.x - b.x) * b.vx > 0 && Math.abs(p.x - b.x) < 2.6)) jump = 20;
      if (dodges && foes.some((f) => f.cfg.machine && !f.disabled)) {
        const post = cm.nearPost(p.x, p.y);
        if (post && cm.postReady(post.id)) cm.usePost(p.x, p.y);
      }
      if (threat) {
        const away = p.x >= threat.x ? 1 : -1;
        s.script.x = p.x + away * 2 < d.arena.minX - 2 || p.x + away * 2 > d.arena.maxX ? -away : away;
        if (s.script.x !== away || threat.cfg.attack.shape === 'lunge') jump = 12;
      } else if (!e) s.script.x = p.x < (d.arena.minX + d.arena.maxX) / 2 - 1 ? 1 : 0;
      else {
        const dx = e.x - p.x;
        const near = Math.abs(dx) < weaponFor('aaron').basic.range * 0.85;
        if (!near || Math.sign(dx) !== s.player.facing) s.script.x = Math.sign(dx);
        if (e.hover > 1.2 && Math.abs(dx) < 1.6 && s.player.move.grounded) jump = 24;
        if (near && !e.shielded && (e.hover < 1.2 || p.y - d.arena.groundY > 1.7)) attack = true;
      }
      if (jump > 0) s.script.down.add('jump'); else s.script.down.delete('jump');
      s.step();
    }
    return -1;
  };
  return { s, cm, log, fight, def };
}
