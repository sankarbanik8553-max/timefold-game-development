// The world map after a level, in headless Chromium:
//  - Level 1 -> 2: a stamp, the walk along the road, the name of the next level, then it loads,
//  - Level 4 -> 5: the mist opens and the picture of Chapter 2 unfolds; a tap skips ahead,
//  - reduced motion: straight to the arrival,
//  - on a phone and a desktop the hero and the card are inside the screen.
// Usage: npm run build && npm run smoke:journey  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4198;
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
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
};
let page = await browser.newPage({ viewport: SHOTS ? { width: 1280, height: 720 } : { width: 480, height: 270 } });
watch(page);
const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const G = async () => (await tf('combat()')).guardian;
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const press = async (key, ms = 80) => { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); };
async function until(fn, timeoutMs, stepMs = 60) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(stepMs);
  }
  return null;
}
const VIEW = SHOTS ? { width: 1280, height: 720 } : { width: 480, height: 270 };
/** Play `level` and walk through its goal, up to the result card. */
async function finish(level, { size = VIEW, calm = false } = {}) {
  await page.close();
  page = await browser.newPage({ viewport: size, ...(calm ? { reducedMotion: 'reduce' } : {}) });
  watch(page);
  await page.goto(`${BASE}?level=${level}&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await tf(`start('play')`);
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  await page.evaluate(() => window.__timefold.teleport(window.__timefold.goal(), 5));
  await page.waitForFunction(() => window.__timefold.state() === 'complete', null, { timeout: 30000 });
  await sleep(700);
}
/** Written down inside the page on every drawn frame, so no phase can be missed. */
const record = () => page.evaluate(() => {
  const seen = (window.__seen = []);
  const box = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const step = () => {
    const p = window.__timefold.journey();
    if (p && seen.at(-1)?.p !== p) seen.push({ p });
    if (p) Object.assign(seen.at(-1), { token: box('.jm-token > div'), card: box('.jm-card'), text: document.querySelector('.jm-card').textContent, folds: document.querySelectorAll('.jm-folds i').length });
    sessionStorage.setItem('seen', JSON.stringify(seen));
    requestAnimationFrame(step);
  };
  step();
});
const seen = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('seen') ?? '[]'));
const inside = (b, v) => b && b[0] >= -1 && b[1] >= -1 && b[2] <= v.width + 1 && b[3] <= v.height + 1;
const next = () => page.locator('.complete [data-x="next"]').click();

try {
  await finish(1);
  await record();
  await next();
  await page.waitForURL(/level=2/, { timeout: 30000 });
  let s = await seen();
  check('Level 1 to 2: stamp, walk, arrive', JSON.stringify(s.map((x) => x.p)) === '["stamp","travel","arrive"]', JSON.stringify(s.map((x) => x.p)));
  check('The card names the next level', /Level 2 · The Forest Gate/.test(s.at(-1).text), s.at(-1).text);
  await page.waitForFunction(() => window.__timefold?.state() === 'playing', null, { timeout: 90000 });
  check('Level 2 starts by itself', (await tf('level()')) === 'proto-forest-gate');

  for (const [name, size] of [['phone', { width: 800, height: 360 }], ['desktop', { width: 1280, height: 720 }]]) {
    await finish(at(5) - 1, { size });
    await record();
    await next();
    await until(async () => (await tf('journey()')) === 'unfold', 20000, 30);
    await sleep(900);
    await shot(`journey-${name}-unfold`);
    await until(async () => (await tf('journey()')) === 'arrive', 20000, 30);
    await sleep(500);
    await shot(`journey-${name}-arrive`);
    s = await seen();
    check(`Level 4 to 5 (${name}): the next chapter unfolds before the hero arrives`, JSON.stringify(s.map((x) => x.p)) === '["stamp","travel","unfold","arrive"]' && s[2].folds > 1 && /Chapter 2/.test(s[2].text), JSON.stringify(s.map((x) => [x.p, x.folds])));
    check(`The hero and the card are inside the screen (${name})`, s.every((x) => inside(x.token, size)) && inside(s.at(-1).card, size), JSON.stringify(s.map((x) => [x.p, x.token, x.card])));
  }

  await finish(at(5) - 1);
  await record();
  await next();
  await until(async () => (await tf('journey()')) !== null, 10000, 30);
  await page.locator('.journey').click();
  await sleep(300);
  s = await seen();
  check('A tap skips to the arrival', (await tf('journey()').catch(() => 'arrive')) === 'arrive' && !s.some((x) => x.p === 'unfold'), JSON.stringify(s.map((x) => x.p)));
  await page.locator('.journey').click({ timeout: 2000 }).catch(() => {});
  await page.waitForURL(new RegExp(`level=${at(5)}`), { timeout: 30000 });
  check('A second tap goes on', true);

  await finish(1, { calm: true });
  await record();
  await next();
  await page.waitForURL(/level=2/, { timeout: 30000 });
  s = await seen();
  check('Reduced motion: no walk, straight to the arrival', JSON.stringify(s.map((x) => x.p)) === '["arrive"]', JSON.stringify(s.map((x) => x.p)));
} catch (e) {
  check('Journey test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
