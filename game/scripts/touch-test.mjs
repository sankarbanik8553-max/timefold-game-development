// Touch-controls E2E test on an emulated Android phone (Pixel 7, landscape, touch).
// Verifies every on-screen control reaches gameplay and every icon/portrait renders.
//
// Usage: npm run build && npm run smoke:touch   [-- --shots]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4178;
// Level 2 (The Forest Gate): Time Shift and the Echo Gate mural are both touch-tested there.
const URL = `http://localhost:${PORT}/?level=2&quality=low&noadapt`;
const SHOTS = process.argv.includes('--shots');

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
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const center = async (sel) => {
  const r = await page.locator(sel).boundingBox();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__timefold, null, { timeout: 120000 });
  await page.waitForFunction(() => window.__timefold.state() === 'menu', null, { timeout: 60000 });
  await page.evaluate(() => window.__timefold.start('play'));
  await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
  await sleep(1200);

  // Icons: every control must contain an SVG icon (no font glyphs that phones can't draw)
  const icons = await page.evaluate(() =>
    ['ability', 'timeShift', 'jump', 'characterSelect', 'pause'].map((a) => !!document.querySelector(`[data-action="${a}"] svg.ico`)));
  check('Touch buttons use SVG icons', icons.every(Boolean), JSON.stringify(icons));
  // Painted icons (public/ui/icons) load over the SVG fallbacks on the gameplay buttons.
  await page.waitForFunction(() => [...document.querySelectorAll('.touch-controls .pico-img')].every((i) => i.complete), null, { timeout: 15000 }).catch(() => {});
  const paintedIcons = await page.evaluate(() =>
    ['ability', 'timeShift', 'interact', 'jump', 'characterSelect'].map((a) => (document.querySelector(`[data-action="${a}"] .pico-img`)?.naturalWidth ?? 0) > 0));
  check('Touch buttons show painted icons', paintedIcons.every(Boolean), JSON.stringify(paintedIcons));
  check('Fullscreen button uses SVG icon', await page.locator('#fullscreen-btn svg').count() === 1);
  check('HUD portrait is a painted SVG', await page.locator('.hud-portrait svg.portrait-svg').count() === 1);
  // The generated painting sits over the SVG fallback once it loads.
  await page.waitForFunction(() => document.querySelector('.hud-portrait img.portrait-img')?.complete, null, { timeout: 15000 }).catch(() => {});
  check('HUD portrait painting loaded', await page.evaluate(() => (document.querySelector('.hud-portrait img.portrait-img')?.naturalWidth ?? 0) > 0));
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('#fullscreen-btn').getBoundingClientRect();
    const b = document.querySelector('[data-action="characterSelect"]').getBoundingClientRect();
    return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
  });
  check('Fullscreen button does not overlap the top controls', !overlap);
  if (SHOTS) await page.screenshot({ path: 'docs/screenshots/touch-hud.png' });

  // Joystick: drag right and hold → Aaron moves right
  const x0 = (await tf('player()')).x;
  const zone = await page.locator('.touch-stick-zone').boundingBox();
  await page.mouse.move(zone.x + zone.width * 0.35, zone.y + zone.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(zone.x + zone.width * 0.35 + 70, zone.y + zone.height * 0.6, { steps: 5 });
  await sleep(1500);
  await page.mouse.up();
  const x1 = (await tf('player()')).x;
  check('Joystick moves Aaron', x1 > x0 + 1, `x ${x0.toFixed(2)} → ${x1.toFixed(2)}`);
  await sleep(600);

  // Jump button
  const y0 = (await tf('player()')).y;
  const c = await center('[data-action="jump"]');
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  let peak = y0;
  for (let i = 0; i < 10; i++) { await sleep(40); peak = Math.max(peak, (await tf('player()')).y); }
  await page.mouse.up();
  check('Jump button jumps', peak > y0 + 0.5, `peak ${peak.toFixed(2)} from ${y0.toFixed(2)}`);
  await sleep(1200);

  // Quick tap on Time Shift (down+up within one frame must still register)
  await page.tap('[data-action="timeShift"]');
  await sleep(900);
  check('Tap Time Shift button → Past', (await tf('era()')) === 'past');
  await sleep(1200);
  await page.tap('[data-action="timeShift"]');
  await sleep(900);
  check('Tap Time Shift again → Present', (await tf('era()')) === 'present');

  // Characters button opens select with 4 painted portraits, 3 locked
  await page.tap('[data-action="characterSelect"]');
  await sleep(800);
  check('The panel stays open: the same tap does not reach a button beneath it', await page.locator('.char-card').first().isVisible() && (await tf('state()')) !== 'playing', await tf('state()'));
  const portraits = await page.locator('.char-card img.char-hero').count();
  const locks = await page.locator('.char-lock').count();
  check('Characters button opens Character Select', portraits === 4, `${portraits} portraits, ${locks} locks`);
  check('Locked characters show lock icon', locks === 3);
  await page.waitForFunction(() => [...document.querySelectorAll('.char-card img.char-hero, .char-row > img')].every((i) => i.complete), null, { timeout: 15000 }).catch(() => {});
  const painted = await page.evaluate(() => [...document.querySelectorAll('.char-card img.char-hero, .char-row > img')].filter((i) => i.naturalWidth > 0).length);
  check('All 9 hero pictures loaded in Character Select', painted === 9, `${painted} loaded`);
  await page.tap('.char-row[data-hero="orion"]');
  check('A hero of the future says how they join and that they are not playable yet', /Orion.*3 Rubies.*Not playable/.test(await page.locator('.char-msg').innerText()));
  if (SHOTS) await page.screenshot({ path: 'docs/screenshots/touch-character-select.png' });
  await page.tap('.overlay:not(.hidden) [data-x="close"]');
  await sleep(500);
  check('Close returns to play', (await tf('state()')) === 'playing');

  // Pause button
  await page.tap('[data-action="pause"]');
  await sleep(600);
  check('Pause button pauses', (await tf('state()')) === 'paused');

  // Ability button: tap must reach gameplay (shows Echo Sight toast)
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.tap('[data-action="ability"]');
  await sleep(600);
  check('Ability button responds (Echo Sight still locked)', await page.locator('.toast').count() > 0 && (await tf('echo()')).phase === 'locked');

  // Echo Gate by touch: hand button at the mural awakens Echo Sight, ✦ then opens it
  await tf('teleport(62.8, 4.6)');
  await sleep(1500);
  check('Ability button shows locked state', await page.locator('.tbtn-ability.locked').count() === 1);
  check('Interact button shows the hand icon (no letter E)', await page.locator('[data-action="interact"] svg').count() === 1 && (await page.locator('[data-action="interact"]').innerText()).trim() === '');
  check('Interact prompt shows the hand, not the keyboard E', await page.locator('.interact-prompt:not(.hidden)').count() === 1 && !(await page.locator('.interact-prompt kbd').isVisible()));
  if (SHOTS) await page.screenshot({ path: 'docs/screenshots/touch-interact-hand.png' });
  await page.tap('[data-action="interact"]');
  await sleep(600);
  check('Hand button touches the mural (Echo Sight awakened)', (await tf('echo()')).phase === 'ready', JSON.stringify(await tf('echo()')));
  await page.tap('[data-action="ability"]');
  await sleep(800);
  check('✦ button opens Echo Sight', (await tf('echo()')).phase === 'active');
  check('Ability button glows while Echo Sight is active', await page.locator('.tbtn-ability.active').count() === 1);
  if (SHOTS) await page.screenshot({ path: 'docs/screenshots/touch-echo-sight.png' });
} catch (e) {
  check('Touch test ran without exceptions', false, String(e).split('\n')[0]);
}
// Landscape only: turning the phone upright covers the game with the rotate screen and pauses play.
await page.setViewportSize({ width: 412, height: 915 });
await page.waitForTimeout(500);
check('Portrait: rotate screen covers the whole game', await page.$eval('#rotate-hint', (e) => {
  const r = e.getBoundingClientRect();
  return getComputedStyle(e).display === 'flex' && r.width >= innerWidth - 1 && r.height >= innerHeight - 1;
}));
check('Portrait: rotate screen takes the touches', await page.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('#rotate-hint')));
check('Portrait: the game pauses', await page.$eval('.overlay.dim', (e) => !e.classList.contains('hidden')));
await page.setViewportSize({ width: 915, height: 412 });
await page.waitForTimeout(500);
check('Landscape again: rotate screen gone, pause menu waits for Resume', await page.$eval('#rotate-hint', (e) => getComputedStyle(e).display === 'none')
  && await page.$eval('.overlay.dim', (e) => !e.classList.contains('hidden')));
check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stopServer();
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
