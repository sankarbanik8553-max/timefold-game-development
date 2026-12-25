// End-to-end test of Enemy Milestone 2 in headless Chromium:
//  - Level 4: Thorn Crawlers appear at the forest's edge; their bristle draws a
//    reach strip on BOTH sides; real F presses (striking after the burst) clear them,
//  - Level 5: Echo Wisps appear over the flood; one fades out and a return marker is
//    drawn; with Echo Sight (Q) on, a faded wisp is drawn clearly and can be struck;
//    real F presses clear the encounter,
//  - Level 6: the mixed Crawler + Wisp group appears past the vault door, only one
//    attacks at a time,
//  - no page errors.
// The software renderer runs ~3–4 frames/s here, so game time is slower than the
// wall clock; timeouts are generous for that reason.
//
// Usage: npm run build && npm run smoke:combat2  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4187;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('preview server did not start')), 60000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 960, height: 540 }, deviceScaleFactor: SHOTS ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const combat = () => tf('combat()');
const pos = () => tf('player()');
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
async function open(level) {
  await page.goto(`${BASE}?level=${at(level)}&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await tf("start('play')");
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  const card = page.locator('.lore-card');
  await card.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  await card.click({ timeout: 1500 }).catch(() => {});
  await sleep(300);
}
async function press(key, ms = 90) {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
}
async function until(fn, timeoutMs, stepMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
}
/** Reach strip opacity and width (world units) of the visible magenta strips. */
const strips = () => page.evaluate(() => {
  const out = [];
  window.__timefold.scene().traverse((o) => {
    if (o.name === 'sh-reach' && o.visible && o.parent?.visible && o.material.opacity > 0.2) out.push({ w: +o.scale.x.toFixed(2), x: +o.position.x.toFixed(2) });
  });
  return out;
});

/** Fight with real key presses: back off from wind-ups, strike otherwise. */
async function fight(encounter, arenaMin, budgetMs, opts = {}) {
  const start = Date.now();
  while (Date.now() - start < budgetMs) {
    const s = await combat();
    const enc = s.encounters.find((e) => e.id === encounter);
    if (enc?.state === 'cleared') return { cleared: true, s };
    const p = await pos();
    if (p.x < arenaMin - 3) { await tf(`teleport(${arenaMin + 1}, 1)`); await sleep(200); continue; }
    const live = s.enemies.filter((e) => e.state !== 'defeated' && e.encounter === encounter && (!e.phased || opts.echo))
      .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const t = live[0];
    if (!t) { await sleep(150); continue; }
    if (opts.echo && (await tf('echo()')).phase === 'ready') await press('KeyQ', 60);
    const dir = t.x >= p.x ? 'ArrowRight' : 'ArrowLeft';
    const away = dir === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    const d = Math.abs(t.x - p.x);
    if ((t.state === 'prepareAttack' || t.state === 'attack') && d < 1.75) await press(away, 160); // the reach is 1.35: no further back than needed, or a slow computer walks to and fro for ever
    else if (t.state === 'prepareAttack' || t.state === 'attack') await sleep(60);
    else if (d > 1.4) await press(dir, Math.min(450, 60 + (d - 1.2) * 170)); // one stride, as a player would
    else {
      await press(dir, 25);
      await press('KeyF', 60);
      await sleep(140);
    }
  }
  return { cleared: false, s: await combat() };
}

try {
  // ------------------------------------------------------------- Level 4
  await open(4);
  let c = await combat();
  check('Level 4: combat on, both encounters armed', c.enabled && c.encounters.length === 2 && c.encounters[0].state === 'armed', JSON.stringify(c.encounters));
  await tf('teleport(100.5, 1)');
  const crawlers = await until(async () => { const s = await combat(); return s.enemies.filter((e) => e.id === 'thornCrawler').length === 2 ? s : null; }, 40000);
  check('Level 4: two Thorn Crawlers appear at the forest\'s edge', Boolean(crawlers), crawlers ? crawlers.enemies.map((e) => e.x).join(', ') : JSON.stringify((await combat()).enemies));
  const banner4 = (await combat()).banner;
  check('Level 4: the encounter banner names the fight', /Thorns at the Forest/.test(banner4 ?? ''), banner4);
  // walk up to the first crawler and wait for its bristle
  await tf('teleport(106.6, 1)');
  const burst = await until(async () => {
    const s = await combat();
    const e = s.enemies.find((x) => x.id === 'thornCrawler' && x.state === 'prepareAttack' && x.telegraph > 0.4);
    if (!e) return null;
    const st = await strips();
    return st.length ? { e, st } : null;
  }, 60000, 50);
  const reach = 1.35;
  check('Level 4: the bristle draws a reach strip on BOTH sides', burst && burst.st.some((s) => Math.abs(s.w - 2 * reach) < 0.05 && Math.abs(s.x) < 0.05),
    burst ? JSON.stringify(burst.st) : 'no bristle seen');
  await shot('enemy-m2-01-crawler-bristle');
  const f4 = await fight('l4-forest-edge', 100, 300000);
  check('Level 4: real F presses clear the Thorn Crawlers', f4.cleared, `swings ${f4.s.swings}, hp ${f4.s.hp}`);

  // ------------------------------------------------------------- Level 5
  await open(5);
  await tf('teleport(65.5, 1)');
  const wisps = await until(async () => { const s = await combat(); return s.enemies.filter((e) => e.id === 'echoWisp').length >= 1 ? s : null; }, 40000);
  check('Level 5: Echo Wisps appear over the flood', Boolean(wisps), wisps ? wisps.enemies.map((e) => `${e.id}@${e.x}`).join(', ') : '');
  const faded = await until(async () => { const s = await combat(); return s.enemies.find((e) => e.phased && e.blinkTo !== null) ? s : null; }, 120000, 60);
  const mark = faded ? await page.evaluate(() => {
    let on = false;
    window.__timefold.scene().traverse((o) => { if (o.name === 'ew-mark' && o.visible && o.material.opacity > 0.15) on = true; });
    return on;
  }) : false;
  check('Level 5: a wisp fades out and a shimmer marks where it will return', Boolean(faded) && mark, faded ? JSON.stringify(faded.enemies.map((e) => [e.phased, e.blinkTo])) : 'never faded');
  const faint = faded ? await page.evaluate((wx) => {
    let o = -1;
    window.__timefold.scene().traverse((m) => {
      const root = m.parent?.parent?.parent?.parent; // turn group, float, body, root
      if (m.name === 'ew-sculpt' && root?.visible && Math.abs(root.position.x - wx) < 0.05) o = m.material.opacity;
    });
    return o;
  }, faded.enemies.find((e) => e.phased).x) : -1;
  check('Level 5: without Echo Sight a faded wisp is only a faint afterimage', faint >= 0 && faint < 0.2, `core opacity ${faint}`);
  await shot('enemy-m2-02-wisp-fade');
  // Echo Sight reveals a faded wisp: wait for the next fade with Echo Sight on, and strike it
  await press('KeyQ', 60);
  const echoOn = await until(async () => (await tf('echo()')).strength > 0.5, 8000, 100);
  check('Level 5: Echo Sight turns on', Boolean(echoOn));
  const revealed = await until(async () => {
    const s = await combat();
    const w = s.enemies.find((e) => e.phased);
    if (!w) return null;
    // the view of THIS faded wisp (matched by position), not any wisp
    const drawn = await page.evaluate((wx) => {
      let o = -1;
      window.__timefold.scene().traverse((m) => {
        const root = m.parent?.parent?.parent?.parent; // turn group, float, body, root
        if (m.name === 'ew-sculpt' && root?.visible && Math.abs(root.position.x - wx) < 0.05) o = m.material.opacity;
      });
      return o;
    }, w.x);
    return drawn >= 0.5 && drawn < 0.95 ? { w, drawn } : null;
  }, 120000, 60);
  check('Level 5: with Echo Sight on, a faded wisp is still clearly drawn', Boolean(revealed), revealed ? `core opacity ${revealed.drawn}` : 'not seen');
  await shot('enemy-m2-03-wisp-echo');
  const f5 = await fight('l5-flooded-court', 63, 300000, { echo: true });
  check('Level 5: real F presses scatter the Echo Wisps', f5.cleared, `swings ${f5.s.swings}, hp ${f5.s.hp}`);

  // ------------------------------------------------------------- Level 6
  await open(6);
  await tf('teleport(80.6, 1)');
  const mixed = await until(async () => { const s = await combat(); return new Set(s.enemies.map((e) => e.id)).size === 2 ? s : null; }, 60000);
  check('Level 6: a Thorn Crawler and an Echo Wisp appear past the vault door', Boolean(mixed), mixed ? mixed.enemies.map((e) => `${e.id}@${e.x}`).join(', ') : JSON.stringify((await combat()).enemies));
  let both = 0;
  const watchStart = Date.now();
  while (Date.now() - watchStart < 40000) {
    const s = await combat();
    if (s.enemies.filter((e) => !e.dormant && !e.phased && (e.state === 'prepareAttack' || e.state === 'attack')).length > 2) both++;
    await sleep(80);
  }
  check('Level 6: never more than two attackers at a time', both === 0, `overlaps ${both}`);
  await shot('enemy-m2-04-mixed');
} catch (e) {
  check('Combat 2 test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
