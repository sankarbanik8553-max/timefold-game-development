// The game on every screen: phones, a tablet, laptops and big monitors (headless Chromium).
// On each size: every menu panel fits the window, no text is cut off or off the screen,
// buttons are large enough for a thumb on touch, the in-game panels never cover each
// other, and the interface grows with the window. Plus a touch laptop: the on-screen
// controls follow whatever the player used last.
// Usage: npm run build && npm run smoke:screens  [-- --shots]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4189;
const SHOTS = process.argv.includes('--shots');
const dir = 'docs/screenshots';
if (SHOTS) mkdirSync(dir, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('preview server did not start')), 60000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
});
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const SIZES = [
  { name: 'small phone', w: 667, h: 375, touch: true, z: [1, 1] },
  { name: 'phone', w: 863, h: 360, touch: true, z: [1, 1] },
  { name: 'tablet', w: 1180, h: 820, touch: true, z: [1.1, 1.5] },
  { name: 'laptop', w: 1366, h: 768, touch: false, z: [1, 1.1] },
  { name: 'desktop', w: 1920, h: 1080, touch: false, z: [1.35, 1.5] },
  { name: 'ultrawide', w: 3440, h: 1440, touch: false, z: [1.8, 2] },
];

/** Runs in the page: everything wrong with what is on screen now. */
const problems = () => {
  const out = new Set();
  const [W, H] = [innerWidth, innerHeight];
  const touch = document.documentElement.classList.contains('touch-ui');
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const name = (e) => `${String(e.className).trim() || e.tagName}:${(e.textContent ?? '').trim().slice(0, 24)}`;
  const ui = [...document.querySelectorAll('.ui-root *, .combat-hud *, .touch-controls button, #fullscreen-btn')].filter(shown);
  for (const e of ui) {
    const r = e.getBoundingClientRect();
    let box = e.parentElement; // inside a list that scrolls, being below the fold is fine
    while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const hiddenLabel = getComputedStyle(e).clip !== 'auto'; // for screen readers only
    if (text && !hiddenLabel) {
      if (!box && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1)) out.add(`off screen ${name(e)}`);
      if (parseFloat(getComputedStyle(e).fontSize) < 10) out.add(`tiny text ${name(e)}`);
    }
    if (e.matches('.modal') && (r.top < -1 || r.bottom > H + 1 || r.left < -1 || r.right > W + 1)) out.add(`panel does not fit ${name(e)}`);
    if (touch && e.matches('.btn, .tbtn, .tbtn-small, #fullscreen-btn, .lvl-card, .char-card') && Math.min(r.width, r.height) < 38) out.add(`small button ${name(e)} ${r.width | 0}×${r.height | 0}`);
  }
  const open = [...document.querySelectorAll('.modal')].filter(shown).pop();
  const exit = open?.querySelector("[data-s='close'], [data-c='close'], [data-x='close']");
  if (exit) { const r = exit.getBoundingClientRect(); if (r.bottom > H || document.elementFromPoint((r.left + r.right) / 2, r.top + 14) !== exit) out.add(`close button out of view in ${name(open)}`); }
  const P = [...document.querySelectorAll('.hud .panel, .combat-hud .panel, .hint, .lore-card, .touch-controls button, .interact-prompt, .toast, #fullscreen-btn')].filter(shown);
  for (const a of P) for (const b of P) {
    if (a === b || a.contains(b) || b.contains(a) || P.indexOf(a) > P.indexOf(b)) continue;
    const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
    if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3) out.add(`${name(a)} covers ${name(b)}`);
  }
  return [...out];
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
async function open(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  // only the interface is measured here, so the 3D scene is not drawn (it is with --shots):
  // drawing 3440×1440 in software would take minutes and change nothing that is checked
  if (!SHOTS) await page.addInitScript(() => { for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) WebGL2RenderingContext.prototype[f] = () => {}; });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?level=${at(6)}&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 90000 });
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  return { ctx, page };
}

async function size(S) {
  const { ctx, page } = await open({ viewport: { width: S.w, height: S.h }, hasTouch: S.touch, isMobile: S.touch });
  const bad = [];
  const look = async (where) => {
    await page.waitForTimeout(450);
    // measured once everything that slides in has arrived
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
    for (const p of await page.evaluate(problems)) bad.push(`${where}: ${p}`);
    if (SHOTS) await page.screenshot({ path: `${dir}/screens-${S.name.replace(' ', '-')}-${where}.jpg`, type: 'jpeg', quality: 80 });
  };
  try {
    await look('menu');
    for (const [panel, close] of [['chapters', '[data-x="close"]'], ['settings', '[data-s="close"]'], ['credits', '[data-c="close"]']]) {
      await page.locator(`[data-m="${panel}"]`).click();
      await look(panel);
      await page.locator(`${close}:visible`).click();
    }
    await page.evaluate(() => window.__timefold.start('play'));
    await look('play');
    await page.evaluate(() => window.__timefold.teleport(91.3 + window.__timefold.roadLength(), 1));
    await page.waitForFunction(() => /core opens gold/.test(document.querySelector('.hint')?.textContent ?? ''), null, { timeout: 90000 });
    await look('guardian');
    if (S.touch) await page.locator('[data-action="pause"]').tap(); else await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__timefold.state() === 'paused', null, { timeout: 20000 });
    await look('pause');
    await page.locator('[data-p="resume"]').click();
    if (S.touch) await page.locator('[data-action="characterSelect"]').tap(); else await page.keyboard.press('KeyC', { delay: 200 });
    await page.locator('.char-grid').waitFor({ state: 'visible', timeout: 20000 });
    await look('characters');
  } catch (e) { bad.push(String(e).split('\n')[0]); }
  const z = await page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue('--z')));
  check(`${S.name} ${S.w}×${S.h}: every panel fits, nothing overlaps or is cut off`, bad.length === 0, bad.slice(0, 8).join(' | '));
  check(`${S.name}: interface size suits the screen`, z >= S.z[0] && z <= S.z[1], `×${z}`);
  await ctx.close();
}

async function touchLaptop() {
  const { ctx, page } = await open({ viewport: { width: 1366, height: 768 }, hasTouch: true });
  await page.evaluate(() => window.__timefold.start('play'));
  const pad = page.locator('.touch-buttons');
  await page.keyboard.press('KeyD'); // (emulated touch hardware always reports a coarse pointer)
  await page.waitForTimeout(300);
  check('touch laptop: playing with keys shows the keyboard layout', !(await pad.isVisible()));
  await page.touchscreen.tap(600, 300);
  await page.waitForTimeout(300);
  check('touch laptop: a finger brings up the on-screen controls', await pad.isVisible());
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(300);
  check('touch laptop: a key puts them away again', !(await pad.isVisible()));
  await ctx.close();
}

try {
  // a few pages at a time: each one draws in software
  const jobs = [...SIZES.map((s) => () => size(s)), touchLaptop].reverse();
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.pop()(); }));
} catch (e) {
  check('Screens test ran without exceptions', false, String(e).split('\n')[0]);
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}
console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
process.exit(results.every(Boolean) ? 0 : 1);
