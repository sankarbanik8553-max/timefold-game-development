// End-to-end test of the Milestone 3 character system in the Waystone Trials
// (?level=trials): recruitment, character select at waystones, the 3-switch
// limit with a free return to Aaron, and each companion's ability route —
// Aerin's vine bridge, Kael's temporal field, Nyra's generator — played with
// simulated keyboard input in headless Chromium. Fails on any page error.
//
// Usage: npm run build && npm run smoke:trials  [-- --shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4183;
const QUALITY = (process.argv.find((a) => a.startsWith('--quality=')) ?? '--quality=low').split('=')[1];
const BASE = `http://localhost:${PORT}/`;
const URL = `${BASE}?level=trials&quality=${QUALITY}&noadapt`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });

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
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const pos = () => tf('player()');
const who = () => tf('character()');
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
const diag = async () => {
  const p = await pos();
  return `era=${await tf('era()')} x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} grounded=${p.grounded} ${JSON.stringify(await who())} toasts=${await toasts()}`;
};
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };

async function settle() {
  for (let i = 0; i < 60; i++) {
    if ((await pos()).grounded) return;
    await sleep(50);
  }
}

async function holdUntil(key, cond, timeoutMs = 15000, jumpEveryMs = 0) {
  await page.keyboard.down(key);
  const start = Date.now();
  let lastJump = 0;
  try {
    while (Date.now() - start < timeoutMs) {
      const p = await pos();
      if (cond(p)) return true;
      if (jumpEveryMs && Date.now() - lastJump > jumpEveryMs) {
        lastJump = Date.now();
        await page.keyboard.down('Space');
        await sleep(380);
        await page.keyboard.up('Space');
      }
      await sleep(40);
    }
    return false;
  } finally {
    await page.keyboard.up(key);
  }
}

async function approach(x, tol = 0.6) {
  for (let i = 0; i < 6; i++) {
    const p = await pos();
    if (Math.abs(p.x - x) < tol) return true;
    const right = p.x < x;
    await holdUntil(right ? 'KeyD' : 'KeyA', (q) => (right ? q.x > x - 0.3 : q.x < x + 0.3), 6000);
    await settle();
  }
  return Math.abs((await pos()).x - x) < tol;
}

async function openSelect() {
  await page.keyboard.press('KeyC');
  await page.waitForSelector('.char-card', { timeout: 5000 });
  await sleep(250);
}
const selectMsg = () => page.evaluate(() => document.querySelector('.char-msg')?.textContent ?? '');
const selectOpen = () => page.evaluate(() => !!document.querySelector('.char-card') && !document.querySelector('.char-card')?.closest('.hidden'));

try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  check('Trials boot to their own menu', (await tf('level()')) === 'preview-waystone-trials');
  const startBtn = page.getByRole('button', { name: 'Start the Trials' });
  check('Menu offers "Start the Trials" (no Continue in a preview)', await startBtn.isVisible()
    && !(await page.locator('[data-m="continue"]').isVisible()));
  await sleep(800);
  await shot('m3-01-trials-menu');
  await startBtn.click();
  await sleep(600);
  check('Trials start as Aaron with 3 switches', (await who()).active === 'aaron' && (await who()).switchesLeft === 3, JSON.stringify(await who()));
  await settle();

  // --- Recruit Aerin
  await approach(6.5);
  await page.keyboard.press('KeyE');
  await sleep(500);
  check('Talking to Aerin recruits her (lent for the session)', (await who()).unlocked.includes('aerin'), await diag());
  await shot('m3-02-aerin-joins');

  // --- Switching is refused away from a waystone
  await approach(8.5);
  await openSelect();
  await page.keyboard.press('Digit2');
  await sleep(300);
  const refusedMsg = await selectMsg();
  check('Switching away from a waystone is refused', (await who()).active === 'aaron' && /waystone/i.test(refusedMsg), refusedMsg);
  await page.keyboard.press('Escape');
  await sleep(300);
  check('Character select closes (Esc)', !(await selectOpen()) && (await tf('state()')) === 'playing');

  // --- Switch to Aerin at the grove waystone
  await approach(11);
  await sleep(300);
  check('Grove waystone reached', (await who()).atWaystone, await diag());
  await openSelect();
  await shot('m3-03-character-select');
  const lockedCards = await page.locator('.char-card.locked').count();
  check('Kael and Nyra still shown as locked', lockedCards === 2, `locked=${lockedCards}`);
  await page.keyboard.press('Digit3');
  await sleep(250);
  check('A locked character cannot be selected', (await who()).active === 'aaron', await selectMsg());
  await page.keyboard.press('Digit2');
  await sleep(500);
  check('Switched to Aerin (2 switches left)', (await who()).active === 'aerin' && (await who()).switchesLeft === 2, await diag());
  const hudName = await page.evaluate(() => document.querySelector('.hud-name')?.textContent ?? '');
  check('HUD shows Aerin', hudName.includes('Aerin'), hudName);

  // --- Only Aaron can Time Shift
  await page.keyboard.press('KeyT');
  await sleep(300);
  check('Time Shift refused for Aerin (only Aaron carries the Time Core)', (await tf('era()')) === 'present' && /Time Core/.test(await toasts()), await toasts());

  // --- Aerin grows the vine bridge
  await approach(19.2);
  await page.keyboard.press('KeyQ');
  await sleep(1300);
  check('Aerin grows the vine bridge (Q)', (await tf('mech()')).used.includes('seed-bridge'), JSON.stringify((await tf('mech()')).used));
  await shot('m3-04-aerin-vine-bridge');
  const crossed = await holdUntil('KeyD', (p) => p.x > 28.5, 16000);
  await settle();
  check('Walked across the vine bridge in the Present', crossed && (await pos()).y > 0.5 && (await tf('era()')) === 'present', await diag());

  // --- Kael
  await approach(31);
  await page.keyboard.press('KeyE');
  await sleep(500);
  check('Kael recruited', (await who()).unlocked.includes('kael'), await diag());
  await approach(35);
  await sleep(300);
  await openSelect();
  await page.keyboard.press('Digit3');
  await sleep(500);
  check('Switched to Kael (1 switch left)', (await who()).active === 'kael' && (await who()).switchesLeft === 1, await diag());

  let riftOk = false;
  for (let attempt = 0; attempt < 3 && !riftOk; attempt++) {
    await approach(39.2, 0.5);
    for (let i = 0; i < 40 && (await who()).field !== 'ready'; i++) await sleep(150);
    await page.keyboard.press('KeyQ');
    await sleep(300);
    if (attempt === 0) check('Kael opens his temporal field (Q)', (await who()).field === 'active', await diag());
    if (attempt === 0) await shot('m3-05-kael-temporal-field');
    // inside the field the causeway holds: Kael simply walks across
    riftOk = await holdUntil('KeyD', (q) => q.x > 54 || q.y < -2, 20000) && (await pos()).y > 0.5;
    if (!riftOk) await sleep(1500); // fell: the Time Core pulls Kael back to the rift waystone
    if (process.env.TRIALS_DEBUG) console.log(`  rift attempt ${attempt}: ${riftOk} fps=${await tf('fps()')} ${await diag()}`);
  }
  check('Kael crosses the temporal rift in the Present', riftOk && (await tf('era()')) === 'present', await diag());
  await settle();

  // --- Nyra
  await approach(63.5);
  await page.keyboard.press('KeyE');
  await sleep(500);
  check('Nyra recruited', (await who()).unlocked.includes('nyra'), await diag());
  await approach(66);
  await sleep(300);
  await openSelect();
  await page.keyboard.press('Digit4');
  await sleep(500);
  check('Switched to Nyra (0 switches left)', (await who()).active === 'nyra' && (await who()).switchesLeft === 0, await diag());
  await approach(73.5);
  await page.keyboard.press('KeyQ');
  await sleep(1500);
  check('Nyra repairs the generator and the gate opens', (await tf('mech()')).doors['works-gate'] === true, JSON.stringify(await tf('mech()')));
  await shot('m3-06-nyra-generator');
  await holdUntil('KeyD', (p) => p.x > 84.5, 16000);
  await settle();
  await sleep(300);

  // --- Out of switches: companions refused, Aaron is always free
  await openSelect();
  await page.keyboard.press('Digit3');
  await sleep(300);
  const noneLeft = await selectMsg();
  check('Fourth switch refused (max 3 per level)', (await who()).active === 'nyra' && /No switches left/.test(noneLeft), noneLeft);
  await page.keyboard.press('Digit1');
  await sleep(500);
  check('Returning to Aaron is free', (await who()).active === 'aaron' && (await who()).switchesLeft === 0, await diag());

  // --- Finish
  await holdUntil('KeyD', (p) => p.x > 91.5, 16000);
  await sleep(900);
  check('Trials complete screen shown', (await tf('state()')) === 'complete'
    && (await page.evaluate(() => document.querySelector('.complete h2')?.textContent)) === 'Trials Complete', await diag());
  await shot('m3-07-trials-complete');

  // --- Nothing was saved: the campaign has no checkpoint to continue from
  await page.goto(`${BASE}?side&quality=${QUALITY}&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  await sleep(400);
  const contDisabled = await page.locator('[data-m="continue"]').isDisabled();
  check('Trials left the campaign save untouched (no Continue)', contDisabled);
  check('Campaign menu links to the Trials', await page.getByRole('button', { name: /Waystone Trials/ }).isVisible());
} catch (e) {
  check('Trials test ran without exceptions', false, String(e));
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
