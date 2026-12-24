// The movement and dimension test room (?level=fold) in headless Chromium, with real keys and real touches.
//   node scripts/fold-test.mjs moves    Three Paths and Sky Moves (keyboard)
//   node scripts/fold-test.mjs worlds   The Fold, portals, the Underfold, saving and reloading (keyboard)
//   node scripts/fold-test.mjs touch    a phone: stick, buttons, layout, hints without key names
// Run `npm run build` first. `npm run smoke:fold` runs all three at the same time.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const part = process.argv[2] ?? 'all';
if (part === 'all') {
  const run = (p) => new Promise((r) => spawn(process.execPath, [process.argv[1], p, ...process.argv.slice(3)], { stdio: 'inherit' }).on('exit', r));
  const codes = [...await Promise.all([run('moves'), run('worlds')]), await run('touch')];
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const PORT = { moves: 4311, worlds: 4312, touch: 4313 }[part];
const SHOTS = process.argv.includes('--shots');
if (SHOTS) mkdirSync('docs/screenshots', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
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
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const T = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const until = async (fn, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(40); } return null; };
const body = () => T('body()');
const go = async (i) => { await T(`part(${i})`); await sleep(300); };
const hold = (k) => page.keyboard.down(k), drop = (k) => page.keyboard.up(k);
const tap = async (k, ms = 90) => { await hold(k); await sleep(ms); await drop(k); };
const open = async () => {
  await page.goto(`http://localhost:${PORT}/?level=fold&quality=low&noadapt`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
};
const at = async (x, y = 0, lane = 1) => { await T(`jumpTo(${x},${y},${lane})`); await sleep(150); };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `docs/screenshots/${n}.png` }); };
/** Watch every drawn frame for the modes the hero passes through. */
const watchModes = () => page.evaluate(() => {
  window.__modes = new Set();
  const f = () => { window.__modes.add(window.__timefold.body().mode); window.__raf = requestAnimationFrame(f); };
  cancelAnimationFrame(window.__raf); f();
});
const modes = () => page.evaluate(() => [...window.__modes]);

await open();
await page.click('[data-m="new"]');
await until(async () => (await T('state()')) === 'playing');

if (part === 'moves') {
  check('the room starts at its first waystone', Math.abs((await body()).x) < 0.6, (await body()).x);
  await tap('KeyW');
  check('W steps to the far path', Boolean(await until(async () => { const b = await body(); return b.lane === 0 && b.z < -2.3; })));
  await tap('KeyS'); await sleep(250); await tap('KeyS');
  check('S steps back through the middle to the near path', Boolean(await until(async () => (await body()).z > 2.3)));
  await tap('KeyW'); await until(async () => (await body()).z < 0.1);
  await hold('KeyD'); await sleep(2600); await drop('KeyD');
  check('a wall across the middle path stops him there', (await body()).x < 8, (await body()).x.toFixed(2));
  await tap('KeyW'); await sleep(400);
  await hold('KeyD');
  check('the far path leads around it', Boolean(await until(async () => (await body()).x > 10)));
  await drop('KeyD');
  await until(async () => (await T('save()')).got.length > 0, 1500);
  check('a find on the far path is picked up on the way', (await T('save()')).got.includes('p0'));

  await at(24, 0, 1);
  await T('heal()');
  check('enemies come onto the player’s path', Boolean(await until(async () => (await T('foes()')).some((f) => f.lane === 1 && Math.abs(f.z) < 0.4 && Math.abs(f.x - 24) < 3))));
  const before = (await T('foes()')).reduce((n, f) => n + f.hp, 0);
  const won = await until(async () => {
    await T('heal()');
    const b = await body(), f = (await T('foes()')).filter((o) => Math.abs(o.z - b.z) < 1 && o.id === 'shadowling').sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
    if (f) { const k = f.x > b.x ? 'KeyD' : 'KeyA'; if (Math.abs(f.x - b.x) > 1.2) await tap(k, 120); else { await tap(k, 30); await tap('KeyF', 60); } }
    return (await T('foes()')).reduce((n, o) => n + o.hp, 0) < before;
  }, 14000);
  check('a strike on the same path lands', Boolean(won));

  await go(1); await watchModes();
  await at(39.5);
  await hold('KeyD'); await until(async () => (await body()).x > 40.4); await hold('Space');
  check('wall-run and ledge-grab carry him up the wall', Boolean(await until(async () => (await body()).y > 4.9 && (await body()).grounded)));
  await drop('Space'); await drop('KeyD');
  check('… through the climbing moves', (await modes()).includes('hang'), (await modes()).join(' '));
  await at(47.5, 4.2, 0); await watchModes();
  await hold('KeyD'); await until(async () => (await body()).x > 49.3); await hold('Space');
  await until(async () => (await body()).x > 58.4 && (await body()).grounded, 5000);
  await drop('Space'); await drop('KeyD');
  check('the rune wall carries him over the gap', (await modes()).includes('side') && (await body()).x > 58 && (await T('falls()')) === 0, (await body()).x.toFixed(1));
  await at(60, 4.2); await sleep(300);
  check('the dash is learned at its waystone', (await T('powers()')).includes('dash'));
  await watchModes();
  await hold('KeyD'); await until(async () => (await body()).x > 63.2); await hold('Space'); await sleep(260); await drop('Space'); await sleep(50); await hold('Space');
  await until(async () => (await body()).x > 70 && (await body()).grounded, 4000);
  await drop('Space'); await drop('KeyD');
  check('jump, then jump again: the air dash crosses the gap', (await modes()).includes('dash') && (await body()).x > 69.5, `${(await body()).x.toFixed(1)}, falls ${await T('falls()')}`);
  await at(71.4, 4.2); await sleep(300); await watchModes();
  await hold('KeyD'); await until(async () => (await body()).x > 74.1); await hold('Space'); await sleep(250); await drop('Space'); await sleep(50); await hold('Space');
  await until(async () => (await body()).x > 86 && (await body()).grounded, 5000);
  await drop('Space'); await drop('KeyD');
  check('holding jump glides him to the far shore', (await modes()).includes('glide') && (await body()).x > 85.5, `${(await body()).x.toFixed(1)}, falls ${await T('falls()')}`);
  await at(80, 2); await sleep(200);
  check('a fall returns him to the last waystone', Boolean(await until(async () => (await T('falls()')) >= 1 && (await body()).grounded)), (await body()).x.toFixed(1));
}

if (part === 'worlds') {
  await go(2);
  check('the wall that was never built stands in the way', !(await T('sight()')));
  await hold('KeyD'); await sleep(1300); await drop('KeyD');
  const stopped = (await body()).x;
  await tap('KeyQ'); await until(() => T('sight()'));
  await hold('KeyD');
  check('Echo Sight opens the way through it', stopped < 90.6 && Boolean(await until(async () => (await body()).x > 92.6)), stopped.toFixed(1));
  await drop('KeyD');
  await at(93.4);
  check('the fold stone is offered', (await page.locator('.interact-prompt').innerText()).includes('Fold the land'));
  await tap('KeyE');
  const mid = await until(async () => { const p = (await T('folds()')).chasm; return p > 0.25 && p < 0.8 ? p : null; });
  if (mid) await shot('proto-fold');
  check('the far shore is drawn in, visibly on the way', Boolean(mid) && Boolean(await until(async () => (await T('folds()')).chasm === 1)));
  check('24 metres are gone', Math.abs((await T('flat(120)')) - 96) < 0.01, await T('flat(120)'));
  await at(130.6); await tap('KeyE');
  check('enemies on the crease are folded away', Boolean(await until(async () => (await T('foes()')).every((f) => f.id !== 'riftHound'))));
  await until(async () => (await T('folds()')).ambush === 1);

  await at(151);
  check('the ring offers the way in', Boolean(await until(async () => (await page.locator('.interact-prompt').innerText()).includes('Underfold'))));
  await tap('KeyE');
  check('through the ring lies the Underfold', Boolean(await until(async () => (await T('dim()')) === 'underfold')));
  check('… at the same place', Math.abs((await body()).x - (await T('flat(151)'))) < 0.1);
  await tap('KeyT'); await sleep(400);
  check('Time Shift does not turn this world', (await T('era()')) === 'present' && (await T('whole()')) === 0);
  await at(157.5); await sleep(200);
  check('near broken ground the Time Core says MEND', (await page.locator('.core-era').innerText()).includes('MEND'), await page.locator('.core-era').innerText());
  await tap('KeyT');
  check('there it makes the pieces whole for a while', Boolean(await until(async () => (await T('whole()')) > 5)));
  await at(163); await sleep(300);
  check('and they carry him', (await body()).grounded && (await body()).y > 0.7);
  await at(192.6, 0, 0); await sleep(200); await tap('KeyQ'); await until(() => T('sight()'));
  await at(197, 0, 0); await sleep(300);
  check('Echo Sight makes a possible road solid', (await body()).grounded && (await body()).y > 0.7);
  await until(async () => !(await T('sight()')), 14000);
  check('without it the road is gone', Boolean(await until(async () => (await T('falls()')) > 0)));

  await go(4); await sleep(300);
  await at(219); await tap('KeyE'); await until(async () => (await T('dim()')) === 'aetheria');
  await at(233); await sleep(200);
  check('in Aetheria this stone is cracked', (await T('target()')) === 'cracked');
  await at(226); await tap('KeyE'); await sleep(200);
  check('the seed is planted', (await T('save()')).flags.includes('seed'));
  await at(219); await tap('KeyE'); await until(async () => (await T('dim()')) === 'underfold');
  await at(226, 2.3); await sleep(400);
  check('in the Underfold it is already a tree that carries him', (await body()).grounded && (await body()).y > 2.8, (await body()).y.toFixed(2));
  await at(233); await sleep(200); await tap('KeyE');
  await until(async () => (await T('folds()')).twin === 1);
  await at(219); await tap('KeyE'); await until(async () => (await T('dim()')) === 'aetheria');
  check('a fold made there closed the land here', Math.abs((await T('flat(266)')) - (await T('flat(235.999)'))) < 0.05);

  const saved = await T('save()');
  await until(async () => JSON.stringify(await T('stored()')) === JSON.stringify(saved));
  const mine = JSON.stringify(await T('slot1()') ?? null);
  await open();
  check('after closing the page, Continue is offered', await page.locator('[data-m="continue"]').isEnabled());
  await page.click('[data-m="continue"]');
  await until(async () => (await T('state()')) === 'playing');
  check('place, folds and deeds are all still there', JSON.stringify(await T('save()')) === JSON.stringify(saved) && (await T('folds()')).twin === 1 && Math.abs((await body()).x - (await T('flat(219)'))) < 0.5);
  check('the save of the real game was never written', mine === 'null' && JSON.stringify(await T('slot1()') ?? null) === 'null');

  await go(5); await sleep(200); await at(289, 4.2); await tap('KeyE');
  check('the timed fold closes', Boolean(await until(async () => (await T('folds()')).breath === 1)));
  check('… and opens again by itself', Boolean(await until(async () => (await T('folds()')).breath === 0, 14000)));
  const programs = await T('programs()');
  await at(354); await sleep(400);
  check('nothing new had to be prepared while playing', (await T('programs()')) === programs, programs);
  check('the end of the room is reached and saved', Boolean(await until(async () => (await T('save()')).done)));
}

if (part === 'touch') {
  const cdp = await ctx.newCDPSession(page);
  const points = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, p]) => ({ id, ...p })) });
  const down = async (id, x, y) => { points.set(id, { x, y }); await send('touchStart'); };
  const move = async (id, x, y) => { points.set(id, { x, y }); await send('touchMove'); };
  const up = async (id) => { points.delete(id); await send('touchEnd'); };
  const centre = async (sel) => { const b = await page.locator(sel).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  // The tool cannot lift one finger while another stays down, so while the stick is held the second finger is the mouse pointer.
  const tapAt = async (x, y, ms) => {
    if (!points.size) { await down(9, x, y); await sleep(ms); return up(9); }
    await page.mouse.move(x, y); await page.mouse.down(); await sleep(ms); await page.mouse.up();
  };
  const press = async (sel, ms = 90) => tapAt(...await centre(sel), ms);
  check('no button was added: same buttons as in the levels', (await page.locator('.touch-buttons .tbtn:visible').count()) === 5, await page.locator('.touch-buttons .tbtn:visible').count());
  await down(1, 130, 250); await move(1, 130, 200); await sleep(200);
  check('pushing the stick up steps to the far path', Boolean(await until(async () => (await body()).z < -2.3)));
  await sleep(400);
  check('holding it there does not run on', (await body()).lane === 0);
  await up(1); await sleep(150);
  await down(1, 130, 250); await move(1, 178, 225); await sleep(700);
  check('a thumb running a little askew stays on its path', (await body()).lane === 0 && (await body()).x > 1.5, `path ${(await body()).lane}, x ${(await body()).x.toFixed(1)}`);
  await up(1); await sleep(200);
  await down(1, 130, 250); await move(1, 130, 300); await sleep(120);
  const y0 = (await body()).y;
  await press('.tbtn-jump', 140);
  check('jump works while the stick is pushed up or down', Boolean(await until(async () => (await body()).y > y0 + 0.4, 2500)));
  await up(1); await sleep(700);
  await go(1); await at(60, 4.2); await sleep(400); await watchModes();
  const [jx, jy] = await centre('.tbtn-jump'); // looked up before: doing it between the taps takes several slow frames
  await down(1, 130, 250); await move(1, 184, 250);
  await until(async () => (await body()).x > 61.8); // early: here a frame takes 0.1 s, in which he runs 0.6 m
  await tapAt(jx, jy, 230); await sleep(60); await tapAt(jx, jy, 120);
  await until(async () => (await body()).x > 70 && (await body()).grounded, 4000);
  await up(1);
  check('two taps on jump dash across the gap', (await modes()).includes('dash') && (await body()).x > 69.5, `${(await body()).x.toFixed(1)}, falls ${await T('falls()')}, ${(await modes()).join(' ')}`);
  await go(3); await at(151); await sleep(300);
  await shot('proto-phone-portal');
  await press('.tbtn-interact');
  check('the hand button enters the ring', Boolean(await until(async () => (await T('dim()')) === 'underfold')));
  await at(157.2); await sleep(500);
  const hint = await page.locator('.hint').innerText();
  check('hints name no keys', hint.length > 10 && !/\((T|Q|E|W)\b|\bkey\b/.test(hint), hint);
  await press('.tbtn-time');
  check('the time button mends the street', Boolean(await until(async () => (await T('whole()')) > 4)));
  await sleep(900); await shot('proto-phone-mend');
  await at(192.6, 0, 0); await press('.tbtn-ability');
  check('the eye button shows possible roads', Boolean(await until(() => T('sight()'))));
  await press('[data-action="pause"]');
  await until(async () => (await T('state()')) === 'paused');
  await sleep(300); await shot('proto-phone-pause');
  const cut = await page.evaluate(() => [...document.querySelectorAll('.overlay:not(.hidden) .modal, .overlay:not(.hidden) .modal button')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < -0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5; }).length);
  check('the whole pause panel fits the phone screen', cut === 0, `${cut} parts cut off`);
  await page.tap('[data-part="2"]');
  check('“Go to part” takes the tester there', Boolean(await until(async () => (await T('state()')) === 'playing' && (await T('dim()')) === 'aetheria' && Math.abs((await body()).x - 88) < 1)));
}
check('no errors in the console', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
