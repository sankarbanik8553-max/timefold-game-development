// Levels 2, 3 and 4 rebuilt as open land (?level=N) in headless Chromium, with real keys.
//   node scripts/open-ch1-test.mjs 2|3|4   the story steps in order, saving, no page error
//   node scripts/open-ch1-test.mjs looks   high quality draws past and present of each without a shader error
//   node scripts/open-ch1-test.mjs touch   a phone: the layout holds, and only the powers he has are shown
// Run `npm run build` first. `npm run smoke:opench1` runs them all, two at a time.
// The climbing itself is played through in tests/open*.test.ts; here he is set down beside each task.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const part = process.argv[2] ?? 'all';
if (part === 'all') {
  const run = (p) => new Promise((r) => spawn(process.execPath, [process.argv[1], p], { stdio: 'inherit' }).on('exit', r));
  const codes = [...await Promise.all([run('2'), run('3')]), ...await Promise.all([run('4'), run('touch')]), await run('looks')];
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const PORT = { 2: 4330, 3: 4331, 4: 4332, looks: 4333, touch: 4334 }[part];
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock', '--outDir', process.env.DIST ?? 'dist'], { stdio: 'pipe', detached: true });
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} });
await new Promise((res, rej) => {
  setTimeout(() => rej(new Error('preview server did not start')), 40000).unref();
  server.stdout.on('data', (d) => String(d).includes(String(PORT)) && res());
});
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  [${part}] ${name}${detail !== '' ? ' — ' + detail : ''}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext(part === 'touch' ? { viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true } : { viewport: { width: 480, height: 270 } });
const page = await ctx.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
const T = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const until = async (fn, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await sleep(60); } return null; };
const hero = () => T('hero()'), goals = async () => (await T('save()')).goals;
const tap = async (k) => { await page.keyboard.down(k); await sleep(160); await page.keyboard.up(k); };
const walk = async (done, ms = 20000) => { await page.keyboard.down('KeyW'); const r = await until(async () => done(await hero()), ms); await page.keyboard.up('KeyW'); return Boolean(r); };
const open = async (level, quality = 'low') => {
  await page.goto(`http://localhost:${PORT}/?level=${level}&quality=${quality}&noadapt&shaders`);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 90000 });
};
const play = async (which = 'play') => { await T(`begin('${which}')`); await until(async () => (await T('state()')) === 'playing'); await T('skip()'); };
const era = async (e) => { if ((await hero()).era !== e) await tap('KeyT'); return Boolean(await until(async () => (await hero()).era === e)); };
/** Set him down, wait for the hand button to call, press it. */
const use = async (x, y, z) => { await T(`stand(${x},${y},${z},0,-0.1)`); await until(() => page.locator('.ob-use.call').count()); await tap('KeyE'); await sleep(250); };
const got = (g) => until(async () => (await goals()).includes(g));
const goal = () => page.locator('.o-goal span').innerText();
const fight = async (flag, ms = 60000) => {
  const t = Date.now();
  while (Date.now() - t < ms && !(await goals()).includes(flag)) {
    const f = (await T('foes()')).filter((e) => e.hp > 0)[0], h = await hero();
    if (f && Math.hypot(f.x - h.x, f.z - h.z) > 1.7) { const a = Math.atan2(h.x - f.x, h.z - f.z); await T(`stand(${f.x + Math.sin(a) * 1.4},${h.y + 0.05},${f.z + Math.cos(a) * 1.4},${a},-0.1)`); }
    await page.keyboard.down('KeyJ'); await sleep(90); await page.keyboard.up('KeyJ'); await sleep(110);
  }
  return (await goals()).includes(flag);
};

const ID = { 2: 'proto-forest-gate', 3: 'ch1-thornwood', 4: 'ch1-heartwood' };
const STORY = {
  async 2() {
    check('nobody to fight and nothing to fight with', (await T('foes()')).length === 0 && !(await page.locator('.ob-attack').isVisible()));
    await T('stand(0,0.1,47,0,-0.1)'); await era('past'); check('long ago the bridge carries him over', await walk((h) => h.z < 30 && h.y > -1));
    await T('stand(0,0.1,9,0,0)'); await walk((h) => h.z < 3, 3000); check('the gate is sealed in the Past', (await hero()).z > 4, (await hero()).z.toFixed(1));
    await era('present'); await T('stand(0,0.1,9,0,0)'); check('and has crumbled in the Present', await walk((h) => h.z < -3));
    await tap('KeyR'); await sleep(300); check('no Echo Sight before the mural', !(await page.locator('.ob-sight').isVisible()));
    await use(0, 5.1, -23.6); check('the mural wakes Echo Sight', Boolean(await got('mural')) && await page.locator('.ob-sight').isVisible());
    await use(23, 5.1, -34.8); await use(-21, 5.1, -38.8); await era('past'); await use(2, 5.1, -41.8);
    check('star, sun, moon open the shrine', Boolean(await got('door')), (await goals()).join(' '));
    await T('stand(0,5.1,-64,0,0)'); check('the shrine ends the level', await walk(async () => (await T('save()')).done));
  },
  async 3() {
    await use(7, 0.1, 56.2); check('the key-stone is silent in the Present', !(await goals()).includes('gate'));
    await era('past'); await use(7, 0.1, 56.2); check('it answers in the Past', Boolean(await got('gate')));
    await sleep(2400); await T('stand(0,0.1,49.5,0,0)'); check('he walks through the grove gate', await walk((h) => h.z < 41));
    await era('present'); await use(0, 0.1, 29.2); check('Aerin joins', Boolean(await got('aerin')), await goal());
    await use(0.5, 0.1, 17); check('Aerin grows the bridge', Boolean(await got('bridge')));
    await T('stand(0,0.2,15.6,0,-0.1)'); check('the roots carry him over the gap', await walk((h) => h.z < 0 && h.y > -1));
    await T('stand(0,0.2,-29,0,-0.1)'); check('the first fight begins', Boolean(await until(async () => (await T('foes()')).length > 0)));
    check('there is a blade on the screen, and no spear', await page.locator('.ob-attack').isVisible());
    check('the yard can be won', await fight('yard'), (await goals()).join(' '));
    await T('stand(-9,0.4,-43.5,0,-0.1)'); check('the fallen tree carries him over the sinkhole', await walk((h) => h.z < -58.5 && h.y > -1));
    await T('stand(0,0.4,-66,0,0)'); check('the edge of the wood ends the level', await walk(async () => (await T('save()')).done));
  },
  async 4() {
    await use(26, 0.1, 40.2); check('the Moon root is silent in the Present', !/Star/.test(await goal()));
    await use(-23, 4.5, 37); await until(async () => /Moon/.test(await goal())); check('the Sun root wakes', /Moon/.test(await goal()), await goal());
    await era('past'); await use(26, 0.1, 40.2); await until(async () => /Star/.test(await goal())); check('the Moon root wakes in the Past', /Star/.test(await goal()), await goal());
    await use(6, 0.1, 10.2); check('Sun, Moon, Star open the Heartwood', Boolean(await got('roots')));
    await sleep(2400); await T('stand(0,0.2,3,0,0)'); check('he walks through the door', await walk((h) => h.z < -6));
    await use(3.6, 0.1, -12); check('he touches the Heartwood', Boolean(await got('heart')));
    await T('stand(0,0.2,-33.5,0,-0.1)'); await walk((h) => h.z < -37, 3000); check('the ward holds him in the Past', (await hero()).z > -36.7, (await hero()).z.toFixed(1));
    await era('present'); await T('stand(0,0.2,-45,0,-0.1)'); await walk((h) => h.z < -48, 3000); check('the crystal holds him in the Present', (await hero()).z > -46.7, (await hero()).z.toFixed(1));
    await era('past'); check('and in the Past he is across', await walk((h) => h.z < -50));
    check('two Thorn Crawlers wait', Boolean(await until(async () => (await T('foes()')).length === 2)));
    check('the thorns can be cleared', await fight('thorns'), (await goals()).join(' '));
    await T('stand(0,0.4,-67,0,0)'); check('the forest’s edge ends the chapter', await walk(async () => (await T('save()')).done));
  },
};

if (STORY[part]) {
  await open(part); await play();
  await STORY[part]();
  check('the page at the end shows what was won', Boolean(await until(() => page.locator('.modal.complete .stars').count(), 8000)));
  const won = await T('slot1()');
  check('the level is complete in the game’s save', won.completedLevels.includes(+part) && won.checkpoint === null && won.records[ID[part]].best > 0, JSON.stringify(won.completedLevels));
  if (part === '3') check('Aerin is with him from now on', won.unlockedCharacters.includes('aerin'));
}
if (part === 'looks') for (const L of [2, 3, 4]) {
  await open(L, 'high');
  const size = await page.evaluate(() => { const T = window.__timefold; T.go(); const a = T.photo(0.1).length; T.press('timeShift'); return [a, T.photo(0.8).length]; });
  check(`Level ${L}: present and past are drawn`, size.every((s) => s > 20000), size.join(' / '));
}
if (part === 'touch') for (const [L, has] of [[2, 'dash fold jump run timeShift use'], [3, 'attack dash fold guard jump lock run sight timeShift use'], [4, 'attack dash fold guard jump lock run sight timeShift use']]) {
  await open(L); await play(); await sleep(400);
  const shown = await page.evaluate(() => [...document.querySelectorAll('.ob')].filter((e) => e.offsetParent).map((e) => e.dataset.b).sort().join(' '));
  check(`Level ${L}: only what he can do is shown`, shown === has, shown);
  const lay = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.ob, .o-map, .o-top button, .o-weapons button, .o-stick, .o-life')].filter((e) => e.offsetParent).map((e) => ({ n: e.className || e.innerText, r: e.getBoundingClientRect() }));
    const out = el.filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).map((e) => e.n);
    for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) { const a = el[i].r, b = el[j].r; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 8 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 8) out.push(`${el[i].n} on ${el[j].n}`); }
    return out;
  });
  check(`Level ${L}: every button fits, none overlap`, lay.length === 0, lay.join(', '));
}
check('no page or shader errors', errors.length === 0, errors[0] ?? '');
await browser.close();
process.exit(failed ? 1 : 0);
