// End-to-end test of the Milestone 4 campaign flow in headless Chromium:
// New Game → Level 1 without the Time Core → the altar → a real Time Shift
// past the rockfall → level complete (saved) → Next Level loads Level 2 →
// reload → Continue resumes Level 2 → Chapters lists all 8 chapters with only
// Chapter 1 playable. Fails on any page error.
//
// Teleports are used only to skip walking already covered by the headless
// traversal tests (tests/wakingGrove.test.ts plays every step of Level 1).
//
// Usage: npm run build && npm run smoke:campaign  [-- --shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4184;
const QUALITY = (process.argv.find((a) => a.startsWith('--quality=')) ?? '--quality=low').split('=')[1];
const BASE = `http://localhost:${PORT}/`;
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
const prog = () => tf('progress()');
const toasts = () => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
const waitState = (s, timeout = 60000) => page.waitForFunction((st) => window.__timefold?.state() === st, s, { timeout });

async function settle() {
  for (let i = 0; i < 60; i++) {
    if ((await pos()).grounded) return;
    await sleep(50);
  }
}
async function holdUntil(key, cond, timeoutMs = 8000) {
  await page.keyboard.down(key);
  const start = Date.now();
  try {
    while (Date.now() - start < timeoutMs) {
      if (cond(await pos())) return true;
      await sleep(40);
    }
    return false;
  } finally {
    await page.keyboard.up(key);
  }
}
async function press(key, ms = 120) {
  await page.keyboard.down(key);
  await sleep(ms);
  await page.keyboard.up(key);
}

try {
  // --- A fresh profile: nothing to continue, Level 1 is the only unlocked level
  await page.goto(`${BASE}?side&quality=${QUALITY}&noadapt`);
  await waitState('menu');
  await sleep(500);
  check('Fresh save: Continue is disabled', await page.locator('[data-m="continue"]').isDisabled());
  await page.getByRole('button', { name: 'Chapters' }).click();
  await sleep(400);
  const cards = await page.evaluate(() => ({
    all: document.querySelectorAll('.lvl-card').length,
    off: document.querySelectorAll('.lvl-card.off').length,
    playable: document.querySelectorAll('button.lvl-card:not(.locked)').length,
    chapters: document.querySelectorAll('.chapter').length,
  }));
  check('Chapters lists 8 chapters and 20 levels; 7 are "in development"', cards.chapters === 8 && cards.all === 20 && cards.off === 7, JSON.stringify(cards));
  check('Only Level 1 is playable on a fresh save', cards.playable === 1);
  await shot('m4-01-chapters-fresh');
  await page.locator('.overlay:not(.hidden) [data-x="close"]').click();

  // --- New Game → Level 1, Aaron has no Time Core yet
  await page.getByRole('button', { name: 'New Game' }).click();
  await waitState('playing', 10000);
  await settle();
  let p = await prog();
  check('New Game starts Level 1 (The Waking Grove)', p.level === 1 && (await tf('level()')) === 'ch1-waking-grove', JSON.stringify(p));
  check('No Time Core before the altar', p.timeCore === false);
  check('HUD shows the Time Core as unavailable', await page.locator('.hud-core.disabled').count() === 1);
  await press('KeyT');
  await sleep(700);
  check('Time Shift is refused without the Core', (await tf('era()')) === 'present' && /nothing to shift time/.test(await toasts()), await toasts());
  await shot('m4-02-level1-start');

  // --- The altar
  await tf('teleport(24.6, 1)');
  await settle();
  await holdUntil('KeyD', (q) => q.x > 25.4, 3000);
  await sleep(300);
  const near = (await tf('mech()')).near;
  check('Altar is in reach with an interact prompt', near === 'time-core' || /Time Core/.test(await page.locator('.interact-prompt').innerText()), `near=${near}`);
  await press('KeyE');
  await sleep(800);
  p = await prog();
  check('Taking the Time Core saves it and awards the badge', p.timeCore && p.achievements.includes('time-core'), JSON.stringify(p));
  check('HUD Time Core is now active', await page.locator('.hud-core.disabled').count() === 0);
  await shot('m4-03-time-core');
  await page.locator('.lore-card').click().catch(() => {});

  // --- A real Time Shift: the rockfall blocks the Present, the Past is clear
  await holdUntil('KeyD', () => false, 1500);
  const blocked = (await pos()).x;
  check('The rockfall blocks the way in the Present', blocked < 30.6, `x=${blocked.toFixed(2)}`);
  await sleep(1300); // Time Core recharge
  await press('KeyT');
  await sleep(900);
  check('Time Shift → Past', (await tf('era()')) === 'past');
  const passed = await holdUntil('KeyD', (q) => q.x > 33, 12000);
  check('In the Past the path past the rockfall is clear', passed, `x=${(await pos()).x.toFixed(2)}`);

  // --- Finish Level 1 (the rest is played in tests/wakingGrove.test.ts)
  await tf(`teleport(${(await tf('goal()')) - 1.4}, 4.6)`);
  await settle();
  await holdUntil('KeyD', () => false, 1200);
  await page.waitForFunction(() => window.__timefold.state() === 'complete', null, { timeout: 8000 }).catch(() => {});
  p = await prog();
  check('Level 1 complete is saved', (await tf('state()')) === 'complete' && p.completed.includes(1), JSON.stringify(p));
  check('Complete screen offers the next level', await page.locator('[data-x="next"]').isVisible()
    && /Level 2/.test(await page.locator('[data-x="next"]').innerText()));
  await shot('m4-04-level1-complete');

  // --- Next Level → Level 2 starts straight away
  await page.locator('[data-x="next"]').click();
  await page.waitForURL(/level=2/, { timeout: 20000 });
  await waitState('playing', 60000);
  await settle();
  p = await prog();
  check('Next Level loads and starts Level 2 (The Forest Gate)', p.level === 2 && (await tf('level()')) === 'proto-forest-gate', JSON.stringify(p));
  check('Level 2 carries the Time Core; Echo Sight is still to learn', p.timeCore && !p.echoUnlocked);
  // reach the first checkpoint so there is something to continue
  // (the meadow's ruin steps are jumped in the smoke test; start just before the chasm waystone)
  await tf('teleport(15.5, 1)');
  await settle();
  await holdUntil('KeyD', (q) => q.x > 20.6, 8000);
  await settle();
  await sleep(300);
  check('Checkpoint in Level 2 saved', (await prog()).checkpointLevel === 'proto-forest-gate' && (await tf('checkpoint()')) === 'cp-chasm', await tf('checkpoint()'));

  // --- Reload the plain URL: Continue resumes Level 2
  await page.goto(`${BASE}?side&quality=${QUALITY}&noadapt`);
  await waitState('menu');
  await sleep(500);
  check('Continue is enabled after progress', !(await page.locator('[data-m="continue"]').isDisabled()));
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL(/level=2/, { timeout: 20000 });
  await waitState('playing', 60000);
  await settle();
  const cp = await tf('checkpoint()');
  check('Continue resumes Level 2 at the saved checkpoint', (await prog()).level === 2 && cp === 'cp-chasm', `checkpoint=${cp}`);

  // --- Chapters reflects the save
  await press('Escape');
  await sleep(400);
  await page.getByRole('button', { name: 'Main Menu' }).click();
  await sleep(400);
  await page.getByRole('button', { name: 'Chapters' }).click();
  await sleep(400);
  const lv = await page.evaluate(() => [...document.querySelectorAll('button.lvl-card')].map((b) => ({
    n: Number(b.dataset.lv), done: b.classList.contains('done'), locked: b.classList.contains('locked'),
  })));
  check('Chapters: Level 1 done, Level 2 open, Levels 3–13 locked', JSON.stringify(lv) === JSON.stringify([
    { n: 1, done: true, locked: false }, { n: 2, done: false, locked: false },
    { n: 3, done: false, locked: true }, { n: 4, done: false, locked: true },
    { n: 5, done: false, locked: true }, { n: 6, done: false, locked: true },
    { n: 7, done: false, locked: true }, { n: 8, done: false, locked: true },
    { n: 9, done: false, locked: true }, { n: 10, done: false, locked: true }, { n: 11, done: false, locked: true },
    { n: 12, done: false, locked: true }, { n: 13, done: false, locked: true },
  ]), JSON.stringify(lv));
  await shot('m4-05-chapters-progress');
  // a locked level explains itself instead of starting
  await page.locator('button.lvl-card[data-lv="4"]').click({ force: true }); // aria-disabled: still tappable, explains why
  await sleep(300);
  check('A locked level does not start', (await tf('state()')) === 'menu'
    && /Complete Level 3|complete Level 3/.test(await page.locator('.chapters-msg').innerText()));
  // Level 1 can be replayed from the level select, keeping the Core
  await page.locator('button.lvl-card[data-lv="1"]').click();
  await page.waitForURL(/level=1/, { timeout: 20000 });
  await waitState('playing', 60000);
  p = await prog();
  check('Replaying Level 1 keeps the Time Core and progress', p.level === 1 && p.timeCore && p.completed.includes(1), JSON.stringify(p));

  // --- Chapter 2 (Milestone 5): the Sunken Ruins load, show Ch.2, and Kael joins in Level 6
  await page.goto(`${BASE}?level=6&quality=${QUALITY}&noadapt`);
  await waitState('menu');
  await tf("start('play')");
  await sleep(400);
  await page.locator('.lore-card').click().catch(() => {});
  check('Level 6 loads (The Stillwater Vault) with the Ch.2 HUD tag', (await tf('level()')) === 'ch2-stillwater-vault'
    && /Ch\.2/.test(await page.locator('.hud-lv').innerText()), await page.locator('.hud-lv').innerText());
  await tf('teleport(41, 1)');
  await sleep(700);
  const prompt = await page.locator('.interact-prompt').innerText();
  check('Kael\'s prompt reads "Talk to Kael" (no stray "Interact")', /Talk to Kael/.test(prompt) && !/Interact/.test(prompt), prompt);
  await press('KeyE');
  await sleep(600);
  const ch = await tf('character()');
  check('Talking to Kael recruits him (saved)', ch.unlocked.includes('kael'), JSON.stringify(ch));
  await shot('m5-02-kael-joins');

  // --- Visual check of Levels 3 and 4 (screenshots only with --shots)
  if (SHOTS) {
    for (const [n, x, y, name] of [[3, 37, 1, 'm4-06-thornwood-aerin'], [4, 66, 1, 'm4-07-heartwood-chamber'], [4, 81.2, 1, 'm4-08-fracture-rift'], [1, 28.8, 1, 'm4-09-rockfall'], [5, 2, 1, 'm5-01-drowned-causeway'], [5, 56, 1, 'm5-03-temporal-chamber'], [6, 66, 1, 'm5-04-vault-lift']]) {
      await page.goto(`${BASE}?side&level=${n}&quality=${QUALITY}&noadapt`);
      await waitState('menu');
      await tf("start('play')");
      await sleep(400);
      await page.locator('.lore-card').click().catch(() => {});
      await tf(`teleport(${x}, ${y})`);
      await sleep(2500);
      await shot(name);
    }
  }
} catch (e) {
  check('Campaign test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
