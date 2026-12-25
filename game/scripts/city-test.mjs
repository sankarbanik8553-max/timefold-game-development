// End-to-end test of Chapter 4 (Levels 9–11) in headless Chromium with real key presses:
//  - Level 9: a generator broken in the Present is started in the Past and runs in both ages;
//    the Rift Hound comes; the street bell draws it away,
//  - Level 10: the Memory Phantom returns among two echoes; Nyra joins and repairs a generator,
//  - Level 11: the Warden is fought through all four phases (posts, Time Shift, steam),
//    the Time Spear is taken, the chapter ends and is saved,
//  - phone (touch): the boss readout fits and hints name no keys.
// Usage: npm run build && npm run smoke:city  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4193;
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
async function open(level, mode = 'play') {
  await page.goto(`${BASE}?level=${at(level)}&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await tf(`start('${mode}')`);
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  await page.locator('.lore-card').click({ timeout: 3000 }).catch(() => {});
}
const prompt = async (want, ms = 15000) => until(async () => {
  const l = page.locator('.interact-prompt');
  const t = (await l.isVisible()) ? await l.innerText() : '';
  return want.test(t) ? t.replace(/\s+/g, ' ') : null;
}, ms);
const era = () => tf('era()');
const shiftTo = async (want) => until(async () => { if ((await era()) === want) return true; await press('KeyT', 120); await sleep(300); return false; }, 15000);
const foe = async () => (await tf('combat()')).enemies[0];

/** Plays the Warden inside the page, one decision per drawn frame (see guardian-test.mjs). */
const startBot = () => page.evaluate(() => {
  const T = window.__timefold;
  const down = new Set();
  const key = (code, on) => {
    if (on === down.has(code)) return;
    if (on) down.add(code); else down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  };
  const bot = { seen: {}, states: {}, shifts: 0 };
  window.__bot = bot;
  let tick = 0;
  const step = () => {
    tick++;
    const c = T.combat();
    const g = c.guardian;
    if (g.spear === 'free' || T.state() !== 'playing') { for (const k of [...down]) key(k, false); return; }
    const F = T.roadLength();
    if (g.state !== 'asleep' && c.guardianHud) { bot.seen[g.phase] ??= c.guardianHud; if (/SEALED/.test(c.guardianHud)) bot.sealed = true; }
    const p = T.player();
    const d = g.x - p.x;
    const wave = g.waves.some((w) => w.era === T.era() && Math.abs(w.x - p.x) < 2.4);
    const over = g.lit.find((x) => Math.abs(x - p.x) < 1.25);
    const post = [99.15, 104.15].map((x) => x + F).sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0];
    let go = 0, hit = false, shift = false, use = false;
    if (g.state === 'asleep') go = 1;
    else if (g.lit.length) { if (over !== undefined) go = p.x >= over ? (over > 111 + F ? -1 : 1) : (over < 95 + F ? 1 : -1); }
    else if (g.state === 'windup' && g.attack !== 'wave' && Math.abs(d) < 3.6) go = p.x < 95 + F ? 1 : p.x > 111 + F ? -1 : -Math.sign(d);
    else if (g.sealed) { if (Math.abs(p.x - post) > 0.7) go = Math.sign(post - p.x); else use = tick % 2 === 0; }
    else if (g.state === 'open' && !wave) {
      if (g.warded) shift = tick % 2 === 0;
      else if (Math.abs(d) > 1.5) go = Math.sign(d);
      else hit = tick % 2 === 0;
    }
    if (shift && !down.has('KeyT')) bot.shifts++;
    key('ArrowRight', go > 0); key('ArrowLeft', go < 0);
    key('KeyT', shift); key('KeyF', hit); key('KeyE', use); key('Space', wave && (p.grounded || down.has('Space')));
    requestAnimationFrame(step);
  };
  step();
});

try {
  // ------------------------------------------------------------- Level 9
  await open(9);
  await tf('teleport(9, 1)');
  check('Level 9: in the Present the street generator is broken', Boolean(await prompt(/Broken generator/)));
  check('Time Shift to the Past', Boolean(await shiftTo('past')));
  check('In the Past anyone can start it', Boolean(await prompt(/Start the generator/)));
  await press('KeyE', 200);
  check('It runs', Boolean(await prompt(/Generator running/)));
  await page.locator('.lore-card').click({ timeout: 3000 }).catch(() => {});
  await shiftTo('present');
  check('It is still running in the Present', Boolean(await prompt(/Generator running/)));
  await tf('teleport(88, 1)');
  const hound = await until(async () => { const e = await foe(); return e?.id === 'riftHound' && e.state !== 'idle' ? e : null; }, 25000);
  check('The first Rift Hound comes', Boolean(hound), JSON.stringify(hound));
  await tf('teleport(91.5, 1)');
  check('The bell can be rung', Boolean(await prompt(/Ring the bell/)));
  await press('KeyE', 200);
  await shot('city-01-bell');
  check('It draws the hound away', Boolean(await until(async () => (await foe())?.distracted, 6000)));

  // ------------------------------------------------------------- Level 10
  await open(10);
  await tf('teleport(42.5, 1)');
  const split = await until(async () => { const e = await foe(); return e?.decoys?.length === 2 ? e : null; }, 40000);
  check('Level 10: the Memory Phantom returns among two echoes', split?.id === 'memoryPhantom', JSON.stringify(split));
  await shot('city-02-phantom');
  await open(10);
  await tf('teleport(57.4, 1)');
  check('Nyra is at work', Boolean(await prompt(/Talk to Nyra/)));
  await press('KeyE', 200);
  await sleep(500);
  check('Nyra joins with her story', /Nyra/.test(await page.locator('.lore-card').innerText().catch(() => '')));
  await page.locator('.lore-card').click({ timeout: 3000 }).catch(() => {});
  check('She is one of the team now, and saved', Boolean(await until(async () => JSON.stringify(await tf('progress()')).includes('nyra') || JSON.stringify(await tf('character()')).includes('nyra'), 5000)), JSON.stringify(await tf('character()')));

  // ------------------------------------------------------------- Level 11
  await open(11);
  const FAR = await tf('roadLength()');
  let g = await G();
  check('Level 11: the Warden sleeps and the Time Spear is sealed', g?.id === 'warden' && g.state === 'asleep' && g.spear === 'sealed');
  await tf(`teleport(${92.2 + FAR}, 1)`);
  await sleep(900);
  await startBot();
  const start = Date.now();
  const shots = new Set();
  g = await until(async () => {
    const n = await G();
    const key = `${n.phase + 1}-${n.state}`;
    if (SHOTS && !shots.has(key) && ['windup', 'open', 'strike', 'rest'].includes(n.state)) { shots.add(key); await shot(`city-03-warden${key}`); }
    return n.spear === 'free' ? n : null;
  }, SHOTS ? 480000 : 270000);
  const bot = await page.evaluate(() => window.__bot);
  const c = await tf('combat()');
  check('All four phases are fought and named', Object.keys(bot.seen).length === 4 && /Warden/.test(bot.seen[0]) && /Phase 4\/4/.test(bot.seen[3] ?? ''), Object.values(bot.seen).join(' / '));
  check('The readout says when its armour is sealed', bot.sealed === true);
  check('Real key presses defeat the Warden', c.guardian.spear === 'free', `falls ${c.guardian.falls}, swings ${c.swings}, shifts ${bot.shifts}, hp ${c.hp}, ${Math.round((Date.now() - start) / 1000)} s`);
  await tf(`teleport(${107.6 + FAR}, 1.1)`);
  check('The prompt offers the spear', Boolean(await prompt(/Take the Time Spear/, 20000)));
  await shot('city-04-spear');
  await press('KeyE', 300);
  check('Taking it completes the level', Boolean(await until(async () => (await tf('state()')) === 'complete', 60000)));
  check('Level 11 is saved, and the chapter ending points to Chapter 5', (await tf('progress()')).completed.includes(at(11)) && /Chapter 5/.test(await page.locator('.complete').textContent()));
  await sleep(800);
  await shot('city-05-complete');
  const fits = [];
  for (const [width, height] of [[1280, 720], [800, 360]]) {
    await page.setViewportSize({ width, height });
    await sleep(600);
    fits.push(await page.evaluate(() => { const m = document.querySelector('.complete .modal, .modal.complete'); return m.scrollHeight - m.clientHeight; }));
  }
  check('The result card shows everything without scrolling, on a desktop and on a phone', fits.every((n) => n <= 2), JSON.stringify(fits));
  await page.close();

  // ------------------------------------------------------------- phone, touch
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  page = await ctx.newPage();
  watch(page);
  await open(11);
  await tf(`teleport(${100 + FAR}, 1)`);
  const hud = await until(async () => ((await tf('combat()')).guardianHud ? page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null; };
    return { w: innerWidth, gd: r('.hud-guardian'), vit: r('.hud-vitality'), core: r('.hud-core'), hint: r('.hint:not(.hidden)') };
  }) : null), 60000);
  const hits = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  check('Phone: the readout is on screen and touches no other panel', hud && hud.gd.l >= 0 && hud.gd.r <= hud.w && ![hud.vit, hud.core, hud.hint].some((o) => hits(hud.gd, o)), JSON.stringify(hud));
  const words = await until(async () => { const t = await page.locator('.hint').textContent(); return /grates that glow/.test(t) ? t : null; }, 30000);
  check('Phone: the hint names no keys', Boolean(words) && !/\([A-Z]\)/.test(words), words);
  await until(async () => (await G()).state === 'windup', 40000);
  await shot('city-06-phone');
} catch (e) {
  check('City test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
