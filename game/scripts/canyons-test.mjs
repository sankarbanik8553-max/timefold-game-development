// End-to-end test of Chapter 3 (Levels 7–8) in headless Chromium:
//  - Level 7: the prompt reads "Turn the prism"; a real E press bends the beam into its
//    receiver, opens the door and moves the objective; the charged light survives a reload,
//  - Level 7: the open-road fight starts with its banner and the sculpted monsters; without
//    their files the simple bodies are used,
//  - Level 8: prisms and a real Time Shift (T) switch on the light bridge, and it carries Aaron,
//  - Level 8: both lamps open the last door; the goal shows the Chapter 3 ending,
//  - a phone: the hint uses touch wording and the on-screen button turns a prism,
//  - no page errors.
// Teleports only skip walking that tests/crystalCanyons.test.ts plays with real physics.
//
// Usage: npm run build && npm run smoke:canyons  [-- --shots]
import { at as numberOf } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4190;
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
  results.push({ ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return p;
};
let page = watch(await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 }));
const SLOW = SHOTS ? 6 : 1; // detailed frames take longer to draw here, so the game runs slower than the clock
const q = SHOTS ? 'medium' : 'low';

const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const mech = () => tf('mech()');
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
const prompt = () => page.locator('.interact-prompt').innerText();
async function until(fn, timeoutMs = 15000 * SLOW) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const v = await fn();
    if (v) return v;
    await sleep(80);
  }
  return null;
}
async function open(level, mode = 'play') {
  await page.goto(`${BASE}?level=${numberOf(level)}&quality=${q}&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await tf(`start('${mode}')`);
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  await page.locator('.lore-card').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  await page.evaluate(() => document.querySelector('.lore-card')?.click()); // hints wait for the story card
  await sleep(300);
}
async function press(key, ms = 120) {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
  await sleep(350);
}
async function at(x, y = 1) {
  await tf(`teleport(${x}, ${y})`);
  await until(async () => (await tf('player()')).grounded);
  await sleep(200);
}
async function shift(to) {
  for (let i = 0; i < 8 && (await tf('era()')) !== to; i++) {
    await press('KeyT');
    await until(async () => (await tf('era()')) === to, 2500);
  }
  return (await tf('era()')) === to;
}
async function hold(key, cond, ms = 12000) {
  ms *= SLOW;
  await page.keyboard.down(key);
  const ok = await until(async () => cond(await tf('player()')), ms);
  await page.keyboard.up(key);
  return !!ok;
}

try {
  // ------------------------------------------------------------- Level 7
  await open(7);
  check('Level 7 loads with the Ch.3 tag', (await tf('level()')) === 'ch3-prism-road' && /Ch\.3/.test(await page.locator('.hud-lv').innerText()));
  await at(8.4);
  await shot('ch3-01-first-prism');
  check('The prompt reads "Turn the prism"', /Turn the prism/.test(await prompt()), await prompt());
  await press('KeyE');
  let m = await mech();
  check('One E press charges the light and opens the door', m.lights.includes('beam-first') && m.doors['light-door'] === true, JSON.stringify(m.lights));
  check('The objective moves on', m.objective === 1, `objective ${m.objective}`);
  check('The prism is then settled', /Steady light/.test(await prompt()), await prompt());
  await sleep(600);
  await shot('ch3-02-light-door');
  check('Aaron walks through the open door to the waystone', await hold('KeyD', (p) => p.x > 20.2), `checkpoint ${await tf('checkpoint()')}`);
  await until(async () => (await tf('checkpoint()')) === 'cp-gap');

  await open(7, 'resume');
  m = await mech();
  check('After a reload the light is still charged and the door open', m.lights.includes('beam-first') && m.doors['light-door'] && (await tf('checkpoint()')) === 'cp-gap', JSON.stringify(m.lights));

  await at(40);
  await press('KeyE');
  await shot('ch3-03-crystal-wall');
  check('In the Past the crystal wall is gone', (await shift('past')) && await hold('KeyD', (p) => p.x > 49));
  await sleep(500);
  await shot('ch3-04-past');
  await at(52);
  await shift('present');
  await press('KeyE');
  await press('KeyE');
  m = await mech();
  check('The second light goes over the wall and opens its door', m.doors['wall-door'] === true, JSON.stringify(m.lights));

  await at(78);
  const fight = await until(async () => { const c = await tf('combat()'); return c.enemies.length >= 2 ? c : null; }, 40000);
  check('The open-road fight starts: at most two enemies at once', Boolean(fight) && fight.enemies.length <= 2 && /Shadows on the Prism Road/.test(fight.banner), fight ? fight.enemies.map((e) => e.id).join(', ') : 'none');
  await shot('ch3-05-open-road');
  const bodies = () => page.evaluate(() => {
    const out = {};
    window.__timefold.scene().traverse((o) => { if (/^(sh|tc|ew)-(sculpt|body|core)$/.test(o.name)) out[o.name] = o.visible; });
    return out;
  });
  const sculpted = await until(async () => { const b = await bodies(); return b['sh-sculpt'] && b['tc-sculpt'] ? b : null; }, 10000);
  check('The monsters wear their sculpted models; the simple bodies are hidden', Boolean(sculpted) && !sculpted['sh-body'] && !sculpted['tc-body'], JSON.stringify(sculpted));

  // the same fight when the model files cannot be loaded (not watched: the failed requests are the point)
  const main = page;
  page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.route('**/models/enemies/**', (r) => r.abort());
  await open(7);
  await at(78);
  await until(async () => (await tf('combat()')).enemies.length >= 2, 40000);
  const plain = await bodies();
  check('Without the model files the simple bodies are shown and the fight goes on', plain['sh-body'] === true && plain['tc-body'] === true && !('sh-sculpt' in plain), JSON.stringify(plain));
  await page.close();
  page = main;

  // ------------------------------------------------------------- Level 8
  await open(8);
  check('Level 8 loads; no enemy is out before the loading hall', (await tf('level()')) === 'ch3-stillpoint' && (await tf('combat()')).enemies.length === 0);
  await at(6);
  await press('KeyE');
  await at(11.2);
  await press('KeyE');
  m = await mech();
  check('The hanging crystal stops the light in the Present', !m.lights.includes('beam-bridge'));
  await shot('ch3-06-stillpoint');
  await shift('past');
  await until(async () => (await mech()).lights.includes('beam-bridge'));
  check('A Time Shift frees it: the light bridge appears', (await mech()).lights.includes('beam-bridge'));
  await sleep(1200);
  await shot('ch3-07-light-bridge');
  check('The bridge carries Aaron over the gap', await hold('KeyD', (p) => p.x > 25 && p.y > 0.5), JSON.stringify(await tf('player()')));

  await shift('present');
  await at(35.6, 7.2);
  await shot('ch3-08-gallery');
  await press('KeyE');
  await at(37.6);
  await press('KeyE');
  check('The gallery light comes down and opens the door', (await mech()).doors['gallery-door'] === true);

  await at(78);
  await press('KeyE');
  await press('KeyE');
  m = await mech();
  check('One lamp is not enough for the last door', m.lights.includes('beam-present') && m.doors['last-door'] === false);
  await at(72);
  await press('KeyE');
  await at(83);
  await press('KeyE');
  await press('KeyE');
  await shot('ch3-09-two-lamps');
  await shift('past');
  await until(async () => (await mech()).doors['last-door']);
  check('Both lamps open the last door', (await mech()).doors['last-door'] === true);
  await sleep(900);
  await shot('ch3-10-last-door');
  await at((await tf('goal()')) - 3.3); // past the road and its fights (tests/roads.test.ts, smoke:advanced)
  await hold('KeyD', () => false, 1500);
  await until(async () => (await tf('state()')) === 'complete');
  const done = await page.locator('.overlay:not(.hidden)').last().innerText();
  check('Level 8 ends with the Chapter 3 ending', (await tf('state()')) === 'complete' && /End of Chapter 3/i.test(done) && /Abandoned City/.test(done), done.slice(0, 90).replace(/\n/g, ' | '));
  await sleep(600);
  await shot('ch3-11-chapter-ending');
  check('The next level (9, the Abandoned City) is offered', await page.locator('[data-x="next"]').isVisible());
  await page.close();

  // ------------------------------------------------------------- phone
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  page = watch(await ctx.newPage());
  await open(7);
  await at(6.4);
  const hint = await until(async () => { const t = await page.locator('.hint').first().innerText().catch(() => ''); return /prism/.test(t) ? t : null; }, 8000);
  check('Phone: the hint names the on-screen button, not a key', Boolean(hint) && /tap the hand button/i.test(hint) && !/press E/i.test(hint), hint ?? 'no hint');
  await at(9);
  await shot('ch3-12-phone');
  const hand = page.locator('.tbtn-interact');
  await hand.tap();
  await until(async () => (await mech()).lights.includes('beam-first'), 5000);
  check('Phone: tapping the hand button turns the prism', (await mech()).lights.includes('beam-first'));
} catch (e) {
  check('Chapter 3 test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
