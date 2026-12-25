// End-to-end test of the "Characters: Sculpted" setting: serves the production
// build, picks Sculpted in Settings, starts the Waystone Trials and checks the
// rigged GLB characters load, animate and switch, then that Classic box restores
// the procedural models. Fails on any page error.
//
// Usage: npm run build && node scripts/sculpted-test.mjs  [--shots]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4186;
const URL = `http://localhost:${PORT}/?level=trials&quality=low&noadapt`;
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
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { if (/sculpted|GLB|glb/i.test(m.text()) || m.type() === 'error') errors.push(m.text()); } });

const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const pos = () => tf('player()');
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };

/** Visible skinned meshes (sculpted characters) and visible box character bodies in the scene. */
const census = () => page.evaluate(() => {
  const scene = window.__timefold.scene();
  const shown = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };
  let skinned = 0;
  scene.traverse((o) => { if (o.isSkinnedMesh && shown(o)) skinned++; });
  return { skinned };
});

async function holdUntil(key, cond, timeoutMs = 8000) {
  await page.keyboard.down(key);
  const start = Date.now();
  try {
    while (Date.now() - start < timeoutMs * 3) { if (cond(await pos())) return true; await sleep(40); }
    return false;
  } finally { await page.keyboard.up(key); }
}

async function chooseStyle(value, from) {
  await page.locator(`[data-${from}="settings"]`).click();
  await sleep(300);
  await page.locator('select[data-s="characterStyle"]').selectOption(value);
  await sleep(200);
  await page.locator('[data-s="close"]').click();
  await sleep(300);
}

/** The style the Settings panel shows (it is filled in when the panel opens). */
async function readStyle(from) {
  await page.locator(`[data-${from}="settings"]`).click();
  await sleep(300);
  const v = await page.locator('select[data-s="characterStyle"]').inputValue();
  await page.locator('[data-s="close"]').click();
  await sleep(300);
  return v;
}

async function waitSkinned(min, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs * 3) { if ((await census()).skinned >= min) return true; await sleep(250); }
  return false;
}

try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  check('Trials boot to their menu', true);
  const opts = await page.locator('select[data-s="characterStyle"] option').allTextContents();
  check('Settings offer Characters: Sculpted / Classic box', opts.join('|') === 'Sculpted|Classic box', opts.join('|'));
  const def = await readStyle('m');
  check('Sculpted is the default on launch', def === 'sculpted', def);
  await page.getByRole('button', { name: 'Start the Trials' }).click();
  await sleep(600);
  // Aaron plus the waiting recruits (Aerin, Kael, Nyra) all switch to their sculpted models
  check('Sculpted Aaron and recruits load (4 skinned meshes)', await waitSkinned(4), JSON.stringify(await census()));
  await sleep(1500);
  await shot('sculpted-01-trials-start');

  const p0 = await pos();
  const walked = await holdUntil('KeyD', (p) => p.x > p0.x + 2.5);
  check('Sculpted Aaron walks', walked, `x ${p0.x.toFixed(2)} → ${(await pos()).x.toFixed(2)}`);
  await page.keyboard.down('KeyD');
  await sleep(500);
  await shot('sculpted-02-running');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('Space');
  await sleep(250);
  const pj = await pos();
  await shot('sculpted-03-jump');
  await page.keyboard.up('Space');
  check('Sculpted Aaron jumps', pj.y > p0.y + 0.5, `y=${pj.y.toFixed(2)}`);
  await sleep(1200);

  // Using a power: the signature move, over the run, then back to normal
  await page.keyboard.press('KeyT');
  const until = (want) => page.waitForFunction((w) => window.__timefold.casting() === w, want, { timeout: 8000 }).then(() => true, () => false);
  check('Aaron performs his signature move when he shifts time', await until(true));
  await sleep(450);
  await shot('sculpted-05-cast');
  const c0 = await pos();
  const ran = await holdUntil('KeyD', (p) => p.x > c0.x + 1);
  check('He can still move while doing it', ran);
  check('The move ends by itself', await until(false));
  await page.keyboard.press('KeyT').then(() => until(true)).then(() => until(false)); // back to the time he started in

  // Recruit Aerin and switch to her at the grove waystone
  await holdUntil(((await pos()).x < 6.5) ? 'KeyD' : 'KeyA', (p) => Math.abs(p.x - 6.5) < 0.6);
  await sleep(400);
  await page.keyboard.press('KeyE');
  await sleep(500);
  await holdUntil('KeyD', (p) => p.x > 10.7);
  await sleep(500);
  await page.keyboard.press('KeyC');
  await page.waitForSelector('.char-card', { timeout: 5000 });
  await sleep(250);
  await page.keyboard.press('Digit2');
  await sleep(800);
  const active = (await tf('character()')).active;
  check('Switched to sculpted Aerin', active === 'aerin' && await waitSkinned(3), `active=${active} ${JSON.stringify(await census())}`);
  await shot('sculpted-04-aerin');

  // Back to Classic box from the pause menu
  await page.keyboard.press('Escape');
  await sleep(400);
  await chooseStyle('classic', 'p');
  await page.keyboard.press('Escape');
  await sleep(500);
  const c = await census();
  check('Classic box restores the procedural models', c.skinned === 0, JSON.stringify(c));
  const saved = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('timefold');
    r.onsuccess = () => res(true);
    r.onerror = () => res(false);
  }));
  check('Save store still opens', saved);

  // Classic lasts for this session (same tab, e.g. the next level's page load)…
  await page.reload();
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  const kept = await readStyle('m');
  check('Classic is kept for the rest of the session (reload)', kept === 'classic', kept);
  // …but every new launch (app start / new tab: no session yet) shows the sculpted characters first,
  // even though the save on disk still holds the Classic choice
  await page.evaluate(() => sessionStorage.removeItem('timefold:characterStyle'));
  await page.reload();
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  const again = await readStyle('m');
  check('A new launch starts with sculpted characters again', again === 'sculpted', again);
} catch (e) {
  check('Sculpted test ran without exceptions', false, String(e));
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
