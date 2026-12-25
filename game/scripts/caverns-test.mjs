// End-to-end test of Chapter 5 (Levels 12-13) in headless Chromium with real key presses:
//  - Level 12: the cave answers backwards, a false wall opens to Echo Sight, the first Ruby is
//    found and saved once,
//  - Level 13: the Echo Guardian is fought through all four phases (remembered blows, false
//    echoes, Time Shift), the Time Spear is taken, the chapter ends and is saved,
//  - phone (touch): the boss readout fits and hints name no keys.
// Usage: npm run build && npm run smoke:caverns  [-- --shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4197;
const BASE = `http://localhost:${PORT}/`;
const LAST = 21; // the last level in src/levels/campaign.ts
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
  await page.goto(`${BASE}?level=${level}&quality=low&noadapt`);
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

/** Plays the Echo Guardian inside the page, one decision per drawn frame (see guardian-test.mjs). */
const startBot = (from = 94) => page.evaluate((from) => {
  const T = window.__timefold;
  const F = T.roadLength();
  const lo = from + F, hi = from + 18.4 + F;
  const down = new Set();
  const key = (code, on) => {
    if (on === down.has(code)) return;
    if (on) down.add(code); else down.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  };
  const bot = { seen: {}, shifts: 0, songs: 0, steps: 0, recalls: 0, decoys: 0, looked: false };
  window.__bot = bot;
  let tick = 0, was = '', was2 = '';
  const step = () => {
    tick++;
    const c = T.combat();
    const g = c.guardian;
    if (g.spear === 'free' || T.state() !== 'playing') { for (const k of [...down]) key(k, false); return; }
    if (g.state !== 'asleep' && c.guardianHud) bot.seen[g.phase] ??= c.guardianHud;
    bot.decoys = Math.max(bot.decoys, g.decoys.length);
    if (g.attack === 'recall' && g.state === 'strike' && was !== 'strike') bot.recalls++;
    was = g.state;
    const p = T.player();
    const d = g.x - p.x;
    const wave = g.waves.some((w) => w.lane === undefined && w.era === T.era() && Math.abs(w.x - p.x) < 2.4);
    const danger = g.state === 'windup' || g.state === 'strike';
    const under = danger && g.attack === 'recall' && g.marks.some((m) => Math.abs(m - p.x) < 2.1);
    let go = 0, hit = false, shift = false, look = false;
    if (g.state === 'asleep') go = 1;
    else if (under) {
      let to;
      for (let k = 0.2; k < 9 && to === undefined; k += 0.2) to = [p.x - k, p.x + k].find((x) => x > lo - 1 && x < hi - 0.6 && g.marks.every((m) => Math.abs(m - x) > 2.1));
      if (to !== undefined) go = Math.sign(to - p.x);
    } else if (g.state === 'windup' && (g.attack === 'slam' || g.attack === 'tidebreak') && Math.abs(d) < 3.6) go = p.x < lo + 1 ? 1 : p.x > hi - 1.4 ? -1 : -Math.sign(d);
    else if (g.decoys.length && g.state === 'approach') look = tick % 8 < 4 && !bot.looked;
    else if (g.state === 'open' && !wave) {
      if (g.warded) shift = tick % 2 === 0;
      else if (Math.abs(d) > 1.5) go = Math.sign(d);
      else hit = tick % 2 === 0;
    }
    // walls of sound on two paths: step to the quiet one
    const sings = g.attack === 'chorus' && (danger || g.waves.some((w) => w.lane !== undefined));
    if (sings && g.state === 'strike' && was2 !== 'strike') bot.songs++;
    was2 = g.state;
    const lane = p.lane ?? 1, away = sings ? g.quiet - lane : 0;
    if (away && !down.has('ArrowUp') && !down.has('ArrowDown')) bot.steps++;
    key('ArrowUp', away < 0 && tick % 24 < 6); key('ArrowDown', away > 0 && tick % 24 < 6);
    if (look) bot.looked = true;
    if (shift && !down.has('KeyT')) bot.shifts++;
    key('ArrowRight', go > 0); key('ArrowLeft', go < 0);
    key('KeyT', shift); key('KeyF', hit); key('KeyQ', look); key('Space', wave && (p.grounded || down.has('Space')));
    requestAnimationFrame(step);
  };
  step();
}, from);
const player = () => tf('player()');
const rubies = async () => (await tf('progress()')).rubies;

try {
  // ------------------------------------------------------------- Level 12
  await open(12);
  await tf('teleport(12, 1)');
  await prompt(/./);
  const touch = async (x) => { await tf(`teleport(${x}, 1)`); await prompt(/stone|glyph|touch/i); await press('KeyE', 160); await sleep(250); };
  for (const x of [15.6, 8.4, 12]) await touch(x);
  await tf('teleport(17.6, 1)');
  await page.keyboard.down('ArrowRight');
  check('Level 12: answered backwards, the gate opens', Boolean(await until(async () => (await player()).x > 21, 20000)), JSON.stringify(await player()));
  await page.keyboard.up('ArrowRight');
  await shot('caverns-01-gate');

  check('No Ruby yet', (await rubies()) === 0);
  await tf('teleport(47, 1)');
  await page.keyboard.down('ArrowRight');
  check('The first Ruby is found on the road, and counted', Boolean(await until(async () => (await rubies()) === 1, 15000)), String(await rubies()));
  await page.keyboard.up('ArrowRight');
  check('It is announced', /RUBY/i.test(await page.locator('.lore-card').innerText().catch(() => '')));
  await shot('caverns-02-ruby');
  await page.locator('.lore-card').click({ timeout: 3000 }).catch(() => {});

  await tf('teleport(53, 1)');
  await page.keyboard.down('ArrowRight');
  await sleep(2500);
  const stopped = (await player()).x;
  await page.keyboard.up('ArrowRight');
  await shot('caverns-03-wall');
  check('The false wall is solid', stopped < 55.4 && stopped > 54.5, stopped.toFixed(2));
  await press('KeyQ', 160);
  await sleep(600);
  await shot('caverns-04-wall-seen');
  await page.keyboard.down('ArrowRight');
  check('Echo Sight opens it', Boolean(await until(async () => (await player()).x > 58, 15000)));
  await page.keyboard.up('ArrowRight');
  await open(12);
  await tf('teleport(47, 1)');
  await page.keyboard.down('ArrowRight');
  await until(async () => (await player()).x > 50, 15000);
  await page.keyboard.up('ArrowRight');
  check('The same Ruby is never counted twice', (await rubies()) === 1);

  // ------------------------------------------------------------- Level 13
  await open(13);
  const FAR = await tf('roadLength()');
  let g = await G();
  check('Level 13: the echo of the Guardian sleeps and the Time Spear is sealed', g?.id === 'echo-guardian' && g.state === 'asleep' && g.spear === 'sealed');
  await tf(`teleport(${92.2 + FAR}, 1)`);
  await sleep(900);
  await startBot();
  const start = Date.now();
  const shots = new Set();
  g = await until(async () => {
    const n = await G();
    const key = `${n.phase + 1}-${n.state}-${n.attack}`;
    if (SHOTS && !shots.has(key) && ['windup', 'open', 'strike', 'approach'].includes(n.state)) { shots.add(key); await shot(`caverns-05-guardian${key}`); }
    return n.spear === 'free' ? n : null;
  }, SHOTS ? 480000 : 270000);
  const bot = await page.evaluate(() => window.__bot);
  const c = await tf('combat()');
  check('Both phases are fought and named', Object.keys(bot.seen).length === 2 && /Echo of the Guardian/.test(bot.seen[0]) && /Phase 2\/2/.test(bot.seen[1] ?? ''), Object.values(bot.seen).join(' / '));
  check('It struck again where it had struck, and stood among two false echoes', bot.recalls > 0 && bot.decoys === 2, `recalls ${bot.recalls}, decoys ${bot.decoys}`);
  check('Real key presses defeat the echo', c.guardian.spear === 'free', `falls ${c.guardian.falls}, swings ${c.swings}, shifts ${bot.shifts}, hp ${c.hp}, ${Math.round((Date.now() - start) / 1000)} s`);
  await tf(`teleport(${107.6 + FAR}, 1.1)`);
  check('The prompt offers the spear', Boolean(await prompt(/Reach for the spear/, 20000)));
  await shot('caverns-06-spear');
  await press('KeyE', 300);
  check('Taking it completes the level', Boolean(await until(async () => (await tf('state()')) === 'complete', 60000)));
  check('Level 13 is saved, and the chapter ending tells of the Great Fracture', (await tf('progress()')).completed.includes(13) && /Great Fracture/.test(await page.locator('.complete').textContent()));
  await sleep(800);
  await shot('caverns-07-complete');
  const fits = [];
  for (const [width, height] of [[1280, 720], [800, 360]]) {
    await page.setViewportSize({ width, height });
    await sleep(600);
    fits.push(await page.evaluate(() => { const m = document.querySelector('.complete .modal, .modal.complete'); return m.scrollHeight - m.clientHeight; }));
  }
  check('The result card shows everything without scrolling, on a desktop and on a phone', fits.every((n) => n <= 2), JSON.stringify(fits));
  await page.close();

  // ------------------------------------------------------------- Level 19, the real one
  page = await browser.newPage();
  watch(page);
  await open(19);
  const DEEP = await tf('roadLength()');
  g = await G();
  check('Level 19: the real Echo Guardian sleeps beside a sealed spear', g?.id === 'echo-guardian-true' && g.state === 'asleep' && g.spear === 'sealed');
  await tf(`teleport(${87.2 + DEEP}, 9)`);
  await sleep(900);
  await startBot(89);
  const began = Date.now();
  g = await until(async () => { const n = await G(); return n.spear === 'free' ? n : null; }, 330000);
  const b19 = await page.evaluate(() => window.__bot);
  const c19 = await tf('combat()');
  check('Its four phases are fought and named', Object.keys(b19.seen).length === 4 && /Phase 4\/4/.test(b19.seen[3] ?? ''), Object.values(b19.seen).join(' / '));
  check('It sang on two paths and the hero stepped to the quiet one', b19.songs > 0 && b19.steps > 0, `songs ${b19.songs}, steps ${b19.steps}`);
  check('Real key presses defeat the Echo Guardian', c19.guardian.spear === 'free', `falls ${c19.guardian.falls}, hp ${c19.hp}, ${Math.round((Date.now() - began) / 1000)} s`);
  await tf(`teleport(${102.6 + DEEP}, 9.1)`);
  check('The third Time Spear can be taken', Boolean(await prompt(/Take the Time Spear/, 20000)));
  await press('KeyE', 300);
  check('Taking it completes the level', Boolean(await until(async () => (await tf('state()')) === 'complete', 60000)));
  await sleep(800);
  await page.locator('.complete [data-x="go"]').click();
  const card = (words) => until(async () => words.test(await page.locator('.jm-card').textContent({ timeout: 500 }).catch(() => '')), 10000);
  check('The map opens Chapter 6 and leads on to Level 20', Boolean(await card(/Temporal Peaks.*The Ascending Frontier/)));
  await page.close();

  page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(page);
  await open(LAST);
  await tf(`teleport(${await tf('goal()')}, 3)`);
  await until(async () => (await tf('state()')) === 'complete', 30000);
  await sleep(800);
  await page.locator('.complete [data-x="go"]').click();
  check('After the last level that is built the map says honestly that the road is still being built', Boolean(await card(/still being built/)));
  await page.locator('.journey').click({ timeout: 3000 }).catch(() => {});
  await page.locator('.journey').click({ timeout: 1000 }).catch(() => {});
  check('After the last level that is built the menu comes back', Boolean(await until(async () => (await tf('state()')) === 'menu', 20000)));
  await page.close();

  // ------------------------------------------------------------- phone, touch
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  page = await ctx.newPage();
  watch(page);
  await open(13);
  await tf(`teleport(${100 + FAR}, 1)`);
  const hud = await until(async () => ((await tf('combat()')).guardianHud ? page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && b.width ? { l: b.left, r: b.right, t: b.top, b: b.bottom } : null; };
    return { w: innerWidth, gd: r('.hud-guardian'), vit: r('.hud-vitality'), core: r('.hud-core'), hint: r('.hint:not(.hidden)') };
  }) : null), 60000);
  const hits = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  check('Phone: the readout is on screen and touches no other panel', hud && hud.gd.l >= 0 && hud.gd.r <= hud.w && ![hud.vit, hud.core, hud.hint].some((o) => hits(hud.gd, o)), JSON.stringify(hud));
  const words = await until(async () => { const t = await page.locator('.hint').textContent(); return /blows come back/.test(t) ? t : null; }, 30000);
  check('Phone: the hint names no keys', Boolean(words) && !/\([A-Z]\)/.test(words), words);
  await until(async () => (await G()).state === 'windup', 40000);
  await shot('caverns-08-phone');
} catch (e) {
  check('Caverns test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
