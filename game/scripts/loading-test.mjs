// Loading-screen E2E test (desktop + Android-sized landscape, software WebGL).
// Holds real asset requests back so the screen can be inspected while it loads,
// checks the bar only ever shows real progress, that tips rotate, that a failed
// optional file is handled, that the screen goes away and the right place opens.
//
// Usage: npm run build && npm run smoke:loading   [-- --shots]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = 4181;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
if (SHOTS) mkdirSync('docs/screenshots', { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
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
const MENU_WORDS = /\b(World Map|Characters|Chapters|Skills|Abilities|Story|Settings)\b/;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** Open a page whose music file is held back until `release()` is called. */
async function openHeld(ctxOpts, url, { failAmbience = false } = {}) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  let release;
  const held = new Promise((r) => (release = r));
  await page.route('**/audio/music/adventure-theme.mp3', async (route) => { await held; await route.continue(); });
  if (failAmbience) await page.route('**/audio/ambience/forest-loop.mp3', (route) => route.fulfill({ status: 404, body: 'gone' }));
  await page.goto(url, { waitUntil: 'commit' });
  return { ctx, page, errors, release };
}

const sampleBar = (page) => page.evaluate(() => {
  const pct = document.querySelector('.ls-pct')?.textContent ?? '';
  const load = window.__timefoldLoad;
  return { pct: parseInt(pct, 10), real: load ? load.fraction() : null, label: document.querySelector('.ls-label')?.textContent };
});

try {
  // ---------------------------------------------------------------- desktop
  {
    const { ctx, page, errors, release } = await openHeld({ viewport: { width: 1600, height: 900 } }, `${BASE}?level=1&quality=low&noadapt`);
    await page.waitForSelector('#loading .ls-logo', { state: 'visible', timeout: 15000 });
    check('Loading screen is on screen at once', await page.isVisible('#loading'));
    await page.waitForFunction(() => {
      const l = document.querySelector('.ls-logo'); const a = document.querySelector('.ls-art img');
      return l?.complete && l.naturalWidth > 0 && a?.complete && a.naturalWidth > 0;
    }, null, { timeout: 15000 });
    check('Logo and painted art loaded', true);

    const texts = await page.evaluate(() => document.querySelector('#loading').innerText);
    check('No menu sections on the loading screen', !MENU_WORDS.test(texts), MENU_WORDS.exec(texts)?.[0] ?? '');
    const buttons = await page.$$eval('#loading button:not([hidden])', (bs) => bs.filter((b) => b.offsetParent !== null).map((b) => b.className));
    check('Only the tip is clickable', buttons.length === 1 && /ls-tip/.test(buttons[0]), buttons.join(', '));

    // progress while loading: monotonic, never ahead of the real value, held below 100 while music is held
    const samples = [];
    for (let i = 0; i < 16; i++) { samples.push(await sampleBar(page)); await page.waitForTimeout(250); }
    const pcts = samples.map((s) => s.pct).filter((n) => !Number.isNaN(n));
    check('Percentage never goes backwards', pcts.every((v, i) => i === 0 || v >= pcts[i - 1]), pcts.join(' '));
    check('Percentage never runs ahead of the real progress', samples.every((s) => s.real === null || Number.isNaN(s.pct) || s.pct <= Math.floor(s.real * 100 + 1e-9)),
      samples.map((s) => `${s.pct}/${s.real === null ? '-' : (s.real * 100).toFixed(1)}`).join(' '));
    const last = samples.at(-1);
    check('Screen stays while a required file is still loading', last.pct < 100 && (await page.isVisible('#loading')), `${last.pct}% · ${last.label}`);
    check('Label names what is loading', /Loading|Preparing|Waking|Growing|Finding/.test(last.label ?? ''), last.label);

    if (SHOTS) await page.screenshot({ path: 'docs/screenshots/20-loading-desktop.png' });

    // tips: a tap shows the next one, the timer rotates on its own
    // a mouse over the tip holds the timer, so only the clicks change it here
    await page.hover('.ls-tip-text');
    await page.waitForTimeout(400); // let a fade that was already running finish
    const i0 = Number(await page.getAttribute('#loading', 'data-tip'));
    const tip0 = await page.textContent('.ls-tip-text');
    await page.click('.ls-tip');
    await page.waitForTimeout(400);
    const tip1 = await page.textContent('.ls-tip-text');
    check('Tapping the tip shows the next one', tip1 !== tip0 && Number(await page.getAttribute('#loading', 'data-tip')) === (i0 + 1) % 5);
    await page.focus('.ls-tip');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    check('The keyboard does the same', Number(await page.getAttribute('#loading', 'data-tip')) === (i0 + 2) % 5);
    for (let i = 0; i < 3; i++) { await page.click('.ls-tip'); await page.waitForTimeout(400); }
    check('Tips go round and come back to the first', (await page.textContent('.ls-tip-text')) === tip0);
    const held = Number(await page.getAttribute('#loading', 'data-tip'));
    await page.mouse.move(5, 5); // leave the panel so the timer runs
    await page.waitForFunction((h) => document.querySelector('#loading')?.getAttribute('data-tip') !== String(h), held, { timeout: 25000 }).catch(() => undefined);
    check('Tips rotate on their own', Number(await page.getAttribute('#loading', 'data-tip')) === (held + 1) % 5);

    release();
    await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 5000 });
    check('Screen disappears when loading is done', true);
    check('Opens the title menu (no destination asked for)', (await page.evaluate(() => window.__timefold.state())) === 'menu');
    check('Real progress finished at 100%', (await page.evaluate(() => window.__timefoldLoad.fraction())) === 1);

    // level change: the screen covers the game at once, the new page opens its level
    // record what was on screen at the moment the old page unloaded (a local server navigates too fast to poll)
    await page.evaluate(() => addEventListener('pagehide', () => sessionStorage.setItem('ls:at-unload', JSON.stringify({
      hidden: document.getElementById('loading').hidden, label: document.querySelector('.ls-label').textContent,
      opacity: getComputedStyle(document.getElementById('loading')).opacity,
    }))));
    await page.click('.menu-alt button');
    await page.waitForURL(/level=trials/, { timeout: 15000 });
    await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
    const atUnload = JSON.parse(await page.evaluate(() => sessionStorage.getItem('ls:at-unload')) ?? 'null');
    check('Changing level shows the loading screen first', atUnload && !atUnload.hidden && atUnload.opacity === '1' && /Opening the Waystone Trials/.test(atUnload.label), JSON.stringify(atUnload));
    check('The requested level opens after the change', /level=trials/.test(page.url()));
    check('No page errors (desktop)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // ---------------------------------------------------------------- phone landscape, optional file fails, level autostarts
  {
    const ctx0 = await browser.newContext({ ...devices['Pixel 7 landscape'] });
    const p0 = await ctx0.newPage();
    await p0.goto(`${BASE}?level=1&quality=low&noadapt`, { waitUntil: 'commit' });
    await ctx0.close();

    const { ctx, page, errors, release } = await openHeld({ ...devices['Pixel 7 landscape'] }, `${BASE}?level=1&quality=low&noadapt`, { failAmbience: true });
    // destination requested by the website / another page: autostart Level 1
    await page.evaluate(() => sessionStorage.setItem('timefold:autostart', JSON.stringify({ level: 1, mode: 'play' })));
    await page.reload({ waitUntil: 'commit' });
    await page.waitForSelector('#loading .ls-logo', { state: 'visible', timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('.ls-art img')?.naturalWidth > 0, null, { timeout: 15000 });
    const art = await page.evaluate(() => document.querySelector('.ls-art img').currentSrc);
    check('Phone gets the smaller background image', /key-art-960/.test(art), art);
    const fits = await page.evaluate(() => {
      const vw = innerWidth, vh = innerHeight;
      const inside = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5 && r.width > 0; };
      const a = document.querySelector('.ls-tip').getBoundingClientRect(), b = document.querySelector('.ls-bar').getBoundingClientRect(), c = document.querySelector('.ls-logo').getBoundingClientRect();
      return { logo: inside('.ls-logo'), tip: inside('.ls-tip'), bar: inside('.ls-bar'), noOverlap: a.bottom <= b.top + 1 && c.bottom <= a.top + 1 };
    });
    check('Logo, tip and bar fit the phone screen without overlapping', fits.logo && fits.tip && fits.bar && fits.noOverlap, JSON.stringify(fits));
    await page.waitForTimeout(1200);
    if (SHOTS) await page.screenshot({ path: 'docs/screenshots/21-loading-phone.png' });
    release();
    await page.waitForFunction(() => window.__timefold?.state() === 'playing', null, { timeout: 60000 });
    check('Requested level starts after loading (autostart)', true);
    const failed = await page.evaluate(() => window.__timefoldLoad.failed());
    const note = await page.evaluate(() => document.querySelector('.ls-note').textContent);
    check('A failed optional file is skipped and reported', failed.includes('audio:audio/ambience/forest-loop.mp3') && /could not be loaded/.test(note), `${failed} · ${note}`);
    await page.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 5000 });
    check('Screen is gone in play', true);
    check('No page errors (phone)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // ---------------------------------------------------------------- fatal: game script blocked → message + Reload, not an endless bar
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    await page.route('**/assets/index-*.js', (r) => r.abort());
    await page.clock.install();
    await page.goto(`${BASE}?level=1`, { waitUntil: 'domcontentloaded' });
    await page.clock.fastForward(31000);
    const shown = await page.isVisible('.ls-error');
    check('Blocked game files: error with Reload instead of waiting forever', shown && (await page.isVisible('.ls-reload')), await page.textContent('.ls-error-detail'));
    await ctx.close();
  }
} catch (err) {
  check('Test run finished', false, String(err?.stack ?? err));
} finally {
  await browser.close();
  stopServer();
}
const failedN = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failedN}/${results.length} loading checks passed`);
process.exit(failedN ? 1 : 0);
