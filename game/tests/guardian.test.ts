import { levelById } from './helpers/play';
import { describe, expect, it } from 'vitest';
import { Guardian, validateGuardian, type GuardianEvent } from '../src/bosses/Guardian';
import { GUARDIANS, MERCY_AFTER, STILLWATER_GUARDIAN as DEF, WARD_PATIENCE, guardianForLevel } from '../src/bosses/GuardianConfig';
import { BOSSES } from '../src/combat/BossManager';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { playerBox } from '../src/combat/DamageSystem';
import { TEMPORAL_FIELD } from '../src/config/abilities';
import { FIXED_DT } from '../src/config/physics';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { encountersForLevel } from '../src/levels/data/encounters';
import { STILLWATER_VAULT as L } from '../src/levels/data/stillwaterVault';
import type { Era } from '../src/time/TimeState';
import { ROADS } from '../src/levels/data/roads';
import { roadLength } from '../src/levels/road';
import { Sim } from './helpers/sim';

/** The guardian stands at the end of the level's road. */
const FAR = roadLength(ROADS.l6);

/** Enemy Milestone 3: the Time Spear and its guardian at the end of Level 6. */
const DT = 1 / 60;
const at = (x: number, o: { y?: number; era?: Era; inField?: boolean; scale?: number; alive?: boolean } = {}) => ({
  player: { x, y: o.y ?? 0.82, alive: o.alive ?? true, era: o.era ?? ('present' as Era) }, timeScale: o.scale ?? 1, inField: o.inField ?? false,
});
function until(g: Guardian, ok: () => boolean, c = at(FAR + 93), max = 30): GuardianEvent[] {
  const ev: GuardianEvent[] = [];
  for (let i = 0; i < max / DT && !ok(); i++) ev.push(...g.update(DT, c));
  expect(ok(), `timed out in state ${g.state}`).toBe(true);
  return ev;
}
const opened = (g: Guardian, c = at(FAR + 93)) => until(g, () => g.state === 'open', c);
/** Bring a fresh guardian to the start of phase `i`. */
function toPhase(i: number): Guardian {
  const g = new Guardian(DEF);
  until(g, () => g.state === 'approach');
  while (g.phaseIndex < i) {
    opened(g);
    const other: Era = g.wardEra === 'present' ? 'past' : 'present';
    const p = g.phaseIndex;
    while (g.state === 'open') g.hit(1, other, false);
    until(g, () => g.phaseIndex > p && g.state === 'approach');
  }
  return g;
}

describe('Guardian data', () => {
  it('every guardian fits its level', () => {
    for (const d of GUARDIANS) expect(validateGuardian(d, levelById(d.levelId))).toEqual([]);
    expect(guardianForLevel(L.id)).toBe(DEF);
  });
  it('Level 6 has a nameless one, Level 11 the Warden, Level 13 an echo of the Echo Guardian, Level 19 the real one', () => {
    expect(CAMPAIGN_LEVELS.filter((l) => guardianForLevel(l.id)).map((l) => l.stage)).toEqual([6, 11, 13, 19]);
    expect(BOSSES.filter((b) => b.implemented).map((b) => b.name)).toEqual(['ch4-wardens-works', 'ch5-guardian-of-the-caverns'].map((id) => guardianForLevel(id)!.name));
    expect(BOSSES.map((b) => b.name)).not.toContain(DEF.name);
  });
  it('each phase teaches its idea for keyboard and touch', () => {
    for (const p of DEF.phases) {
      expect(p.hint.keyboard.length).toBeGreaterThan(30);
      expect(p.hint.touch).not.toMatch(/\([A-Z]\)/); // no key names on a touch screen
    }
  });
});

describe('The encounter sequence', () => {
  it('spear found → guardian wakes → fights → falls → spear free → claimed once', () => {
    const g = new Guardian(DEF);
    expect(until(g, () => g.state === 'approach').map((e) => e.type)).toEqual(['spearFound', 'guardianWakes', 'guardianPhase']);
    expect(g.claim(FAR + 95, 1)).toBe(false); // sealed while it stands
    const g3 = toPhase(2);
    opened(g3);
    let ev: GuardianEvent[] = [];
    while (g3.state === 'open') ev = g3.hit(1, 'present', false);
    expect(ev.map((e) => e.type)).toContain('guardianFalls');
    expect(g3.claim(FAR + 95, 1)).toBe(false);
    expect(until(g3, () => g3.spear === 'free').map((e) => e.type)).toContain('spearFree');
    expect(g3.claim(FAR + 80, 1)).toBe(false); // out of reach
    expect(g3.claim(FAR + 95, 1)).toBe(true);
    expect(g3.claim(FAR + 95, 1)).toBe(false);
  });
  it('sleeps until the player comes close, and does no harm while it wakes', () => {
    const g = new Guardian(DEF);
    for (let i = 0; i < 300; i++) g.update(DT, at(FAR + 88));
    expect(g.state).toBe('asleep');
    for (let i = 0; i < 3 / DT && g.state !== 'approach'; i++) {
      g.update(DT, at(FAR + 97));
      expect(g.strikeAt(playerBox(FAR + 97, 0.82), 'present')).toBeNull();
    }
  });
});

describe('Phase 1 · read the slam', () => {
  it('its closed core turns strikes aside; an open one takes them', () => {
    const g = toPhase(0);
    expect(g.hit(1, 'present', false)[0]).toMatchObject({ type: 'guardianBlocked', reason: 'closed' });
    expect(g.hp).toBe(3);
    opened(g);
    expect(g.hit(1, 'present', false)[0].type).toBe('guardianHit');
    expect(g.hp).toBe(2);
  });
  it('winds up long enough to walk out of reach, hits both sides, and lands once', () => {
    expect(DEF.phases.every((p) => p.telegraph * 6.2 > DEF.slam.reach + 0.5)).toBe(true);
    const g = toPhase(0);
    until(g, () => g.state === 'strike');
    expect(g.strikeAt(playerBox(g.x + DEF.slam.reach + 0.5, 0.82), 'present')).toBeNull();
    expect(g.strikeAt(playerBox(g.x + 1.5, 2.4), 'present')).toBeNull(); // leapt
    expect(g.strikeAt(playerBox(g.x + 1.5, 0.82), 'present')).not.toBeNull();
    expect(g.strikeAt(playerBox(g.x - 1.5, 0.82), 'present')).toBeNull();
  });
});

describe('Phase 2 · the ward', () => {
  it('stands in the player\'s age; the other age strikes through, and then it follows', () => {
    const g = toPhase(1);
    expect(g.wardEra).toBe('present');
    opened(g);
    expect(g.hit(1, 'present', false)[0]).toMatchObject({ type: 'guardianBlocked', reason: 'ward' });
    expect(g.hit(1, 'past', false)[0].type).toBe('guardianHit');
    until(g, () => g.state === 'approach');
    expect(g.wardEra).toBe('past');
  });
  it('Kael\'s field thins it', () => {
    const g = toPhase(1);
    opened(g);
    expect(g.hit(1, 'present', true)[0].type).toBe('guardianHit');
  });
  it('no one can be stuck behind it: it cracks after a few attacks', () => {
    const g = toPhase(1);
    const seen: string[] = [];
    for (let i = 0; i < WARD_PATIENCE; i++) {
      opened(g);
      seen.push(...until(g, () => g.state === 'approach').map((e) => e.type));
    }
    expect(seen).toContain('wardCracks');
    opened(g);
    expect(g.hit(1, 'present', false)[0].type).toBe('guardianHit');
  });
  it('a wave runs along the ground: leap it, or be in the other age', () => {
    const g = toPhase(1);
    until(g, () => g.waves.length > 0, at(FAR + 90));
    const w = g.waves[0];
    expect(w.dir).toBe(-1);
    expect(g.strikeAt(playerBox(w.x, 0.82), 'past')).toBeNull();
    expect(g.strikeAt(playerBox(w.x, 0.82 + 1), 'present')).toBeNull();
    expect(g.strikeAt(playerBox(w.x, 0.82), 'present')).not.toBeNull();
    expect(g.strikeAt(playerBox(w.x, 0.82), 'present')).toBeNull(); // once per wave
  });
});

describe('Phase 3 and safety', () => {
  it('its first slam sends waves both ways', () => {
    const g = toPhase(2);
    until(g, () => g.state === 'strike');
    expect(g.waves.map((w) => w.dir).sort()).toEqual([-1, 1]);
  });
  it('never leaves its arena and always opens again, wherever the player runs', () => {
    const g = toPhase(2);
    let opens = 0;
    for (let i = 0; i < 90 / DT; i++) {
      const x = FAR + 92 + 11 * Math.sin(i / 200);
      for (const e of g.update(DT, at(x))) if (e.type === 'guardianOpens') opens++;
      expect(g.x).toBeGreaterThanOrEqual(DEF.arena.minX);
      expect(g.x).toBeLessThanOrEqual(DEF.arena.maxX);
    }
    expect(opens).toBeGreaterThan(10);
  });
  it('goes back to sleep when left, and starts over whole', () => {
    const g = toPhase(1);
    expect(g.update(DT, at(FAR + 75)).map((e) => e.type)).toEqual(['guardianSleeps']);
    expect([g.state, g.phaseIndex, g.hp, g.spear]).toEqual(['asleep', 0, 3, 'sealed']);
  });
  it('grows gentler after repeated falls', () => {
    const g = new Guardian(DEF);
    for (let i = 0; i < MERCY_AFTER; i++) { until(g, () => g.state === 'approach'); g.respawn(); }
    expect(g.merciful).toBe(true);
    expect(g.hp).toBe(2);
  });
  it('stays fallen when the player is pulled back after winning', () => {
    const g = new Guardian(DEF);
    g.reset(true);
    g.respawn();
    expect([g.state, g.spear]).toEqual(['fallen', 'free']);
  });
});

/** The real level, physics and combat manager, played by a simple but honest bot. */
describe('Level 6 played to the Time Spear', () => {
  type Style = 'shift' | 'field' | 'wait';
  async function play(character: 'aaron' | 'aerin' | 'kael', style: Style) {
    const s = await Sim.create(L);
    s.level.mech.restore(null);
    s.player.setCharacter(character);
    const cm = new CombatManager(L, encountersForLevel(L.id), new Set(), DEF);
    cm.startLevel();
    const g = cm.guardian!;
    const log: CombatEvent[] = [];
    s.player.teleport(FAR + 82, 0.82);
    s.step(20);
    let jump = 0;
    for (let i = 0; i < 240 / FIXED_DT && g.spear !== 'free'; i++) {
      const p = s.pos;
      const dx = g.x - p.x;
      const toward = Math.sign(dx) || 1;
      let x = 0;
      let attack = false;
      const wave = g.waves.some((w) => w.era === s.time.era && Math.sign(p.x - w.x) === w.dir && Math.abs(p.x - w.x) < 1.7);
      if (g.state === 'asleep') x = 1;
      else if (g.state === 'windup' && g.attack !== 'wave' && Math.abs(dx) < 3.2) x = p.x < DEF.arena.minX + 1 ? 1 : p.x > FAR + 98.5 ? -1 : -toward;
      else if (g.state === 'open' && !wave) {
        const warded = g.warded(s.time.era, false);
        if (warded && style === 'shift') s.shift();
        if (warded && style === 'field' && !s.field.active) s.field.toggle();
        if (Math.abs(dx) > 1.2) x = toward;
        else if (s.player.facing !== toward) x = toward * 0.3;
        else attack = !g.warded(s.time.era, s.field.active);
      }
      if (wave && s.player.move.grounded) jump = 20;
      s.script.x = x;
      if (jump-- > 0) s.script.down.add('jump'); else s.script.down.delete('jump');
      s.step();
      const q = s.pos;
      const ev = cm.update(FIXED_DT, {
        attackPressed: attack,
        player: { x: q.x, y: q.y, facing: s.player.facing, character, era: s.time.era },
        field: s.field.active ? { active: true, x: q.x, y: q.y, radius: TEMPORAL_FIELD.radius } : null,
      });
      log.push(...ev);
      if (ev.some((e) => e.type === 'playerDown')) break;
    }
    // walk to the spear and take it
    s.script.down.delete('jump');
    s.goTo(DEF.spear.x);
    return { g, log, claimed: g.claim(s.pos.x, s.pos.y), types: log.map((e) => e.type), hp: cm.vitality.hp };
  }

  it.each([['aaron', 'shift'], ['kael', 'field'], ['aaron', 'wait'], ['aerin', 'wait']] as const)('%s wins (%s) and takes the spear', async (who, style) => {
    const r = await play(who, style);
    expect(r.types).toContain('guardianFalls');
    expect(r.types).not.toContain('playerDown');
    expect(r.log.filter((e) => e.type === 'guardianPhase')).toHaveLength(3);
    expect(r.claimed).toBe(true);
  }, 30000);

  it('the vault\'s small enemies withdraw when the guardian wakes', () => {
    const cm = new CombatManager(L, encountersForLevel(L.id), new Set(), DEF);
    cm.startLevel();
    const step = (x: number, n: number) => {
      const out: CombatEvent[] = [];
      for (let i = 0; i < n; i++) out.push(...cm.update(DT, { attackPressed: false, player: { x, y: 0.82, facing: 1, character: 'aaron', era: 'present' }, field: null }));
      return out;
    };
    step(81, 200);
    expect(cm.enemies.active.length).toBeGreaterThan(0);
    expect(step(FAR + 91.5, 2).map((e) => e.type)).toEqual(expect.arrayContaining(['spearFound', 'despawned']));
    expect(cm.enemies.active).toHaveLength(0);
    step(FAR + 91.5, 300);
    expect(cm.enemies.active).toHaveLength(0);
  });

  it('no optional fight interrupts taking the spear once the guardian has fallen', () => {
    const cm = new CombatManager(L, encountersForLevel(L.id), new Set(), DEF);
    cm.startLevel([], true);
    const out: CombatEvent[] = [];
    for (let i = 0; i < 300; i++) out.push(...cm.update(DT, { attackPressed: false, player: { x: 81, y: 0.82, facing: 1, character: 'aaron', era: 'present' }, field: null }));
    expect(out).toEqual([]);
    expect(cm.enemies.active).toHaveLength(0);
  });

  it('a run saved after the win resumes with the spear free; a new run wakes the guardian', () => {
    const cm = new CombatManager(L, encountersForLevel(L.id), new Set(), DEF);
    cm.startLevel([], true);
    expect(cm.guardian!.spear).toBe('free');
    cm.startLevel();
    expect(cm.guardian!.spear).toBe('sealed');
  });
});
