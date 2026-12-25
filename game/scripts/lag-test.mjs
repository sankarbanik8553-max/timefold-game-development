// Lag test on an emulated phone (Pixel 7, landscape, touch), lowest quality.
// Plays a stretch of a level (run, fight, skills, Time Shift) and checks that nothing is built or
// uploaded in the middle of it: each such moment freezes the game for the player.
//
// Usage: npm run build && npm run smoke:lag
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4197;

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
  // 60 s: a cold `npx vite` right after another suite can take a while on a loaded machine.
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
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });

/** [level, first fight, comfort steps taken] */
for (const [level, fight, comfort] of [[3, 'l3-root-yard', 5], [8, 'l8-loading-hall', 5], [10, 'l10-assembly-hall', 0], [12, 'l12-whispers', 5], [13, 'l13-old-voices', 5], [21, 'l21-snow-blind', 5]]) { // light, light, richest picture, light, light
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
  await page.addInitScript(() => {
    window.__big = 0;
    const G = WebGL2RenderingContext.prototype;
    for (const n of ['texImage2D', 'texSubImage2D']) {
      const f = G[n];
      G[n] = function (...a) { const s = a[a.length - 1]; if (s && s.width >= 256) window.__big++; return f.apply(this, a); };
    }
  });
  await page.goto(`http://localhost:${PORT}/?level=${at(level)}&quality=low&noadapt&comfort=${comfort}`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await page.evaluate(() => window.__timefold.start('play'));
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const programs = await tf('programs()');
  const big = await page.evaluate(() => window.__big);
  check(`Level ${level}: no live blur behind the buttons and panels`, await page.evaluate(() => [...document.querySelectorAll('*')].every((e) => ['none', ''].includes(getComputedStyle(e).backdropFilter ?? 'none'))));
  // into the fight
  const x = { 3: 66, 8: 110.5, 10: 41 }[level] ?? await tf(`fightAt('${fight}')`);
  await page.evaluate(([x]) => window.__timefold.teleport(x, 0.9), [x]);
  await page.waitForFunction((id) => window.__timefold.combat().encounters.some((e) => e.id === id && e.state === 'active'), fight, { timeout: 30000 });
  await page.waitForFunction(() => window.__timefold.combat().enemies.length > 0, null, { timeout: 30000 });
  await page.keyboard.down('d');
  for (let i = 0; i < 14; i++) {
    await page.evaluate(() => window.__timefold.heal());
    await page.keyboard.press(['f', 'f', 'r', 'g', 'q', 'f', 't'][i % 7], { delay: 120 });
    await page.waitForTimeout(500);
  }
  await page.keyboard.up('d');
  const c = await tf('combat()');
  check(`Level ${level}: the fight really happened`, c.swings > 0 && c.views > 0 || c.encounters.some((e) => e.id === fight && e.state === 'cleared'), `swings ${c.swings}, enemies on screen ${c.views}`);
  // …and a look at the rest of the road
  const goal = await tf('goal()');
  for (let k = 1; k <= 6; k++) {
    await page.evaluate((x) => { window.__timefold.heal(); window.__timefold.teleport(x, 4); }, x + ((goal - x) * k) / 6 - 4);
    await page.waitForTimeout(500);
  }
  const fresh = (await tf('programs()')).filter((p) => !programs.includes(p));
  check(`Level ${level}: no graphics program is built during play`, fresh.length === 0, `${programs.length} ready before the start${fresh.length ? '; new: ' + fresh.map((p) => p.slice(0, 60)).join(' | ') : ''}`);
  if (fresh.length && process.argv.includes('--why')) for (const f of fresh) {
    const b = f.split(',');
    const near = programs.map((o) => o.split(',').flatMap((v, i) => (v !== b[i] ? [`${i}:${v.slice(0, 24)}>${(b[i] ?? '').slice(0, 24)}`] : []))).sort((p, q) => p.length - q.length)[0];
    console.log('   ', near.slice(0, 8).join('  '));
  }
  const late = (await page.evaluate(() => window.__big)) - big;
  check(`Level ${level}: no picture is uploaded during play`, late === 0, `${late}`);
  check(`Level ${level}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}
// The time change, and standing still: nothing may be worked out anew by the engine
for (const level of [8, 21]) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width: 320, height: 150 });
  await page.goto(`http://localhost:${PORT}/?level=${at(level)}&quality=medium&noadapt&comfort=0`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await page.evaluate(() => window.__timefold.start('play'));
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const scene = window.__timefold.scene(), all = new Set();
    scene.traverse((o) => { for (const m of [o.material].flat()) if (m) all.add(m); });
    const frames = (n) => new Promise((done) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : done()); f(); });
    let asked = new Set();
    for (const m of all) { const key = m.customProgramCacheKey; m.customProgramCacheKey = function () { asked.add(m); return key.call(this); }; }
    await frames(4); asked = new Set(); await frames(6);
    const still = asked.size;
    const light = scene.environment, look = new Map([...all].map((m) => [m, m.transparent])), before = window.__timefold.programs().length;
    const era = window.__timefold.era?.();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT', key: 't' }));
    let swaps = 0, flips = 0;
    const end = performance.now() + 3500;
    while (performance.now() < end) { await frames(1); if (scene.environment !== light) swaps++; for (const [m, was] of look) if (m.transparent !== was) flips++; }
    return { still, swaps, flips, built: window.__timefold.programs().length - before, light: !!light, past: getComputedStyle(document.querySelector('.fx-vignette.past')).opacity, era };
  });
  check(`Level ${level}: standing still, no material is worked out anew`, r.still === 0, `${r.still}`);
  check(`Level ${level}: the time change really happened`, Number(r.past) > 0.9, `edge of the past ${r.past}`);
  check(`Level ${level}: the time change swaps no light, turns nothing half see-through and builds nothing`, r.light && r.swaps + r.flips + r.built === 0, `${r.swaps}, ${r.flips}, ${r.built}`);
  await page.close();
}
await browser.close();
stopServer();
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
