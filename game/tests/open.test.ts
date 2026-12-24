import { describe, expect, it } from 'vitest';
import { aimFold, makeFold, FOLD_TIME } from '../src/open/fold';
import { makeFoe, wayTo } from '../src/open/foes';
import { ANCHORS, ARENA, FINDS, GARDEN, GATE, GOALS, ISLES, SKY_LIGHTS, SOLIDS, UNDER_GOAL, groundAt, steepness, terrain, type V3 } from '../src/open/land';
import { NO_INPUT, OpenSim, OPEN_WEAPONS, type OpenEvent, type OpenInput } from '../src/open/OpenSim';
import { OPEN_SLOT, OpenStore, PLACES, newOpenSave, sanitizeOpen } from '../src/open/save';

const DT = 1 / 60;
const unit = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
/** Press and hold for a while; one-press buttons only count on the first step. */
function run(sim: OpenSim, sec: number, inp: Partial<OpenInput> | ((t: number) => Partial<OpenInput>) = {}, until?: () => boolean): OpenEvent[] {
  const ev: OpenEvent[] = [];
  for (let i = 0; i < Math.round(sec / DT); i++) {
    const p = typeof inp === 'function' ? inp(i * DT) : i === 0 ? inp : { ...inp, jump: false, dash: false, fold: false, timeShift: false, sight: false, use: false, lock: false };
    ev.push(...sim.step(DT, { ...NO_INPUT, ...p }));
    if (until?.()) break;
  }
  return ev;
}
const has = (ev: OpenEvent[], type: OpenEvent['type']) => ev.some((e) => e.type === type);
const eyeOf = (sim: OpenSim): V3 => ({ x: sim.pos.x, y: sim.pos.y + 2.6, z: sim.pos.z });
const lookAt = (sim: OpenSim, x: number, y: number, z: number) => { const e = eyeOf(sim); return { eye: e, look: unit(x - e.x, y - e.y, z - e.z) }; };
/** Walk towards a point as a player would, with the camera behind. */
const go = (sim: OpenSim, x: number, z: number, sec = 20, extra: Partial<OpenInput> = {}) => run(sim, sec, () => {
  const w = wayTo(sim.fold, sim.pos, { x, y: sim.pos.y, z }, { x: 0, y: 0, z: 0 });
  return { y: 1, run: true, look: unit(w.x, 0, w.z), ...extra };
}, () => Math.hypot(sim.pos.x - x, sim.pos.z - z) < 1.2);
const foldTo = (sim: OpenSim, x: number, y: number, z: number) => { const ev = run(sim, 0.1, { ...lookAt(sim, x, y, z), fold: true }); ev.push(...run(sim, FOLD_TIME + 0.1)); return ev; };
const flyTo = (sim: OpenSim, x: number, y: number, z: number, sec = 30, near = 1.6) => run(sim, sec, () => {
  const dx = x - sim.pos.x, dy = y - sim.pos.y - 0.8, dz = z - sim.pos.z, flat = Math.hypot(dx, dz);
  return { y: flat > 0.6 ? 1 : 0, look: unit(dx, flat > 6 ? dy : 0, dz), jump: sim.mode === 'walk' && sim.grounded, jumpHeld: dy > 0.7, down: dy < -0.7 };
}, () => Math.hypot(x - sim.pos.x, y - sim.pos.y - 0.8, z - sim.pos.z) < near);

describe('open place: the land', () => {
  it('has ground under every waystone, goal, find and foe', () => {
    for (const p of PLACES) { const g = groundAt(p.world, p.x, p.z, p.y + 1); expect(g, p.id).toBeGreaterThan(-3); expect(Math.abs(g - p.y), p.id).toBeLessThan(2.1); }
    for (const g of GOALS) expect(Math.abs(groundAt('aetheria', g.x, g.z) - g.y), g.id).toBeLessThan(1);
    for (const f of FINDS) expect(f.y, f.id).toBeGreaterThan(-3);
  });
  it('the ravine is deep all around the isle, the garden is a cliff and the hills close the place', () => {
    for (let a = 0; a < 6.28; a += 0.2) {
      expect(terrain(-46 + Math.cos(a) * 21, -2 + Math.sin(a) * 21)).toBeLessThan(-14);
      expect(terrain(GARDEN.x + Math.cos(a) * 12.5, GARDEN.z + Math.sin(a) * 12.5)).toBeLessThan(6);
      expect(steepness(Math.cos(a) * 87, Math.sin(a) * 87)).toBeGreaterThan(1.15);
    }
    expect(terrain(GARDEN.x, GARDEN.z)).toBeCloseTo(GARDEN.top, 0);
  });
  it('no tree or rock stands on a path, a waystone or an anchor', () => {
    const busy = SOLIDS.filter((s) => s.look === 'trunk' || s.look === 'rock');
    expect(busy.length).toBeGreaterThan(80);
    for (const p of [...PLACES, ...ANCHORS]) for (const s of busy) if (p.world === 'aetheria' && p.y < 20) expect(Math.hypot(s.x - p.x, s.z - p.z), `${s.look} at ${p.x},${p.z}`).toBeGreaterThan(1.5);
  });
});

describe('open place: moving any way', () => {
  it('walks, runs and turns in every direction the stick points', () => {
    for (let k = 0; k < 8; k++) {
      const sim = new OpenSim(), a = (k * Math.PI) / 4, z0 = sim.pos.z, x0 = sim.pos.x;
      run(sim, 1, { x: Math.sin(a), y: Math.cos(a) });
      expect(sim.pos.x - x0).toBeCloseTo(Math.sin(a) * 3.9, 0);
      expect(z0 - sim.pos.z).toBeCloseTo(Math.cos(a) * 3.9, 0);
    }
    const walk = new OpenSim(), fast = new OpenSim();
    run(walk, 1, { y: 1 }); run(fast, 1, { y: 1, run: true });
    expect(44 - fast.pos.z).toBeGreaterThan((44 - walk.pos.z) * 1.6);
  });
  it('the stick follows the camera', () => {
    const sim = new OpenSim();
    run(sim, 1, { y: 1, look: unit(1, -0.3, 0) });
    expect(sim.pos.x).toBeGreaterThan(3);
    expect(Math.abs(sim.pos.z - 44)).toBeLessThan(0.4);
  });
  it('jumps, dashes on the ground and once in the air, and pays for dashes', () => {
    const sim = new OpenSim();
    let top = 0;
    const y0 = sim.pos.y;
    run(sim, 1.2, { jump: true, jumpHeld: true }, () => { top = Math.max(top, sim.pos.y - y0); return false; });
    expect(top).toBeGreaterThan(1.4);
    expect(sim.grounded).toBe(true);
    const e0 = sim.energy, z0 = sim.pos.z;
    expect(has(run(sim, 0.25, { dash: true }), 'dash')).toBe(true);
    expect(z0 - sim.pos.z).toBeGreaterThan(2.5);
    expect(sim.energy).toBeLessThan(e0);
    run(sim, 1);
    run(sim, 0.15, { jump: true, jumpHeld: true });
    expect(has(run(sim, 0.22, { dash: true }), 'dash')).toBe(true);
    expect(sim.grounded).toBe(false);
    expect(has(run(sim, 0.05, { dash: true }), 'dash')).toBe(false);
  });
  it('stops at pillars, trees and cliffs and cannot leave over the hills', () => {
    const p = SOLIDS.find((s) => s.look === 'trunk')!, sim = new OpenSim();
    sim.pos = { x: p.x + 4, y: groundAt('aetheria', p.x + 4, p.z), z: p.z };
    run(sim, 3, { y: 1, look: unit(-1, 0, 0) });
    expect(Math.hypot(sim.pos.x - p.x, sim.pos.z - p.z)).toBeGreaterThan(p.r + 0.3);
    const c = new OpenSim(); c.placeAt('cliff'); c.foes = [];
    run(c, 6, { y: 1, run: true, look: unit(1, 0, 0.05) });
    expect(c.pos.y).toBeLessThan(6);
    for (const [x, z] of [[1, 0.6], [-0.3, 1], [0.2, 1]]) {
      const h = new OpenSim(); h.foes = [];
      run(h, 25, { x: 0, y: 1, run: true, look: unit(x, 0, z) });
      expect(Math.hypot(h.pos.x, h.pos.z)).toBeLessThan(92);
    }
  });
  it('a fall into the ravine costs a little and brings you back to firm ground', () => {
    const sim = new OpenSim(); sim.placeAt('bridge');
    const ev = run(sim, 6, { y: 1, run: true, look: unit(-1, 0, 0) }, () => sim.falls > 0);
    expect(has(ev, 'respawn')).toBe(true);
    expect(sim.vitality.hp).toBe(180);
    expect(sim.pos.y).toBeGreaterThan(-1);
  });
});

describe('open place: folding the land', () => {
  it('the ravine cannot be crossed without folding, even with a jump and a dash', () => {
    for (let k = 0; k < 8; k++) {
      const sim = new OpenSim(); sim.placeAt('bridge');
      let jumped = -1;
      run(sim, 5, (t) => {
        const jump = jumped < 0 && sim.pos.x < -17.2 + k * 0.1 * -1; if (jump) jumped = t;
        return { y: 1, run: true, look: unit(-1, 0, 0), jump, jumpHeld: true, dash: jumped >= 0 && t > jumped + 0.3 + k * 0.05 };
      }, () => sim.falls > 0 || (sim.pos.x < -30 && sim.grounded));
      expect(sim.falls, `try ${k}`).toBe(1);
    }
  });
  it('joins the two halves of the bridge: walk over, and the light wakes', () => {
    const sim = new OpenSim(); sim.placeAt('bridge');
    go(sim, -16.6, -2);
    run(sim, 0.4);
    const ev = foldTo(sim, -32.2, 0.4, -2);
    expect(has(ev, 'fold')).toBe(true);
    expect(sim.fold!.closed).toBe(true);
    ev.length = 0;
    ev.push(...go(sim, -44, -2, 10));
    expect(has(ev, 'seam')).toBe(true);
    expect(sim.falls).toBe(0);
    expect(sim.pos.x).toBeLessThan(-42);
    run(sim, FOLD_TIME + 0.2);
    expect(sim.fold).toBeNull(); // the land lay down again behind him
    expect(has(run(sim, 0.1, { use: true }), 'goal')).toBe(true);
    expect(sim.save.goals).toEqual(['bridge']);
    // and back again the same way
    go(sim, -32.6, -2); run(sim, 0.4);
    foldTo(sim, -16.8, 0.4, -2);
    go(sim, -11, -2, 10);
    expect(sim.falls).toBe(0);
    expect(sim.pos.x).toBeGreaterThan(-13);
  });
  it('folds up a cliff: looking at the rock means the place on top', () => {
    const sim = new OpenSim(); sim.placeAt('cliff'); sim.foes = [];
    const o = lookAt(sim, GARDEN.x - 9, 6, 6), t = aimFold('aetheria', o.eye, o.look, sim.pos);
    expect(t).not.toBeNull();
    expect(t!.y).toBeGreaterThan(9);
    foldTo(sim, GARDEN.x - 9, 6, 6);
    expect(sim.fold).not.toBeNull();
    go(sim, 46.5, 6, 8);
    expect(sim.pos.y).toBeGreaterThan(10);
    expect(run(sim, 0.1, { use: true }).some((e) => e.type === 'deny')).toBe(true); // asleep in the present
    expect(has(run(sim, 0.1, { timeShift: true }), 'era')).toBe(true);
    expect(has(run(sim, 0.1, { use: true }), 'goal')).toBe(true);
  });
  it('any far ground can be folded, not only the marked places; near or empty places cannot', () => {
    const sim = new OpenSim(), o = lookAt(sim, 5, terrain(5, 20), 20);
    const t = aimFold('aetheria', o.eye, o.look, sim.pos)!;
    expect(Math.hypot(t.x - 5, t.z - 20)).toBeLessThan(2);
    expect(makeFold('aetheria', sim.pos, t)).not.toBeNull();
    const n = lookAt(sim, 0, terrain(0, 40), 40);
    expect(aimFold('aetheria', n.eye, n.look, sim.pos)).toBeNull();
    expect(aimFold('aetheria', eyeOf(sim), unit(0, 0.6, -1), sim.pos)).toBeNull();
    expect(run(sim, 0.1, { eye: eyeOf(sim), look: unit(0, 0.6, -1), fold: true }).some((e) => e.type === 'deny')).toBe(true);
    expect(sim.energy).toBeGreaterThan(98); // a fold that does not happen costs nothing
  });
  it('a hundred random folds never drop or lose the hero', () => {
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let done = 0;
    for (let i = 0; i < 260 && done < 100; i++) {
      const sim = new OpenSim(); sim.foes = [];
      const x = (r() - 0.5) * 120, z = (r() - 0.5) * 120, y = groundAt('aetheria', x, z);
      if (y < -2 || steepness(x, z) > 0.6 || SOLIDS.some((s) => s.y1 < 20 && Math.hypot(s.x - x, s.z - z) < 2)) continue;
      sim.pos = { x, y, z }; run(sim, 0.1);
      const a = r() * 6.28, d = 15 + r() * 45, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      const o = lookAt(sim, tx, terrain(tx, tz), tz);
      run(sim, 0.1, { ...o, fold: true });
      if (!sim.fold) continue;
      done++;
      const f = sim.fold;
      run(sim, FOLD_TIME + 0.05);
      run(sim, 3, { y: 1, run: true, look: unit(f.dx, 0, f.dz) });
      run(sim, 3);
      expect(Number.isFinite(sim.pos.y)).toBe(true);
      expect(Math.abs(sim.pos.y - groundAt('aetheria', sim.pos.x, sim.pos.z, sim.pos.y)), `fold ${i} from ${x},${y},${z} to ${JSON.stringify(sim.pos)} b=${f.b} dy=${f.dy}`).toBeLessThan(0.1);
    }
    expect(done).toBeGreaterThan(50);
  });
});

describe('open place: fighting on open ground', () => {
  const arena = () => { const sim = new OpenSim(); sim.placeAt('ring'); sim.foes = []; return sim; };
  it('enemies come from all sides, only two strike at once', () => {
    const sim = arena();
    const ev = go(sim, 0, -45, 8);
    expect(has(ev, 'wave')).toBe(true);
    let most = 0; const seen = new Set<number>();
    run(sim, 6, {}, () => {
      sim.vitality.reset();
      most = Math.max(most, sim.foes.filter((f) => f.enemy.state === 'prepareAttack' || f.enemy.state === 'attack').length);
      for (const f of sim.foes) if (Math.hypot(f.pos.x - sim.pos.x, f.pos.z - sim.pos.z) < 5) seen.add(Math.floor((Math.atan2(f.pos.z - sim.pos.z, f.pos.x - sim.pos.x) + Math.PI) / (Math.PI / 2)));
      return false;
    });
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(2);
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
  it('a side step dodges a set attack, a guard stops it, a late guard costs energy', () => {
    const duel = (act: (sim: OpenSim, f: ReturnType<typeof makeFoe>) => Partial<OpenInput>) => {
      const sim = arena(); const f = makeFoe('shadowling', 0, -40, 0, 'x'); sim.foes = [f];
      sim.pos = { x: 0, y: 0, z: -37.5 }; sim.fz = -1;
      return { sim, ev: run(sim, 6, () => act(sim, f), () => f.enemy.state === 'recover') };
    };
    expect(has(duel(() => ({})).ev, 'hurt')).toBe(true);
    expect(has(duel((_s, f) => (f.enemy.state === 'prepareAttack' && f.enemy.telegraph > 0.5 ? { x: 1, run: true } : {})).ev, 'hurt')).toBe(false);
    const held = duel(() => ({ guard: true }));
    expect(has(held.ev, 'blocked')).toBe(true);
    expect(held.sim.vitality.hp).toBe(200);
    expect(has(duel((_s, f) => ({ guard: f.enemy.telegraph > 0.88 || f.enemy.state === 'attack' })).ev, 'perfect')).toBe(true);
  });
  it('sword and spear reach as they say, and the blow turns to the enemy', () => {
    for (const w of ['blade', 'spear'] as const) {
      const hitAt = (d: number) => { const sim = arena(), f = makeFoe('shadowling', d, -46, 0, 'x'); sim.pos = { x: 0, y: 0, z: -46 }; sim.foes = [f]; f.enemy.phased = false; const ev = run(sim, 0.35, { weapon: w, attack: true }); return ev.some((e) => e.type === 'hit'); };
      expect(hitAt(1.5)).toBe(true);
      expect(hitAt(OPEN_WEAPONS[w].basic.range + 3.5)).toBe(false);
    }
  });
  it('folding the land away takes the enemies on it out of the fight, and they come back dizzy', () => {
    const sim = arena();
    const f = makeFoe('shadowling', 0, -24, 0, 'x'); sim.foes = [f];
    sim.pos = { x: 0, y: 0, z: -31 };
    const ev = run(sim, 0.1, { ...lookAt(sim, 0, 0, 6), fold: true });
    expect(ev.find((e) => e.type === 'foldedAway')).toMatchObject({ count: 1 });
    run(sim, 3);
    expect(f.away).toBe(true);
    expect(sim.vitality.hp).toBe(200);
    run(sim, 0.1, { fold: true });
    run(sim, FOLD_TIME + 0.1);
    expect(f.away).toBe(false);
    expect(f.enemy.state).toBe('stagger');
  });
  it('with an enemy locked, Fold puts you behind it', () => {
    const sim = arena(), f = makeFoe('shadowling', 0, -46, 0, 'x'); sim.foes = [f];
    sim.pos = { x: 0, y: 0, z: -40 };
    run(sim, 0.05, { lock: true });
    expect(sim.lock).toBe(f);
    const z = f.pos.z;
    run(sim, 0.4, { fold: true });
    expect(sim.pos.z).toBeLessThan(z - 1);
    expect(sim.fz).toBeGreaterThan(0.8); // facing its back
    run(sim, 0.4);
    expect(sim.fold).toBeNull();
  });
  it('the ring can be won with sword, dash and guard', () => {
    const sim = arena();
    sim.save.goals = [];
    const ev = go(sim, 0, -44, 6);
    ev.push(...run(sim, 120, () => {
      const danger = sim.foes.find((f) => (f.enemy.state === 'prepareAttack' && f.enemy.telegraph > 0.72) || f.enemy.state === 'attack');
      const close = danger && Math.hypot(danger.pos.x - sim.pos.x, danger.pos.z - sim.pos.z) < 2.6;
      if (close) { const x = sim.pos.x - danger.pos.x, z = sim.pos.z - danger.pos.z; return { y: 1, run: true, look: unit(-z, 0, x), dash: sim.energy > 40 && sim.dashLeft <= 0 }; }
      const t = sim.foes.filter((f) => f.enemy.vulnerable && !f.enemy.shielded).sort((a, b) => Math.hypot(a.pos.x - sim.pos.x, a.pos.z - sim.pos.z) - Math.hypot(b.pos.x - sim.pos.x, b.pos.z - sim.pos.z))[0];
      if (!t) return {};
      return { y: 1, run: true, look: unit(t.pos.x - sim.pos.x, 0, t.pos.z - sim.pos.z), attack: Math.hypot(t.pos.x - sim.pos.x, t.pos.z - sim.pos.z) < 3 };
    }, () => sim.save.goals.includes('ring')));
    expect(ev.filter((e) => e.type === 'wave').length).toBe(2);
    expect(sim.save.goals).toContain('ring');
    expect(sim.falls).toBe(0);
  });
  it('without strength you wake at the last waystone, whole again', () => {
    const sim = new OpenSim(); sim.placeAt('ring'); sim.pos.z = -36; sim.foes = [];
    go(sim, 0, -45, 8); sim.save.checkpoint = 'plaza';
    const ev = run(sim, 60, {}, () => sim.falls > 0);
    expect(has(ev, 'respawn')).toBe(true);
    expect(sim.vitality.hp).toBe(200);
    expect(sim.pos.z).toBeCloseTo(PLACES.find((p) => p.id === 'plaza')!.z, 0);
  });
});

describe('open place: the sky and the other world', () => {
  const ready = () => new OpenSim({ ...newOpenSave(), goals: ['bridge', 'ring', 'garden'], checkpoint: 'plaza' });
  it('no flying before the three lights shine, and the column lifts after', () => {
    const low = new OpenSim({ ...newOpenSave(), checkpoint: 'plaza' });
    go(low, 0, 0, 5); run(low, 2, { jump: true, jumpHeld: true });
    expect(low.mode).toBe('walk');
    const sim = ready();
    go(sim, 0, 0, 5);
    run(sim, 3);
    expect(sim.mode).toBe('fly');
    expect(sim.pos.y).toBeGreaterThan(20);
  });
  it('flies up, down and any way; boost is faster and costs energy; islands can be stood on', () => {
    const sim = ready(); sim.placeAt('sky');
    run(sim, 0.8, { jump: true, jumpHeld: true });
    expect(sim.mode).toBe('fly');
    const y0 = sim.pos.y; run(sim, 1, { jumpHeld: true }); expect(sim.pos.y).toBeGreaterThan(y0 + 4);
    const y1 = sim.pos.y; run(sim, 0.7, { down: true }); expect(sim.pos.y).toBeLessThan(y1);
    const z0 = sim.pos.z; run(sim, 1, { y: 1, look: unit(0, 0.4, 1) }); const slow = sim.pos.z - z0;
    const z1 = sim.pos.z; run(sim, 1, { y: 1, boost: true, look: unit(0, 0, 1) }); expect(sim.pos.z - z1).toBeGreaterThan(slow * 1.3);
    expect(sim.energy).toBeLessThan(95);
    const i = ISLES[1];
    flyTo(sim, i.x, i.y + 4, i.z);
    run(sim, 4, { down: true }, () => sim.mode === 'walk');
    expect(sim.pos.y).toBeCloseTo(i.y, 1);
  });
  it('coming down from the sky is a soft landing, not a fall', () => {
    const sim = ready(); sim.placeAt('sky');
    run(sim, 0.8, { jump: true, jumpHeld: true });
    run(sim, 12, { y: 1, x: 0.3, down: true, look: unit(0, -0.6, 1) }, () => sim.mode === 'walk' && sim.grounded);
    expect(sim.grounded).toBe(true);
    expect(sim.falls).toBe(0);
    expect(sim.vitality.hp).toBe(200);
  });
  it('three lights open the gate; flying through leads to the Underfold and back', () => {
    const sim = ready(); sim.placeAt('sky');
    flyTo(sim, 0, GATE.y, GATE.z + 6);
    const shut = flyTo(sim, 0, GATE.y, GATE.z - 6, 3);
    expect(sim.world).toBe('aetheria');
    expect(shut.some((e) => e.type === 'deny')).toBe(true);
    const ev: OpenEvent[] = [];
    for (const l of SKY_LIGHTS) { flyTo(sim, l.x, l.y + 6, l.z, 25, 4); ev.push(...flyTo(sim, l.x, l.y, l.z, 25, 2)); run(sim, 0.1); }
    expect(sim.save.lights.length).toBe(3);
    flyTo(sim, 0, GATE.y, GATE.z + 8);
    ev.push(...flyTo(sim, 0, GATE.y, GATE.z - 5));
    expect(has(ev, 'gateOpen')).toBe(true);
    expect(sim.world).toBe('underfold');
    flyTo(sim, 0, GATE.y, GATE.z + 5);
    expect(sim.world).toBe('aetheria');
    flyTo(sim, 0, GATE.y, GATE.z - 5);
    const end = flyTo(sim, UNDER_GOAL.x, UNDER_GOAL.y, UNDER_GOAL.z, 30, 2);
    run(sim, 0.2);
    expect(sim.save.done || has(end, 'done')).toBe(true);
  });
  it('the Underfold can be folded too, terrace to terrace', () => {
    const sim = new OpenSim({ ...newOpenSave(), checkpoint: 'under' });
    const ev = foldTo(sim, -26, 57.4, -136);
    expect(has(ev, 'fold')).toBe(true);
    go(sim, -26, -138, 8);
    expect(sim.pos.y).toBeCloseTo(57, 0);
  });
});

describe('open place: the save', () => {
  it('survives broken data and never uses the game slot', async () => {
    expect(sanitizeOpen(null)).toEqual(newOpenSave());
    expect(sanitizeOpen({ v: 1, checkpoint: 'nowhere' })).toEqual(newOpenSave());
    expect(sanitizeOpen({ v: 1, checkpoint: 'sky', goals: ['bridge', 'x', 'bridge'], lights: 3, got: ['s1'], done: 'yes' })).toEqual({ v: 1, checkpoint: 'sky', goals: ['bridge'], lights: [], got: ['s1'], done: false });
    expect(OPEN_SLOT).not.toBe('slot1');
    const mem = new Map<string, unknown>();
    const store = new OpenStore({ read: async (k: string) => mem.get(k) ?? null, write: async (k: string, v: unknown) => { mem.set(k, v); } } as never);
    await store.write({ ...newOpenSave(), checkpoint: 'garden' });
    expect((await store.load()).checkpoint).toBe('garden');
    expect([...mem.keys()]).toEqual([OPEN_SLOT]);
  });
});
void ARENA;
