// End-to-end test of Enemy Milestone 3 in headless Chromium: the Stillwater Guardian
// and the Time Spear at the end of Level 6.
//  - desktop (keyboard): reaching the shrine finds the spear and wakes the guardian,
//    the goal does not complete the level while the spear is sealed, all three phases
//    are fought with real key presses (F, T, Space, arrows), E takes the spear and the
//    level completes and is saved,
//  - a save made after the win resumes with the spear free,
//  - phone (touch): the readout fits the screen, and the hand button takes the spear.
// Usage: npm run build && npm run smoke:guardian  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4188;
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
/** The guardian stands at the end of the level's road. */
let FAR = 0;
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
async function open(mode = 'play') {
  await page.goto(`${BASE}?level=${at(6)}&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
  await tf(`start('${mode}')`);
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  await page.locator('.lore-card').click({ timeout: 3000 }).catch(() => {});
}
/**
 * The keyboard player. It lives inside the page and presses real keys (keydown/keyup on
 * the window) once per drawn frame: this renderer is slow, and a round trip through
 * Playwright for every decision would react several game-seconds late.
 */
const startBot = () => page.evaluate(() => {
  const T = window.__timefold;
  const down = new Set();
  const key = (code, on) => {
    if (on === down.has(code)) return;
    if (on) down.add(code); else down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  };
  const bot = { seen: {}, shifts: 0, on: true };
  window.__bot = bot;
  let tick = 0;
  const step = () => {
    tick++;
    const c = T.combat();
    const g = c.guardian;
    if (!bot.on || g.spear === 'free' || T.state() !== 'playing') { for (const k of [...down]) key(k, false); return; }
    if (g.state !== 'asleep' && c.guardianHud) bot.seen[g.phase] ??= c.guardianHud;
    const p = T.player();
    const d = g.x - p.x;
    const era = T.era();
    const wave = g.waves.some((w) => w.era === era && Math.abs(w.x - p.x) < 2.4);
    let go = 0, hit = false, shift = false;
    if (g.state === 'asleep') go = 1;
    else if (g.state === 'windup' && g.attack !== 'wave' && Math.abs(d) < 3.4) go = p.x < 86.5 + T.roadLength() ? 1 : p.x > 98.4 + T.roadLength() ? -1 : -Math.sign(d);
    else if (g.state === 'open' && !wave) {
      if (g.warded) shift = tick % 2 === 0;
      else if (Math.abs(d) > 1.3) go = Math.sign(d);
      else hit = tick % 2 === 0;
    }
    if (shift && !down.has('KeyT')) bot.shifts++;
    key('ArrowRight', go > 0); key('ArrowLeft', go < 0);
    key('KeyT', shift); key('KeyF', hit); key('Space', wave && (p.grounded || down.has('Space')));
    requestAnimationFrame(step);
  };
  step();
});

try {
  // ------------------------------------------------------------- desktop, keyboard
  await open();
  FAR = await tf('roadLength()');
  let g = await G();
  check('Level 6 has a sleeping guardian and a sealed Time Spear', g?.state === 'asleep' && g.spear === 'sealed', JSON.stringify(g));
  await tf(`teleport(${83.6 + FAR}, 1)`); // waystone
  await sleep(900);
  await tf(`teleport(${91.2 + FAR}, 1)`);
  const woke = await until(async () => { const s = (await G()).state; return s !== 'asleep' ? s : null; }, 20000);
  check('Reaching the shrine finds the spear', Boolean(woke), woke);
  await shot('guardian-01-spear-found');
  const p1 = await until(async () => { const s = await tf('combat()'); return s.guardianHud && s.guardian.state === 'approach' ? s : null; }, 40000);
  check('The guardian wakes; the readout names it and its phase', /Stillwater Guardian/.test(p1?.guardianHud ?? '') && /Phase 1\/3/.test(p1.guardianHud), p1?.guardianHud);
  await tf(`teleport(${95 + FAR}, 1.1)`);
  await sleep(700);
  check('Standing at the goal does not complete the level while the spear is sealed', (await tf('state()')) === 'playing' && !(await page.locator('.interact-prompt').isVisible()));
  await startBot();
  const start = Date.now();
  const shots = new Set();
  g = await until(async () => {
    const n = await G();
    const key = `${n.phase + 1}-${n.state}`;
    if (SHOTS && !shots.has(key) && ['windup', 'open', 'strike'].includes(n.state)) { shots.add(key); await shot(`guardian-02-phase${key}`); }
    return n.spear === 'free' ? n : null;
  }, SHOTS ? 400000 : 150000);
  const bot = await page.evaluate(() => window.__bot);
  const c = await tf('combat()');
  check('All three phases are fought and shown', Object.keys(bot.seen).length === 3, Object.values(bot.seen).join(' / '));
  check('Real key presses defeat the guardian; the Time Spear is free', c.guardian.spear === 'free', `falls ${c.guardian.falls}, swings ${c.swings}, shifts ${bot.shifts}, hp ${c.hp}, ${Math.round((Date.now() - start) / 1000)} s`);
  check('The readout is gone after the fight', (await tf('combat()')).guardianHud === '');
  await tf(`teleport(${83.6 + FAR}, 1)`);
  await sleep(600);
  check('The level is still open: the win alone does not finish it', (await tf('state()')) === 'playing');

  // ------------------------------------------------------------- resume after the win
  await open('resume');
  g = await G();
  check('Resuming after the win keeps the spear free', g.spear === 'free' && g.state === 'fallen', JSON.stringify(await tf('progress()')));
  await tf(`teleport(${94.6 + FAR}, 1.1)`);
  const prompt = await until(async () => { const l = page.locator('.interact-prompt'); return (await l.isVisible()) ? l.innerText() : null; }, 20000);
  check('The prompt offers the spear', /Take the Time Spear/.test(prompt ?? ''), prompt);
  await sleep(1200);
  await shot('guardian-03-spear-free');
  await press('KeyE', 300);
  await sleep(400);
  await shot('guardian-04-spear-taken');
  const done = await until(async () => (await tf('state()')) === 'complete', 60000);
  check('Taking the Time Spear completes the level', Boolean(done));
  check('Level 6 is saved as completed', (await tf('progress()')).completed.includes(at(6)));
  check('The results speak of the spear', /Chronari planted one/.test(await page.locator('.complete').innerText()));
  await shot('guardian-05-complete');
  await page.close();

  // ------------------------------------------------------------- phone, touch
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  page = await ctx.newPage();
  watch(page);
  await open();
  await tf(`teleport(${91.4 + FAR}, 1)`);
  const hud = await until(async () => ((await tf('combat()')).guardianHud ? page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null; };
    return { w: innerWidth, h: innerHeight, gd: r('.hud-guardian'), vit: r('.hud-vitality'), core: r('.hud-core'), hint: r('.hint:not(.hidden)'), hintText: document.querySelector('.hint')?.textContent };
  }) : null), 60000);
  const hits = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  check('Phone: the readout is on screen and touches no other panel', hud && hud.gd.l >= 0 && hud.gd.r <= hud.w && ![hud.vit, hud.core, hud.hint].some((o) => hits(hud.gd, o)), JSON.stringify(hud));
  const words = await until(async () => { const t = await page.locator('.hint').textContent(); return /core opens gold/.test(t) ? t : null; }, 30000);
  check('Phone: the hint speaks of buttons, not keys', /blade button/.test(words ?? '') && !/\([A-Z]\)/.test(words), words);
  await until(async () => (await G()).state === 'windup', 40000);
  await shot('guardian-06-phone');
} catch (e) {
  check('Guardian test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
