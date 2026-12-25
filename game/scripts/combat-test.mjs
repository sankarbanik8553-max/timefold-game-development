// End-to-end test of Enemy Milestone 1 in headless Chromium (desktop + Pixel 7 landscape):
//  - Levels 1 and 2: no combat (no vitality HUD, no attack button, F does nothing),
//  - Level 3: entering the root yard warns, then spawns Shadowlings away from the
//    player; their wind-up telegraph is drawn; their hits cost vitality; real F
//    presses defeat them; the encounter clears and its enemies are pooled,
//  - Time Shift to the Past makes Shadowlings dormant; going down respawns the
//    player at the waystone with full vitality and the encounter re-armed,
//  - touch: the blade button appears only in Level 3, does not overlap the other
//    buttons, and a tap swings.
// Teleports only skip walking already covered by the headless traversal tests.
// The software renderer (SwiftShader) draws ~3–4 frames/s here and the game caps a
// frame's step at 0.1 s, so game time runs ~3× slower than the wall clock: timeouts
// below are generous for that reason.
//
// Usage: npm run build && npm run smoke:combat  [-- --shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4186;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
  let errText = '';
  const t = setTimeout(() => rej(new Error(`preview server did not start${errText ? ': ' + errText.trim() : ''}`)), 60000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
  server.stderr.on('data', (d) => { errText += String(d); });
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];

function helpers(page) {
  const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
  const sleep = (ms) => page.waitForTimeout(ms);
  return {
    tf, sleep,
    combat: () => tf('combat()'),
    pos: () => tf('player()'),
    shot: async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); },
    async open(level) {
      await page.goto(`${BASE}?side&level=${level}&quality=low&noadapt`);
      await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
      await tf("start('play')");
      await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
      await sleep(300);
      // the level's intro card opens shortly after play starts: wait for it, then close it
      const card = page.locator('.lore-card');
      await card.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
      await card.click({ timeout: 1500 }).catch(() => {});
      await card.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
      await sleep(200);
    },
    async press(key, ms = 90) {
      await page.keyboard.down(key);
      await sleep(ms);
      await page.keyboard.up(key);
    },
    async until(fn, timeoutMs, stepMs = 100) {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const v = await fn();
        if (v) return v;
        await sleep(stepMs);
      }
      return null;
    },
  };
}

function watch(page) {
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
}

try {
  // ------------------------------------------------------------------ desktop
  const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 960, height: 540 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  watch(page);
  const h = helpers(page);

  for (const n of [1, 2]) {
    await h.open(n);
    await h.press('KeyF');
    await h.sleep(300);
    const c = await h.combat();
    const hudShown = await page.locator('.combat-hud:not(.hidden)').count();
    check(`Level ${n}: no combat (no enemies, no vitality HUD, F does nothing)`, !c.enabled && c.enemies.length === 0 && c.swings === 0 && hudShown === 0,
      JSON.stringify({ enabled: c.enabled, swings: c.swings, hudShown }));
  }

  await h.open(3);
  let c = await h.combat();
  const pips = await page.locator('.combat-hud:not(.hidden) .vit-pip:not(.empty)').count();
  check('Level 3: combat enabled, vitality HUD shows 5 pips', c.enabled && c.hp === 5 && pips === 5, `hp ${c.hp}, pips ${pips}`);
  check('Level 3: no enemies before the root yard', c.enemies.length === 0 && c.encounters[0]?.state === 'armed', JSON.stringify(c.encounters));

  const battle = () => page.evaluate(() => window.__timefold.audio().battle);
  check('The battle music is loaded but silent before a fight', await h.until(async () => (await battle()) === 'ready', 15000) === true);

  // mid-level waystone (cp-door) so a knock-down respawns close by, then step into the yard
  await h.tf('teleport(54.4, 1)');
  await h.sleep(500);
  await h.tf('teleport(65.2, 1)');
  const warned = await h.until(async () => (await h.combat()).encounters[0]?.state === 'active', 8000);
  check('Entering the root yard starts the encounter', Boolean(warned));
  check('The battle music plays during the fight', await h.until(async () => (await battle()) === 'playing', 3000) === true);
  const seal = () => h.tf("mech().doors['seal:l3-root-yard']");
  check('The way on is sealed while they stand', (await seal()) === false);
  const banner = await h.until(async () => (await h.combat()).banner, 6000);
  check('Encounter banner shows the fight and its goal', /Shadows in the Root Yard/.test(banner ?? '') && /Drive back/.test(banner ?? ''), banner ?? '');
  // the warning column is visible before the enemy exists
  const warnCol = await h.until(() => page.evaluate(() => {
    let lit = false;
    window.__timefold.scene().traverse((o) => {
      if (o.isMesh && o.geometry?.type === 'CylinderGeometry' && o.visible && o.parent?.visible && o.material.opacity > 0.05) lit = true;
    });
    return lit && window.__timefold.combat().enemies.length === 0;
  }), 12000, 40);
  check('A warning cue (temporal light column) appears before the first Shadowling', Boolean(warnCol));
  await h.shot('enemy-m1-01-warning');
  const first = await h.until(async () => { const s = await h.combat(); return s.enemies.length > 0 ? s : null; }, 25000);
  const px = (await h.pos()).x;
  check('A Shadowling spawns away from the player (≥ 6 units)', first && Math.abs(first.enemies[0].x - px) >= 5.9, first ? `enemy x ${first.enemies[0].x}, player x ${px.toFixed(2)}` : 'none');
  check('Its view is in the scene (pooled view count matches)', first && first.views === first.enemies.length, first ? `views ${first.views}` : '');

  // let it come: the wind-up telegraph must be drawn (magenta reach strip on the ground)
  const tele = await h.until(async () => {
    const s = await h.combat();
    const e = s.enemies.find((x) => x.state === 'prepareAttack' && x.telegraph > 0.3);
    if (!e) return null;
    const strip = await page.evaluate(() => {
      let best = 0;
      window.__timefold.scene().traverse((o) => {
        const m = o.material;
        if (o.isMesh && o.visible && o.geometry?.type === 'PlaneGeometry' && m?.blending === 2 && m.color && m.color.r > 0.9 && m.color.b > 0.5 && m.color.g < 0.3) best = Math.max(best, m.opacity);
      });
      return best;
    });
    return { e, strip };
  }, 60000, 50);
  check('The wind-up telegraph is visible (state prepareAttack, reach strip drawn)', tele && tele.strip > 0.2, tele ? `telegraph ${tele.e.telegraph}, strip opacity ${tele.strip.toFixed(2)}` : 'no wind-up seen');
  await h.shot('enemy-m1-02-telegraph');
  const hurt = await h.until(async () => { const s = await h.combat(); return s.hp < 5 ? s : null; }, 25000, 50);
  const emptyPips = await page.locator('.vit-pip.empty').count();
  check('Standing in the lunge costs vitality (HUD pip empties)', hurt && emptyPips === 5 - hurt.hp, hurt ? `hp ${hurt.hp}, empty pips ${emptyPips}` : 'never hit');

  // fight with real key presses: walk at the nearest Shadowling, strike in range, back off from wind-ups
  let cleared = false;
  let knockedDown = 0;
  const startFight = Date.now();
  while (Date.now() - startFight < 240000) {
    const s = await h.combat();
    if (s.encounters[0].state === 'cleared') { cleared = true; break; }
    const p = await h.pos();
    if (p.x < 60) { knockedDown++; await h.tf('teleport(65.2, 1)'); await h.sleep(200); continue; }
    const live = s.enemies.filter((e) => e.state !== 'defeated').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const t = live[0];
    if (!t) { await h.sleep(120); continue; }
    const dir = t.x >= p.x ? 'ArrowRight' : 'ArrowLeft';
    const away = dir === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    const d = Math.abs(t.x - p.x);
    if (t.state === 'prepareAttack' && d < 2.2) await h.press(away, 260);
    else if (d > 1.25) await h.press(dir, 70);
    else {
      await h.press(dir, 25); // face it
      await h.press('KeyF', 60);
      await h.sleep(160);
    }
  }
  c = await h.combat();
  check('Real F presses defeat both Shadowlings and clear the encounter', cleared, `state ${c.encounters[0].state}, swings ${c.swings}, knock-downs ${knockedDown}`);
  check('Winning opens the seal', await h.until(seal, 4000) === true);
  check('…and gives way to the adventure music once it is won', await h.until(async () => (await battle()) === 'ready', 4000) === true);
  const clearBanner = await h.until(async () => /cleared/.test((await h.combat()).banner) ? (await h.combat()).banner : null, 5000);
  check('The banner reports the encounter cleared', Boolean(clearBanner), clearBanner ?? '');
  await h.shot('enemy-m1-03-cleared');
  const gone = await h.until(async () => { const s = await h.combat(); return s.enemies.length === 0 && s.views === 0 ? s : null; }, 12000);
  check('Defeated enemies dissolve and are returned to the pool', gone && gone.pooled === 2, gone ? `pooled ${gone.pooled}` : JSON.stringify((await h.combat()).enemies));
  await h.tf('teleport(70, 1)');
  await h.sleep(4000);
  check('A cleared encounter does not restart in the same run', (await h.combat()).enemies.length === 0);

  // Time Shift: Shadowlings don't exist in the Past (dormant, harmless)
  await h.open(3);
  await h.tf('teleport(65.2, 1)');
  const spawned = await h.until(async () => { const s = await h.combat(); return s.enemies.length > 0 ? s : null; }, 25000);
  await h.press('KeyT');
  const dormant = await h.until(async () => {
    const s = await h.combat();
    return (await h.tf('era()')) === 'past' && s.enemies.length > 0 && s.enemies.every((e) => e.dormant) ? s : null;
  }, 12000);
  check('Time Shift to the Past: Shadowlings turn dormant (frozen, untouchable)', Boolean(spawned && dormant), dormant ? JSON.stringify(dormant.enemies.map((e) => e.state)) : 'not dormant');
  await h.shot('enemy-m1-04-dormant-past');
  const hpPast = (await h.combat()).hp;
  await h.sleep(8000);
  check('Dormant Shadowlings never hurt the player', (await h.combat()).hp === hpPast);

  // Going down: respawn at the waystone, full vitality, encounter re-armed
  await h.open(3);
  await h.tf('teleport(54.4, 1)');
  await h.sleep(500);
  await h.tf('teleport(66, 1)');
  const down = await h.until(async () => ((await h.pos()).x < 60 ? h.combat() : null), 240000, 100);
  check('At zero vitality the Time Core pulls the player back to the waystone', Boolean(down), down ? `x ${(await h.pos()).x.toFixed(1)}` : 'never went down');
  if (down) {
    check('…with full vitality, no enemies, and the encounter re-armed', down.hp === 5 && down.enemies.length === 0 && down.encounters[0].state === 'armed', JSON.stringify({ hp: down.hp, n: down.enemies.length, st: down.encounters[0].state }));
  }
  await page.close();

  // ------------------------------------------------------------------ touch (Android-sized, landscape)
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const tp = await ctx.newPage();
  watch(tp);
  const t = helpers(tp);
  await t.open(1);
  check('Touch, Level 1: no attack button', !(await tp.locator('.tbtn-attack').isVisible()));
  await t.open(3);
  const visible = await tp.locator('.tbtn-attack').isVisible();
  const boxes = await tp.evaluate(() => [...document.querySelectorAll('.touch-buttons .tbtn')].filter((b) => getComputedStyle(b).display !== 'none')
    .map((b) => { const r = b.getBoundingClientRect(); return { a: b.dataset.action, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; }));
  const atk = boxes.find((b) => b.a === 'attack');
  const hudOverlap = await tp.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const v = r('.hud-vitality');
    return ['.hud-echo', '.hud-core', '.hud-char', '.hud-objective'].filter((s) => { const b = r(s); return v && b && b.width && b.left < v.right && b.right > v.left && b.top < v.bottom && b.bottom > v.top; });
  });
  check('Touch: the vitality panel overlaps no other HUD panel', hudOverlap.length === 0, hudOverlap.join(', '));
  const overlap = atk ? boxes.filter((b) => b !== atk && b.x0 < atk.x1 && b.x1 > atk.x0 && b.y0 < atk.y1 && b.y1 > atk.y0).map((b) => b.a) : ['missing'];
  const vw = await tp.evaluate(() => innerWidth);
  check('Touch, Level 3: the blade button shows and overlaps no other button', visible && overlap.length === 0 && atk.x0 > vw * 0.45, JSON.stringify({ overlap, atk }));
  check('Touch: the blade button is at least 48 px (comfortable thumb target)', atk && atk.x1 - atk.x0 >= 48 && atk.y1 - atk.y0 >= 48, atk ? `${Math.round(atk.x1 - atk.x0)} px` : '');
  const before = (await t.combat()).swings;
  await tp.locator('.tbtn-attack').tap();
  await t.sleep(300);
  check('Touch: tapping the blade button swings', (await t.combat()).swings === before + 1);
  if (SHOTS) {
    await t.tf('teleport(65.2, 1)');
    await t.sleep(12000);
    await tp.screenshot({ path: `${shotDir}/enemy-m1-05-touch.png` });
  }
  await ctx.close();
} catch (e) {
  check('Combat test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
