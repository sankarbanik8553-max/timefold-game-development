// Level 1 rebuilt as open land (?level=1) in headless Chromium, with real keys and real touches.
//   node scripts/open1-test.mjs story   the Core, Time Shift, the fallen tree, the fold stone, the ravine, the end, saving
//   node scripts/open1-test.mjs touch   a phone: only the buttons he has, layout, no key names
//   node scripts/open1-test.mjs looks   medium and high quality draw past and present without a shader error
// Run `npm run build` first. `npm run smoke:open1` runs them all at the same time.
// Climbing from stone to stone is played through in tests/openWakingGrove.test.ts; here he is set down beside each task.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const part = process.argv[2] ?? 'all';
if (part === 'all') {
  const run = (p) => new Promise((r) => spawn(process.execPath, [process.argv[1], p], { stdio: 'inherit' }).on('exit', r));
  const codes = [...await Promise.all([run('story'), run('touch')]), await run('looks')];
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const PORT = { story: 4325, touch: 4326, looks: 4327 }[part];
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock', '--outDir', process.env.DIST ?? 'dist'], { stdio: 'pipe', detached: true });
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} });
await new Promise((res, rej) => {
  setTimeout(() => rej(new Error('preview server did not start')), 40000).unref();
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && res());
});
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  [${part}] ${name}${detail !== '' ? ' — ' + detail : ''}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const phone = part === 'touch';
const ctx = await browser.newContext(phone ? { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 480, height: 270 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
const T = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const until = async (fn, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(60); } return null; };
const hero = () => T('hero()');
const hold = (k) => page.keyboard.down(k), drop = (k) => page.keyboard.up(k);
const tap = async (k, ms = 160) => { await hold(k); await sleep(ms); await drop(k); };
const open = async (quality = 'low') => {
  await page.goto(`http://localhost:${PORT}/?level=1&quality=${quality}&noadapt&shaders`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 90000 });
};
const play = async () => { await page.click('[data-m="new"]'); await until(async () => (await T('state()')) === 'playing'); };

const goal = () => page.locator('.o-goal span').innerText();
const shown = () => page.evaluate(() => [...document.querySelectorAll('.ob')].filter((e) => e.offsetParent).map((e) => e.dataset.b).sort().join(' '));

if (part === 'looks') {
  for (const q of ['medium', 'high']) {
    await open(q);
    const size = await page.evaluate(() => { const T = window.__timefold; T.go(); T.give(['core', 'stone'], []); const a = T.photo(0.1).length; T.press('timeShift'); return [a, T.photo(0.8).length]; });
    check(`${q}: present and past are drawn`, size.every((s) => s > 20000), size.join(' / '));
    check(`${q}: no shader or page error`, errors.length === 0, errors[0] ?? '');
  }
} else {
  await open(); await play();
  check('the level opens with where it leads and why', await T('flying()') && /light called Aaron/.test(await page.locator('.o-intro.on').innerText()));
  await sleep(500);
  if (phone) await page.touchscreen.tap(400, 180); else await page.keyboard.press('Space');
  check('a tap or a key skips it', !(await T('flying()')) && await page.locator('.o-goal').isVisible());
  check('one task, its step and its gem are on the screen', /^1\/7/.test(await page.locator('.o-goal').innerText()) && await until(() => page.locator('.o-way.on').count()) > 0, (await page.locator('.o-goal').innerText()).replace(/\n/g, ' '));
}

if (part === 'story') {
  await T('stand(0,0.6,57,0,-0.1)'); await hold('KeyW'); check('the lights along the way can be picked up', Boolean(await until(async () => (await T('guide()')).sparks >= 3, 9000))); await drop('KeyW');
  check('the first goal is the light', /light/i.test(await goal()), await goal());
  check('nobody to fight', (await T('foes()')).length === 0);
  await tap('KeyT'); await sleep(500); check('no Time Shift before the Core', (await hero()).era === 'present');
  await T('stand(0,0.3,31,0,-0.1)'); await until(() => page.locator('.ob-use.call').count()); await tap('KeyE');
  check('takes the Core from the altar', Boolean(await until(async () => (await T('save()')).goals.includes('core'))));
  check('its story is told', /./.test(await page.locator('.o-note.on').innerText().catch(() => '')));
  await T('stand(0,0.3,17.5,0,0)'); await hold('KeyW'); await sleep(2500); await drop('KeyW');
  check('the rockfall stops him', (await hero()).z > 13, (await hero()).z.toFixed(1));
  check('beside the rocks the right button glows', Boolean(await until(() => page.locator('.ob-timeShift.want').count(), 5000)), await page.locator('.o-goal strong').innerText());
  await T('stand(0,0.3,17.5,0,0)'); await tap('KeyT'); check('Time Shift works now', Boolean(await until(async () => (await hero()).era === 'past')));
  await hold('KeyW'); check('long ago the archway is open', Boolean(await until(async () => (await hero()).z < 9.5))); await drop('KeyW');
  await tap('KeyT'); await until(async () => (await hero()).era === 'present');
  await T('stand(-14,0.8,4.5,0,-0.1)'); await hold('KeyW'); check('the fallen tree carries him over the gorge', Boolean(await until(async () => { const h = await hero(); return h.z < -11.5 && h.y > -2; }, 20000))); await drop('KeyW');
  await T('stand(0,6.2,-39,0,-0.1)'); await until(() => page.locator('.ob-use.call').count()); await tap('KeyE');
  check('the stone teaches the fold', Boolean(await until(async () => (await T('save()')).goals.includes('stone'))));
  await T('stand(0,6.2,-45,0,-0.12)'); check('the far side can be aimed at', Boolean(await until(() => T('aim()'))));
  await tap('KeyF'); check('the ravine folds shut', Boolean(await until(async () => (await T('fold()'))?.k === 1)));
  await hold('KeyW'); check('he steps over it', Boolean(await until(async () => (await hero()).z < -60, 15000))); await drop('KeyW');
  await tap('KeyF'); await until(async () => !(await T('fold()')));
  await T('stand(0,6.3,-67.6,0,0)'); await hold('KeyW'); check('the overlook ends the level', Boolean(await until(async () => (await T('save()')).done))); await drop('KeyW');
  check('the page at the end shows what was won', Boolean(await until(() => page.locator('.modal.complete .stars').count(), 8000)));
  const won = await T('slot1()');
  check('the level is complete in the game’s save', won.completedLevels.includes(1) && won.checkpoint === null && won.records['ch1-waking-grove'].best > 0, JSON.stringify(won.completedLevels));
  await page.click('[data-x="next"]'); await page.waitForURL(/level=2/, { timeout: 40000 });
  check('the road leads on into Level 2', Boolean(await until(async () => (await page.evaluate(() => window.__timefold?.state())) === 'playing', 60000)));
  await T('skip()'); await T('stand(0,0.1,27,0,0)'); await until(async () => (await T('slot1()')).checkpoint);
  const cp = (await T('slot1()')).checkpoint;
  await page.goto(`http://localhost:${PORT}/?quality=low&noadapt`); await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  await page.click('[data-m="continue"]'); await page.waitForURL(/level=2/, { timeout: 20000 });
  check('Continue goes on at the last stone', Boolean(await until(async () => (await page.evaluate(() => window.__timefold?.state())) === 'playing', 60000)) && (await hero()).z < 40, `${cp?.level} ${cp?.id}`);
}

if (phone) {
  await sleep(400);
  check('only what he can do is on the screen', (await shown()) === 'dash jump run use', await shown());
  await T('give(["core","stone"],[])'); await sleep(400);
  check('Time Shift and Fold appear once learned', (await shown()) === 'dash fold jump run timeShift use', await shown());
  const lay = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.ob, .o-map, .o-top button, .o-weapons button, .o-stick, .o-life')].filter((e) => e.offsetParent).map((e) => ({ n: e.className || e.innerText, r: e.getBoundingClientRect() }));
    const out = el.filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map((e) => e.n), hits = [];
    for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) { const a = el[i].r, b = el[j].r, w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 8 && h > 8) hits.push(`${el[i].n} × ${el[j].n}`); }
    return { out, hits, small: el.filter(({ r }) => Math.min(r.width, r.height) < 36).map((e) => e.n) };
  });
  check('every button is on the screen', lay.out.length === 0, lay.out.join(', '));
  check('no two buttons overlap', lay.hits.length === 0, lay.hits.join(', '));
  check('no button is too small for a thumb', lay.small.length === 0, lay.small.join(', '));
  await page.evaluate(() => document.querySelector('.o-map').click()); await sleep(200);
  const fits = await page.evaluate(() => { const r = document.querySelector('.o-panel').getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1; });
  check('the map fits the screen', fits);
  check('no key names on a phone', await page.evaluate(() => [...document.querySelectorAll('.ob kbd')].every((k) => !k.offsetParent)));
}
if (part !== 'looks') check('no page or shader errors', errors.length === 0, errors[0] ?? '');
await browser.close();
process.exit(failed ? 1 : 0);
