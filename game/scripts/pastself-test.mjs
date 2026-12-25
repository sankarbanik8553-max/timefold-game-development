// End-to-end test of Past Self, stars and the results screen in headless Chromium (Level 1):
//  - first run: no echo; a fall costs the Unbroken star; the run and its time are remembered,
//  - "Race your Past Self": the echo appears, moves along the recorded path, the HUD line tells who is ahead,
//  - a faster run without a fall earns two stars and a new best time, all kept in the save,
//  - the setting hides the echo,
//  - the results fit a phone screen; no page errors.
// The player is moved with the test helper between places, so times here are not real play times.
//
// Usage: npm run build && npm run smoke:pastself  [-- --shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4194;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('preview server did not start')), 60000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await browser.newPage({ viewport: { width: 800, height: 360 }, deviceScaleFactor: SHOTS ? 2 : 1 });
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const until = (expr, timeout = 30000) => page.waitForFunction(expr, null, { timeout }).then(() => true, () => false);
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
const closeCard = async () => {
  const card = page.locator('.lore-card');
  await card.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
  await card.click({ timeout: 1500 }).catch(() => {});
};
const walk = async (seconds) => {
  const t0 = (await tf('past()')).time;
  await page.keyboard.down('KeyD');
  await until(`window.__timefold.past().time > ${t0 + seconds}`);
  await page.keyboard.up('KeyD');
};
const finish = async () => {
  await tf(`teleport(${(await tf('goal()')) - 1.4}, 4.6)`);
  await page.keyboard.down('KeyD');
  const ok = await until("window.__timefold.state() === 'complete'");
  await page.keyboard.up('KeyD');
  return ok;
};
const star = (id) => page.locator(`.stars li.got[data-star="${id}"]`).count();

// ---- first run
await page.goto(`${BASE}?side&level=1&quality=low&noadapt`);
await until("window.__timefold?.state() === 'menu'", 120000);
await tf("start('new')");
await closeCard();
let s = await tf('past()');
check('First run: nothing to race yet', !s.active && !s.visible && s.whole && await page.locator('.hud-past').isHidden(), JSON.stringify(s));
await walk(4);
await tf('teleport(12, -40)');
await until('window.__timefold.past().falls === 1');
await walk(3);
check('The run finishes', await finish());
s = await tf('past()');
check('A fall costs Unbroken; the first run has nobody to outrun', s.falls === 1 && s.record?.stars.length === 0 && await page.locator('.stars li.got').count() === 0, JSON.stringify(s));
check('The time is remembered', s.record?.best > 7 && /remembers this run/.test(await page.locator('.complete .best').innerText()), String(s.record?.best));
const first = s.record?.best;
await shot('past-01-first-result');

// ---- race
await page.waitForTimeout(500);
await page.locator('[data-x="again"]').click();
await until("window.__timefold?.state() === 'playing' && window.__timefold.past().active", 120000);
await closeCard();
s = await tf('past()');
check('Race your Past Self: the echo of the best run is there', s.active && s.whole, JSON.stringify(s));
await until('window.__timefold.past().visible && window.__timefold.past().opacity > 0.2');
const a = await tf('past()');
await until(`Math.abs(window.__timefold.past().x - ${a.x}) > 1.5`, 15000);
const b = await tf('past()');
check('It runs along the recorded path', a.visible && Math.abs(b.x - a.x) > 1.5, `${a.x.toFixed(1)} → ${b.x.toFixed(1)}`);
const line = page.locator('.hud-past');
check('Standing still, the HUD says it is ahead', (await tf('past()')).lead < 0 && /Past Self · [\d.]+ s ahead/.test(await line.innerText()), await line.innerText());
const r = await line.boundingBox();
check('The line stays inside the corner panel, clear of the view', r && r.x > 400 && r.y + r.height < 180, JSON.stringify(r));
await shot('past-02-race');
await tf('teleport(60, 6)');
await until('window.__timefold.past().lead > 0', 10000);
await page.waitForTimeout(400);
check('Getting further first, the HUD says it is behind', /behind you/.test(await line.innerText()), await line.innerText());
check('The race finishes', await finish());
s = await tf('past()');
check('Faster and without a fall: two stars and a new best time', s.record.best < first && (await star('unbroken')) === 1 && (await star('racer')) === 1 && (await star('explorer')) === 0
  && /faster than your Past Self/.test(await page.locator('.complete .best').innerText()), JSON.stringify(s.record));
await page.waitForTimeout(1200);
await shot('past-03-stars');
const fit = await page.evaluate(() => {
  const rects = ['.complete.modal', '.complete .stars', '.complete .stats', '.complete-actions'].map((q) => document.querySelector(q).getBoundingClientRect());
  return rects[2].bottom <= rects[3].top + 14 && rects.every((q) => q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight + 1);
});
check('Results, stars and buttons are on a phone screen without scrolling', fit);

// ---- kept in the save; setting; resumed run
await page.goto(`${BASE}?side&level=1&quality=low&noadapt`);
await until("window.__timefold?.state() === 'menu'", 120000);
s = await tf('past()');
check('Stars and best time survive a restart', s.record?.stars.join() === 'unbroken,racer' && s.record.best < first, JSON.stringify(s.record));
await page.locator('[data-m="settings"]').click();
await page.locator('[data-s="pastSelf"]').uncheck();
await page.locator('.settings [data-s="close"]').click();
await tf("start('play')");
await closeCard();
await until('window.__timefold.past().active');
await walk(1.5);
s = await tf('past()');
check('Turned off in Settings: no echo and no HUD line', s.active && !s.visible && await line.isHidden(), JSON.stringify(s));
check('No page errors', errors.length === 0, errors.join(' | '));

await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
