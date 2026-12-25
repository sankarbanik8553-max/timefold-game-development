// The open test place (?level=open) in headless Chromium, with real keys and real touches.
//   node scripts/open-test.mjs moves    walking any way, the camera, jumping, equipment, map
//   node scripts/open-test.mjs worlds   folding and stepping over, the past, a fight, flying, the sky gate, saving
//   node scripts/open-test.mjs touch    a phone: stick, look, buttons, layout, no key names
//   node scripts/open-test.mjs looks    medium and high quality draw without a shader error
// Run `npm run build` first. `npm run smoke:open` runs them all, two at a time.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const part = process.argv[2] ?? 'all';
if (part === 'all') {
  const run = (p) => new Promise((r) => spawn(process.execPath, [process.argv[1], p], { stdio: 'inherit' }).on('exit', r));
  const codes = [...await Promise.all([run('moves'), run('worlds')]), ...await Promise.all([run('touch'), run('looks')])];
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const PORT = { moves: 4321, worlds: 4322, touch: 4323, looks: 4324 }[part];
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
  await page.goto(`http://localhost:${PORT}/?level=open&quality=${quality}&noadapt&shaders`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 90000 });
};
const play = async (which = 'new') => { await page.click(`[data-m="${which}"]`); await until(async () => (await T('state()')) === 'playing'); await T('skip()'); };

if (part === 'looks') {
  for (const q of ['medium', 'high']) {
    await open(q);
    const size = await page.evaluate(() => { window.__timefold.go(); return [window.__timefold.photo(0.1), (window.__timefold.press('fold'), window.__timefold.photo(1.8))].map((p) => p.length); });
    check(`${q}: the open land and the folded land are drawn`, size.every((s) => s > 20000), size.join(' / '));
    check(`${q}: the fold is closed`, (await T('fold()'))?.k === 1);
    check(`${q}: no shader or page error`, errors.length === 0, errors[0] ?? '');
  }
} else { await open(); await play(); }

if (part === 'moves') {
  const s = await hero();
  for (const [key, name, ok] of [['KeyW', 'away from the camera', (a, b) => b.z < a.z - 0.8], ['KeyD', 'right', (a, b) => b.x > a.x + 0.8], ['KeyS', 'towards the camera', (a, b) => b.z > a.z + 0.8], ['KeyA', 'left', (a, b) => b.x < a.x - 0.8]]) {
    await T('stand(0,0,41,0,0)'); await sleep(200);
    const a = await hero(); await hold(key); const b = await until(async () => { const h = await hero(); return ok(a, h) && h; }); await drop(key);
    check(`walks ${name}`, Boolean(b));
  }
  await T('stand(0,0,41,0,0)'); await hold('KeyW'); await hold('KeyD');
  check('walks slantwise', Boolean(await until(async () => { const h = await hero(); return h.x > 0.8 && h.z < 40.2; }))); await drop('KeyW'); await drop('KeyD');
  const c0 = await T('cam()'); await tap('ArrowRight', 600); const c1 = await T('cam()');
  check('the camera turns by itself', Math.abs(c1.yaw - c0.yaw) > 0.15, (c1.yaw - c0.yaw).toFixed(2));
  await T('stand(0,0,41,1.5708,0)'); await sleep(200); await hold('KeyW');
  check('forward follows the camera', Boolean(await until(async () => (await hero()).x < -0.8))); await drop('KeyW');
  await tap('Space'); check('jumps', Boolean(await until(async () => (await hero()).y > (s.y + 0.4))));
  await until(async () => (await hero()).grounded);
  await tap('Digit2'); check('takes the Time Spear', Boolean(await until(async () => (await hero()).weapon === 'spear')));
  await tap('KeyM'); check('the map opens', await page.locator('.o-sheet:not(.hidden) .o-places button').count() >= 8);
  await page.locator('.o-sheet [data-x="close"]').click(); check('the map closes', Boolean(await until(async () => await page.locator('.o-sheet.hidden').count())));
  await tap('KeyB'); check('equipment opens', await page.locator('.o-sheet:not(.hidden) .o-card').count() === 2);
}

if (part === 'worlds') {
  const slot = await T('slot1()');
  await T('stand(0,0,41.5,0,-0.02)');
  check('a far place can be aimed at', Boolean(await until(() => T('aim()'))));
  await tap('KeyF');
  check('the land folds shut', Boolean(await until(async () => (await T('fold()'))?.k === 1)));
  const z0 = (await hero()).z, len = (await T('fold()'))?.len ?? 0;
  await hold('KeyW'); const over = await until(async () => { const h = await hero(); return z0 - h.z > len * 0.8 && h; }); await drop('KeyW');
  check('a few steps cross the whole valley', Boolean(over), `${len.toFixed(0)} m`);
  await tap('KeyF'); check('the land lies down again', Boolean(await until(async () => !(await T('fold()')))));
  await tap('KeyT'); check('Time Shift shows the past', Boolean(await until(async () => (await hero()).era === 'past')));
  // shadows can only be fought in the Present; a press during the cooldown does nothing, so press until he is back
  check('and shifts back', Boolean(await until(async () => { if ((await hero()).era === 'present') return true; await tap('KeyT'); await sleep(400); return false; })));
  await T('stand(0,0,-46,0,0)'); // the ring of stones, on flat ground
  const ring = async () => (await T('foes()')).filter((f) => f.hp > 0 && Math.hypot(f.x, f.z + 46) < 12);
  const foes = await until(async () => { const f = await ring(); return f.length > 1 && f; });
  const angles = (foes ?? []).map((f) => Math.atan2(f.z + 46, f.x)).sort((x, y) => x - y);
  const widest = Math.max(...angles.map((x, i) => (angles[i + 1] ?? angles[0] + Math.PI * 2) - x));
  check('enemies come from all sides in the ring', angles.length > 1 && widest < Math.PI * 1.35, `${angles.length} enemies`);
  const full = Object.fromEntries((foes ?? []).map((f) => [f.id, f.hp]));
  const hit = await until(async () => { await T('heal()'); const f = (await ring())[0]; if (!f) return true; await T(`stand(${f.x},0,${f.z + 1.3},0,0)`); await tap('KeyJ', 90); await sleep(200); return (await ring()).some((x) => x.hp < full[x.id]); }, 15000);
  check('a strike lands', Boolean(hit));
  await T('place("start")'); await T('give(["garden","bridge","ring"],[])');
  await T('stand(0,14,-2,0,0)'); await sleep(200); await T('stand(0,14,-2,0,0)');
  await hold('Space'); const fly = await until(async () => (await hero()).mode === 'fly' || (await hero()).mode === 'glide', 6000); await drop('Space');
  check('the scarf opens and he flies', Boolean(fly), (await hero()).mode);
  await T('place("plaza")'); await sleep(400);
  const before = await T('save()');
  await open(); await play('continue');
  const after = await T('save()');
  check('progress is still there after a reload', after.goals.length === before.goals.length && after.checkpoint === before.checkpoint, `${after.goals.length} goals, ${after.checkpoint}`);
  check('the real game’s save is untouched', JSON.stringify(await T('slot1()')) === JSON.stringify(slot));
}

if (phone) {
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const mid = (sel) => page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const h0 = await hero(), [sx, sy] = await mid('.o-stick');
  await touch('touchStart', [[sx, sy, 1]]); await touch('touchMove', [[sx + 34, sy - 34, 1]]);
  check('the stick walks slantwise', Boolean(await until(async () => { const h = await hero(); return h.x > h0.x + 0.5 && h.z < h0.z - 0.5; })));
  const c0 = await T('cam()');
  await touch('touchStart', [[sx + 34, sy - 34, 1], [470, 130, 2]]);
  for (let i = 1; i < 8; i++) { await touch('touchMove', [[sx + 34, sy - 34, 1], [470 - i * 12, 130, 2]]); await sleep(40); }
  check('a second finger looks around while walking', Boolean(await until(async () => Math.abs((await T('cam()')).yaw - c0.yaw) > 0.1)));
  await touch('touchEnd', []);
  await sleep(200);
  const press = async (b) => { const [x, y] = await mid(`.ob-${b}`); await touch('touchStart', [[x, y, 3]]); await sleep(160); await touch('touchEnd', []); };
  const y0 = (await hero()).y; await press('jump'); check('Jump button', Boolean(await until(async () => (await hero()).y > y0 + 0.35)));
  await T('stand(0,0,41.5,0,-0.02)'); await until(() => T('aim()')); await press('fold'); check('Fold button', Boolean(await until(() => T('fold()'))));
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
