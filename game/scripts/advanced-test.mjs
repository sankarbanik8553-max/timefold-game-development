// End-to-end test of the advanced enemies (Enemy Milestone 4) in Level 8, headless Chromium:
//  - the Crystal Stalker appears with its banner, hint and sculpted model; its shell shows, a real
//    strike (F) on it is turned aside, a real Time Shift (T) strips it, and strikes defeat it,
//  - the Chronari Drone hovers, shows its aiming line and fires a bolt; the control post prompt
//    appears, E switches it off, it drops, and strikes defeat it,
//  - both stay cleared after a reload; without the model files the simple bodies are used,
//  - a phone: touch wording, and the on-screen hand button uses the post,
//  - no page errors.
// Fair dodging and running through to the goal are played with real physics in tests/combatM4.test.ts.
//
// Usage: npm run build && npm run smoke:advanced  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4192;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });
const SLOW = SHOTS ? 6 : 1; // detailed frames take longer to draw here, so the game runs slower than the clock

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
/** Everything a part of the test needs, bound to its own page. */
function tools(page) {
  const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
  const sleep = (ms) => page.waitForTimeout(ms);
  const combat = () => tf('combat()');
  const foe = async () => (await combat()).enemies[0];
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
  /** Poll inside the page every frame, so short moments are not missed. */
  const see = (fn, ms = 20000) => page.waitForFunction(fn, null, { timeout: ms * SLOW, polling: 'raf' }).then(() => true, () => false);
  const hint = () => page.locator('.hint').first().innerText().catch(() => '');
  const named = (re) => page.evaluate((src) => {
    const out = {};
    window.__timefold.scene().traverse((o) => { if (new RegExp(src).test(o.name)) out[o.name] = o.visible; });
    return out;
  }, re);
  async function open(mode = 'play') {
    await page.goto(`${BASE}?level=${at(8)}&quality=${SHOTS ? 'medium' : 'low'}&noadapt`);
    await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
    await tf(`start('${mode}')`);
    await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
    await page.locator('.lore-card').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    await page.evaluate(() => document.querySelector('.lore-card')?.click());
    await sleep(300);
  }
  async function at(x) {
    await tf(`teleport(${x}, 1)`);
    await see(() => window.__timefold.player().grounded);
  }
  async function press(key, ms = 120) {
    await page.keyboard.down(key);
    await sleep(ms);
    await page.keyboard.up(key);
  }
  /** Stand beside the enemy, face it with a real key press, and strike. */
  async function strike() {
    await tf('heal()'); // this suite is about how the enemy behaves; surviving it is tested in roads.test.ts
    const e = await foe();
    if (!e || e.state === 'defeated') return;
    await at(e.x - 1.35);
    await press('KeyD', 60);
    await press('KeyF', 90);
    await sleep(250);
  }
  async function strikeDown(limitMs) {
    const end = Date.now() + limitMs * SLOW;
    while (Date.now() < end && (await foe())) await strike();
    return !(await foe());
  }
  return { tf, sleep, combat, foe, shot, see, hint, named, open, at, press, strike, strikeDown };
}
// a small window without pictures: the game then runs close to real time here
const DESK = SHOTS ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 800, height: 450 }, deviceScaleFactor: 1 };

async function stalker() {
  const page = watch(await (await browser.newContext(DESK)).newPage());
  const { tf, sleep, combat, foe, shot, see, hint, named, open, at, press, strike, strikeDown } = tools(page);
  // ------------------------------------------------------------- Crystal Stalker
  await open();
  await at(111);
  check('The Crystal Stalker appears, alone', await see(() => window.__timefold.combat().enemies[0]?.id === 'crystalStalker'), JSON.stringify((await combat()).enemies.map((e) => e.id)));
  check('Its banner and hint show', /The Thing in the Crystal/.test((await combat()).banner) && /crystal shell/i.test(await hint()), await hint());
  check('It wears its sculpted model', await see(() => { let m = false; window.__timefold.scene().traverse((o) => { if (o.name === 'cs-sculpt') m = true; }); return m; }) && (await named('^cs-body$'))['cs-body'] === false);
  check('It raises its crystal shell', await see(() => window.__timefold.combat().enemies[0]?.shielded) && (await named('^cs-shell$'))['cs-shell'] === true);
  await sleep(SHOTS ? 1500 : 250); // let the shell grow for the picture
  await shot('advanced-01-stalker-shell');
  check('Its wind-up shows before the pounce', await see(() => window.__timefold.combat().enemies[0]?.telegraph > 0.5));
  await shot('advanced-02-stalker-windup');
  // strike the shell: health must not change while it is up
  let blocked = false;
  for (let i = 0; i < 6 && !blocked; i++) {
    if (!(await see(() => window.__timefold.combat().enemies[0]?.shielded, 12000))) { await strike(); continue; }
    const hp = (await foe()).hp;
    await strike();
    blocked = /turns your strike aside/.test(await page.locator('body').innerText()) && (await foe())?.hp === hp;
  }
  check('A strike on the shell is turned aside', blocked);
  for (let i = 0; i < 8 && (await tf('era()')) !== 'past'; i++) { await press('KeyT'); await sleep(500 * SLOW); }
  check('A Time Shift to the Past strips the shell', (await tf('era()')) === 'past' && await see(() => window.__timefold.combat().enemies[0]?.shielded === false, 3000));
  await shot('advanced-03-stalker-past');
  check('Strikes defeat it', await strikeDown(40000));
  check('The fight is cleared', await see(() => window.__timefold.combat().encounters[0].state === 'cleared', 5000));
  await at(107.2);
  await see(() => window.__timefold.checkpoint() === 'cp-hall', 5000);
  await sleep(500);
  await open('resume');
  check('After a reload it stays cleared', (await combat()).encounters.find((e) => e.id === 'l8-loading-hall').state === 'cleared');
  await page.close();
}

async function drone() {
  const page = watch(await (await browser.newContext(DESK)).newPage());
  const { tf, sleep, combat, foe, shot, see, hint, named, open, at, press, strike, strikeDown } = tools(page);
  const prompt = page.locator('.interact-prompt');
  await open();
  // ------------------------------------------------------------- Chronari Drone
  await at(127);
  check('The Chronari Drone appears and hovers out of reach', await see(() => { const e = window.__timefold.combat().enemies[0]; return e?.id === 'chronariDrone' && e.hover > 1.5; }));
  check('It aims with a visible line', await see(() => { const e = window.__timefold.combat().enemies[0]; let v = false; window.__timefold.scene().traverse((o) => { if (o.name === 'cd-aim') v = o.visible; }); return v && e?.telegraph > 0.4; }));
  await shot('advanced-04-drone-aim');
  check('It fires a bolt', await see(() => window.__timefold.combat().bolts.length > 0));
  await shot('advanced-05-drone-bolt');
  await at(130.5);
  check('The control post offers to switch it off', await see(() => /Switch the drone off/.test(document.querySelector('.interact-prompt')?.textContent ?? '')), await prompt.innerText());
  await press('KeyE');
  check('E switches it off and it drops to the ground', await see(() => { const e = window.__timefold.combat().enemies[0]; return e?.disabled && e.hover < 0.2; }, 5000), JSON.stringify(await foe()));
  check('The post then recharges', (await combat()).posts[0].ready === false && /recharging/i.test(await prompt.innerText()), await prompt.innerText());
  await shot('advanced-06-drone-off');
  // strike while it is down; when it wakes, keep moving (as a player would) until the post is ready again
  const cleared = async () => (await combat()).encounters.find((e) => e.id === 'l8-loading-dock').state === 'cleared';
  for (let i = 0; i < 5 && !(await cleared()); i++) {
    while ((await foe())?.disabled && (await foe()).state !== 'defeated') await strike();
    for (let k = 0; !(await cleared()) && !(await combat()).posts[0].ready && k < 60; k++) { await at(k % 2 ? 125.5 : 131); await sleep(300); }
    if (await cleared()) break;
    if (!(await foe())) { await at(127); await see(() => window.__timefold.combat().enemies.length > 0); } // it had the better of us: start again
    await at(130.5);
    await press('KeyE');
    await see(() => { const e = window.__timefold.combat().enemies[0]; return !e || (e.disabled && e.hover < 0.2); }, 5000);
  }
  check('Strikes defeat it and the fight is cleared', await see(() => window.__timefold.combat().encounters.find((e) => e.id === 'l8-loading-dock').state === 'cleared', 3000), JSON.stringify((await combat()).encounters));
  await at(123.2);
  await see(() => window.__timefold.checkpoint() === 'cp-dock', 5000);
  await sleep(500);
  await open('resume');
  check('After a reload it stays cleared', await cleared());
  await page.close();
}

async function plainBodies() {
  // ------------------------------------------------------------- without the model files (failed requests are the point)
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const { tf, sleep, combat, foe, shot, see, hint, named, open, at, press, strike, strikeDown } = tools(page);
  await page.route('**/models/enemies/**', (r) => r.abort());
  await open();
  await at(127);
  await see(() => window.__timefold.combat().enemies.length > 0);
  await sleep(500);
  const plain = await named('^cd-(body|sculpt)$');
  check('Without the model file the simple drone is shown', plain['cd-body'] === true && !('cd-sculpt' in plain), JSON.stringify(plain));
  await page.close();
}

async function phone() {
  // ------------------------------------------------------------- phone
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  const page = watch(await ctx.newPage());
  const { tf, sleep, combat, foe, shot, see, hint, named, open, at, press, strike, strikeDown } = tools(page);
  await open();
  await at(127);
  await see(() => window.__timefold.combat().enemies.length > 0);
  const text = await hint();
  check('Phone: the hint names the hand button, not keys', /hand button/i.test(text) && !/\([A-Z]\)/.test(text), text);
  await at(130.5);
  await see(() => window.__timefold.combat().enemies[0]?.state === 'chase');
  await shot('advanced-07-phone');
  await page.locator('.tbtn-interact').tap();
  check('Phone: tapping the hand button switches the drone off', await see(() => window.__timefold.combat().enemies[0]?.disabled, 5000));
}

/** A part that throws is a failed check, and does not stop the others. */
const ONLY = process.argv.find((a) => a.startsWith('--part='))?.slice(7); // --part=Phone runs one part, to retake its pictures
const part = async (name, fn) => (!ONLY || ONLY === name) && fn().catch((e) => check(`${name} ran without exceptions`, false, String(e).split('\n')[0]));
// two pages at a time: more would slow the game down and make its timing unreliable
await Promise.all([part('Crystal Stalker', stalker), part('Chronari Drone', drone)]);
await Promise.all([part('Simple bodies', plainBodies), part('Phone', phone)]);
check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stopServer();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
