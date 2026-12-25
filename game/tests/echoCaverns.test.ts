import { describe, expect, it } from 'vitest';
import { Guardian, type GuardianEvent } from '../src/bosses/Guardian';
import { ECHO_GUARDIAN, WARD_PATIENCE } from '../src/bosses/GuardianConfig';
import { CombatManager, type CombatEvent } from '../src/combat/CombatManager';
import { TEMPORAL_FIELD } from '../src/config/abilities';
import { FIXED_DT } from '../src/config/physics';
import type { CharacterId } from '../src/config/characters';
import { encountersForLevel, RUBY_FIRST_LEVEL } from '../src/levels/data/encounters';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { ROADS } from '../src/levels/data/roads';
import { ANSWERING_DARK } from '../src/levels/data/answeringDark';
import { MEMORY_WELL } from '../src/levels/data/memoryWell';
import type { LevelDef } from '../src/levels/LevelData';
import type { MechEvent } from '../src/levels/Mechanisms';
import { defaultSave, sanitizeSave } from '../src/save/SaveData';
import { Sim } from './helpers/sim';

/**
 * Chapter 5 (Levels 12–13): a headless playthrough of every mandatory obstacle with real
 * physics — Aaron alone, plus the companion's alternative (spec §8 rule 8) — then the Echo
 * Guardian: its rules one by one, and fought to the end by a simple bot.
 */
const STAND = 0.82;
const LEVELS = [ANSWERING_DARK, MEMORY_WELL];

async function sim(def: LevelDef, solved: string[] = []): Promise<Sim> {
  const s = await Sim.create(def);
  s.level.mech.restore({ used: [], solved });
  s.level.mech.platforms.reset();
  s.level.mech.takePending();
  s.echo.unlocked = true;
  return s;
}
function place(s: Sim, x: number, y = 0): void {
  s.player.teleport(x, y + STAND);
  s.step(30);
}
const types = (ev: MechEvent[]) => ev.map((e) => e.type);
function shift(s: Sim): void {
  for (let i = 0; i < 200; i++) {
    if (s.shift().ok) return;
    s.step();
  }
  throw new Error('Time Shift never became possible');
}
/** Echo Sight on, also when it is still resting from the last time. */
function look(s: Sim): void {
  for (let i = 0; i < 1200; i++) {
    if (s.echo.active) { s.step(15); return; }
    s.echo.toggle();
    s.step();
  }
  throw new Error('Echo Sight never became ready');
}
const open = (s: Sim, id: string) => s.level.mech.isDoorOpen(id);
const up = (s: Sim, y: number, at: number) => s.jumpRun(1, () => s.player.move.grounded && s.pos.y > y, at);

describe('Chapter 5 level data', () => {
  it('each level holds one shard, relic, log and hidden place, and two memories', () => {
    for (const def of LEVELS) {
      const n = (k: string) => def.collectibles!.filter((c) => c.kind === k).length;
      expect([n('shard'), n('relic'), n('log'), n('memory')]).toEqual([1, 1, 1, 2]);
      expect(def.triggers.filter((t) => t.kind === 'secret')).toHaveLength(1);
    }
  });
  it('hints are short, and name no keys on a touch screen', () => {
    for (const def of LEVELS) for (const t of def.triggers) {
      if (!t.text) continue;
      expect(t.text.length, t.id).toBeLessThanOrEqual(110);
      expect(t.touchText ?? t.text, t.id).not.toMatch(/\([A-Z]\)/);
    }
  });
  it('Rubies begin in Level 12: three there, two in Level 13, one in each after', () => {
    const per = CAMPAIGN_LEVELS.map((d) => (d.collectibles ?? []).filter((c) => c.kind === 'ruby').length);
    expect(per.slice(0, RUBY_FIRST_LEVEL - 1).every((n) => n === 0)).toBe(true);
    expect(per.slice(RUBY_FIRST_LEVEL - 1)).toEqual([3, 2, 1, 1, 1, 1, 1]);
  });
  it('the first Ruby lies on the road at walking height: it cannot be missed', () => {
    const first = ANSWERING_DARK.collectibles!.find((c) => c.id === 'ruby-first')!;
    expect(first.echoOnly).toBeFalsy();
    expect(first.presence).toBeUndefined();
    expect(first.y).toBeLessThan(1.4);
  });
  it('the wallet is saved, and rubbish in a save never becomes Rubies', () => {
    expect(defaultSave()).toMatchObject({ rubies: 0, recruited: [] });
    expect(sanitizeSave({ version: 2, rubies: 4.7, recruited: ['lyra', 'lyra', 3] })).toMatchObject({ rubies: 4, recruited: ['lyra'] });
    expect(sanitizeSave({ version: 2, rubies: -3 }).rubies).toBe(0);
    expect(sanitizeSave({ version: 2, rubies: 'many' }).rubies).toBe(0);
  });
});

describe('Level 12 · The Answering Dark', () => {
  const L = ANSWERING_DARK;

  it('the cave answers backwards: the shown order fails, the reverse opens the gate', async () => {
    const shown = L.echoes!.find((e) => e.kind === 'ghost')!.route!.flatMap((r) => (r.touch ? [r.touch] : []));
    expect(L.puzzles![0].order).toEqual([...shown].reverse());
    const s = await sim(L);
    const touch = (ids: string[]) => {
      for (const id of ids) { place(s, L.interactables!.find((i) => i.id === id)!.x); s.interact(); }
    };
    touch(shown);
    expect(open(s, 'answer-gate')).toBe(false);
    s.step(120);
    touch([...shown].reverse());
    expect(open(s, 'answer-gate')).toBe(true);
    expect(s.run(1, (p) => p.x > 21, 3)).toBe(true);
  });

  it('Aaron crosses on a memory of each age, shifting on the islet', async () => {
    const s = await sim(L);
    place(s, 23.2);
    look(s);
    for (const x of [26.3, 29.3, 32.4]) expect(s.jumpRun(1, () => s.player.move.grounded && s.pos.x > x - 1.4, x)).toBe(true);
    s.settle();
    expect(s.pos.y).toBeGreaterThan(0.5);
    shift(s);
    look(s);
    expect(s.run(1, (p) => p.x > 42, 4, true)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });
  it('the wrong age does not carry', async () => {
    const s = await sim(L);
    place(s, 23.2);
    shift(s);
    look(s);
    s.run(1, (p) => p.y < -1, 3, true);
    expect(s.pos.y).toBeLessThan(-1);
  });
  it('Aerin grows a root bridge on both sides', async () => {
    const s = await sim(L);
    s.player.setCharacter('aerin');
    place(s, 21.6);
    expect(types(s.interact())).toContain('grown');
    s.step(5);
    expect(s.run(1, (p) => p.x > 42, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('the false wall is a wall until Echo Sight looks at it, and never closes on anyone', async () => {
    const s = await sim(L);
    place(s, 53);
    s.run(1, () => false, 1.5);
    expect(s.pos.x).toBeLessThan(55.3);
    look(s);
    s.goTo(56, false, 2, 1);
    expect(Math.abs(s.pos.x - 56)).toBeLessThan(0.7);
    for (let i = 0; i < 1200 && s.echo.active; i++) s.step();
    s.step(30);
    expect(Math.abs(s.pos.x - 56)).toBeLessThan(1.1); // still standing inside it, not thrown out
    expect(s.run(1, (p) => p.x > 58, 3)).toBe(true);
  });

  it('the Listening Room and the red shelf are reached over Echo Sight steps', async () => {
    for (const [from, steps, ledge] of [[58.4, [60, 62.5], 66], [68.4, [70, 72.5], 75.6]] as const) {
      const s = await sim(L);
      place(s, from);
      look(s);
      expect(up(s, 1.8, steps[0])).toBe(true);
      expect(up(s, 3.1, steps[1])).toBe(true);
      expect(up(s, 4.4, ledge)).toBe(true);
    }
  });
  it('the Ruby on the shelf is behind another false wall', async () => {
    const s = await sim(L);
    place(s, 75.4, 3.9);
    s.run(1, () => false, 1);
    expect(s.pos.x).toBeLessThan(76.7);
    look(s);
    expect(s.run(1, (p) => p.x > 78.2, 2)).toBe(true);
  });
  it('Aaron crosses the road', async () => {
    const s = await sim(L);
    place(s, ROADS.l12.at - 0.5);
    expect(s.travelRoad(ROADS.l12)).toBe('crossed');
  });
});

describe('Level 13 · The Memory Well', () => {
  const L = MEMORY_WELL;
  const stone = (id: string) => L.interactables!.find((i) => i.id === id)!.x;

  it('the two-tongued gate: backwards, the Moon in the Past and the Sun in the Present', async () => {
    const shown = L.echoes!.find((e) => e.kind === 'ghost')!.route!.flatMap((r) => (r.touch ? [r.touch] : []));
    expect(L.puzzles![0].order).toEqual([...shown].reverse());
    const s = await sim(L);
    place(s, stone('tongue-moon'));
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    s.interact();
    s.goTo(stone('tongue-sun'));
    expect(types(s.interact())).toEqual(['dormant']);
    shift(s);
    s.interact();
    s.goTo(stone('tongue-star'));
    expect(types(s.interact())).toContain('doorOpened');
    expect(s.run(1, (p) => p.x > 20.5, 4)).toBe(true);
  });

  it('Aaron rides the slab and steps on what is remembered', async () => {
    const s = await sim(L);
    place(s, 22);
    const slab = () => s.level.mech.platforms.moverPosition('well-slab')!;
    for (let i = 0; i < 900 && !(slab().x < 25); i++) s.step();
    s.run(1, (p) => p.x > 24.6, 1);
    for (let i = 0; i < 900 && slab().x < 29.3; i++) s.step();
    look(s);
    expect(s.run(1, (p) => p.x > 39, 4, true)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });
  it('Aerin\'s roots carry her over', async () => {
    const s = await sim(L);
    s.player.setCharacter('aerin');
    place(s, 20.4);
    expect(types(s.interact())).toContain('grown');
    s.step(5);
    expect(s.run(1, (p) => p.x > 39, 4)).toBe(true);
    expect(s.pos.y).toBeGreaterThan(0.5);
  });

  it('light: up the steps, the high prism down, the low prism to the door', async () => {
    const s = await sim(L);
    place(s, 43.4);
    look(s);
    expect(up(s, 1.8, 45)).toBe(true);
    expect(up(s, 3.1, 47.5)).toBe(true);
    expect(up(s, 4.4, 50.6)).toBe(true);
    s.goTo(51.6, false, 2);
    expect(types(s.interact())).toContain('turned');
    expect(open(s, 'well-door')).toBe(false);
    s.run(1, (p) => p.y < 1, 3);
    s.goTo(53.4);
    s.interact();
    expect(open(s, 'well-door')).toBe(true);
    expect(s.run(1, (p) => p.x > 63, 4)).toBe(true);
  });
  it('the last false wall', async () => {
    const s = await sim(L);
    place(s, 63);
    s.run(1, () => false, 1.5);
    expect(s.pos.x).toBeLessThan(65.3);
    look(s);
    expect(s.run(1, (p) => p.x > 68, 3)).toBe(true);
  });
  it('the Well Keeper\'s Shelf, and the Ruby behind its false wall', async () => {
    const s = await sim(L);
    place(s, 69);
    look(s);
    expect(up(s, 1.8, 70.6)).toBe(true);
    expect(up(s, 3.1, 73.1)).toBe(true);
    expect(up(s, 4.4, 76)).toBe(true);
    expect(s.run(1, (p) => p.x > 79.6, 3)).toBe(true);
  });
  it('Aaron crosses the road to the well', async () => {
    const s = await sim(L);
    place(s, ROADS.l13.at - 0.5);
    expect(s.travelRoad(ROADS.l13)).toBe('crossed');
  });
});

// ------------------------------------------------------------------ the Echo Guardian
const DT = 1 / 60;
const mid = (ECHO_GUARDIAN.arena.minX + ECHO_GUARDIAN.arena.maxX) / 2;
const at = (x: number, era: 'present' | 'past' = 'present') => ({ player: { x, y: STAND, alive: true, era }, timeScale: 1, inField: false });
function until(g: Guardian, ok: () => boolean, x: () => number = () => mid, log: GuardianEvent[] = []): GuardianEvent[] {
  for (let i = 0; i < 60 / DT && !ok(); i++) log.push(...g.update(DT, at(x())));
  expect(ok()).toBe(true);
  return log;
}
function awake(phase = 0): Guardian {
  const g = new Guardian(ECHO_GUARDIAN);
  until(g, () => g.state === 'approach', () => ECHO_GUARDIAN.trigger.x);
  while (g.phaseIndex < phase) {
    const p = g.phaseIndex;
    while (g.state !== 'shift') {
      until(g, () => g.state === 'open');
      const era = g.wardEra === 'present' ? 'past' : 'present';
      while (g.state === 'open') g.hit(1, era, false);
    }
    until(g, () => g.phaseIndex > p && g.state === 'approach');
  }
  return g;
}

describe('The Echo Guardian', () => {
  it('remembers where its fists fell, and strikes there again', () => {
    const g = awake();
    until(g, () => g.attack === 'slam' && g.state === 'open');
    const fell = [...g.marks];
    expect(fell).toHaveLength(1);
    until(g, () => g.attack === 'recall' && g.state === 'strike');
    expect(g.marks).toEqual(fell);
    const body = (x: number) => ({ x0: x - 0.3, x1: x + 0.3, y0: 0, y1: 1.7 });
    expect(g.strikeAt(body(fell[0] + 2.2), 'present')).toBeNull();
    expect(g.strikeAt(body(fell[0]), 'present')).toMatchObject({ damage: 1, fromX: fell[0] });
    expect(g.strikeAt(body(fell[0]), 'present')).toBeNull(); // once
  });
  it('never remembers more than three, and forgets between phases', () => {
    const g = awake();
    for (let i = 0; i < 40 / DT; i++) { g.update(DT, at(mid + 6 * Math.sin(i / 300))); expect(g.marks.length).toBeLessThanOrEqual(3); }
    expect(awake(1).marks).toEqual([]);
  });
  it('False Echoes: three figures, one real; a swing at a false one unmakes it and is no harm to the real one', () => {
    const g = awake(1);
    expect(g.decoys).toHaveLength(2);
    expect([...g.decoys, g.x].sort((a, b) => a - b)).toEqual([...ECHO_GUARDIAN.echoSpots!]);
    until(g, () => g.state === 'open');
    const x = g.decoys[0];
    const hp = g.hp;
    expect(g.strikeBox({ x0: x - 0.2, x1: x + 0.2, y0: 0, y1: 1 }, 1, 'present', false)).toEqual([{ type: 'falseEcho', x, y: 1.4 }]);
    expect(g.hp).toBe(hp);
    expect(g.decoys).toHaveLength(1);
    expect(g.strikeBox({ x0: g.x - 0.2, x1: g.x + 0.2, y0: 0, y1: 1 }, 1, 'present', false).length).toBeGreaterThan(0);
    expect(g.hp).toBe(hp - 1);
  });
  it('closes after two strikes, so every phase shows all of its attacks', () => {
    for (const p of ECHO_GUARDIAN.phases) expect(Math.ceil(p.health / p.flinch!), p.name).toBeGreaterThanOrEqual(p.attacks.length);
    const g = awake();
    until(g, () => g.state === 'open');
    g.hit(1, 'present', false);
    expect(g.state).toBe('open');
    g.hit(1, 'present', false);
    expect(g.state).toBe('approach');
  });
  it('the real one changes places after every attack', () => {
    const g = awake(1);
    for (let i = 0; i < 4; i++) {
      const was = g.x;
      until(g, () => g.state === 'open');
      expect(g.x).toBe(was); // it does not walk
      g.hit(1, 'present', false);
      if (g.phaseIndex !== 1 || g.state !== 'open') break;
      until(g, () => g.state === 'approach');
      expect(g.x).not.toBe(was);
    }
  });
  it('for someone without Echo Sight the false ones give up by themselves', () => {
    const g = awake(1);
    const log = until(g, () => g.decoys.length === 0 && g.state === 'approach');
    expect(log.filter((e) => e.type === 'echoesFade')).toHaveLength(1);
    expect(log.filter((e) => e.type === 'guardianOpens').length).toBeGreaterThanOrEqual(WARD_PATIENCE);
  });
  it('stays in its hall and always opens again, in every phase', () => {
    for (const phase of [0, 1, 2, 3]) {
      const g = awake(phase);
      let opens = 0;
      for (let i = 0; i < 90 / DT; i++) {
        for (const e of g.update(DT, at(mid + 8 * Math.sin(i / 200)))) if (e.type === 'guardianOpens') opens++;
        expect(g.x).toBeGreaterThanOrEqual(ECHO_GUARDIAN.arena.minX);
        expect(g.x).toBeLessThanOrEqual(ECHO_GUARDIAN.arena.maxX);
      }
      expect(opens, `phase ${phase}`).toBeGreaterThan(10);
    }
  });
});

/** The real level, physics and combat manager, played by a simple but honest bot. */
describe('Level 13 played to the Time Spear', () => {
  async function play(character: CharacterId, sees: boolean) {
    const s = await Sim.create(MEMORY_WELL);
    s.level.mech.restore(null);
    s.player.setCharacter(character);
    const cm = new CombatManager(MEMORY_WELL, encountersForLevel(MEMORY_WELL.id), new Set(), ECHO_GUARDIAN);
    cm.startLevel(encountersForLevel(MEMORY_WELL.id).map((e) => e.id));
    const g = cm.guardian!;
    const log: CombatEvent[] = [];
    const { minX, maxX } = ECHO_GUARDIAN.arena;
    s.player.teleport(minX - 2, STAND);
    s.step(20);
    let jump = 0, falls = 0, seconds = 0;
    for (; seconds < 400 && g.spear !== 'free'; seconds += FIXED_DT) {
      const p = s.pos;
      // without Echo Sight: go for whichever figure is nearest
      const target = sees ? g.x : [g.x, ...g.decoys].reduce((a, b) => (Math.abs(b - p.x) < Math.abs(a - p.x) ? b : a));
      const dx = target - p.x;
      const toward = Math.sign(dx) || 1;
      let x = 0, attackPressed = false;
      const wave = g.waves.some((w) => w.era === s.time.era && Math.sign(p.x - w.x) === w.dir && Math.abs(p.x - w.x) < 1.8);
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
      if (wave && s.player.move.grounded) jump = 20;
      s.script.x = x;
      if (jump-- > 0) s.script.down.add('jump'); else s.script.down.delete('jump');
      s.step();
      const q = s.pos;
      const ev = cm.update(FIXED_DT, {
        attackPressed,
        player: { x: q.x, y: q.y, facing: s.player.facing, character, era: s.time.era },
        field: s.field.active ? { active: true, x: q.x, y: q.y, radius: TEMPORAL_FIELD.radius } : null,
      } as Parameters<CombatManager['update']>[1]);
      log.push(...ev);
      if (ev.some((e) => e.type === 'playerDown')) {
        falls++;
        cm.respawn();
        s.player.teleport(minX - 2, STAND);
      }
    }
    s.script.down.delete('jump');
    s.goTo(ECHO_GUARDIAN.spear.x);
    return { falls, seconds, claimed: g.claim(s.pos.x, s.pos.y), count: (t: string) => log.filter((e) => e.type === t).length };
  }
  it('Aaron with Echo Sight wins and takes the spear', async () => {
    const r = await play('aaron', true);
    expect(r.falls).toBeLessThanOrEqual(3);
    expect(r.count('guardianRecall')).toBeGreaterThan(0);
    expect(r.count('falseEcho')).toBe(0);
    expect(r.claimed).toBe(true);
    expect(r.seconds).toBeLessThan(240);
  }, 60000);
  it('Kael, who has no Echo Sight, still gets through', async () => {
    const r = await play('kael', false);
    expect(r.count('falseEcho')).toBeGreaterThan(0);
    expect(r.claimed).toBe(true);
    expect(r.seconds).toBeLessThan(300);
  }, 60000);
});
