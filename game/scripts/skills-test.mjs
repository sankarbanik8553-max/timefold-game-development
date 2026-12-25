// End-to-end test of the combat skills and weapons (Enemy Milestone 5), headless Chromium:
//  - skills arrive one per level (Level 3 none, Level 4 the skill button, Level 5 the guard),
//  - each character carries their own weapon, and it is swung by a real strike (F),
//  - real keys use all three skills of all four characters and their effects are drawn,
//  - each new skill is explained once, in a calm moment, and not again after a reload,
//  - an upgrade won earlier is active and listed on the character screen,
//  - a phone: the new buttons appear when learned, overlap nothing, and work by touch,
//  - no page errors.
// What each skill does to enemies is played out in tests/combatM5.test.ts. Nyra joins the story at
// Level 10, which is not built yet, so she is tested here from a prepared save.
//
// Usage: npm run build && npm run smoke:skills  [-- --shots] [--part=Phone]
import { at } from './levels.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const PORT = await new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });
const SLOW = SHOTS ? 5 : 1;

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe', detached: true });
const stopServer = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopServer);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('preview server did not start')), 60000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return p;
};

function tools(page) {
  const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
  const sleep = (ms) => page.waitForTimeout(ms);
  const combat = () => tf('combat()');
  const see = (fn, arg = null, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms * SLOW, polling: 'raf' }).then(() => true, () => false);
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${shotDir}/${name}.png` }); };
  /** Is an object of this name drawn (itself and everything above it visible)? */
  const drawn = (name, ms = 4000) => see((n) => {
    let ok = false;
    window.__timefold.scene().traverse((o) => { if (o.name === n) { let v = true; for (let p = o; p; p = p.parent) v &&= p.visible; ok ||= v; } });
    return ok;
  }, name, ms);
  /** Write a save, as if these levels were finished, and open a level with it. */
  async function open(level, save = null, mode = 'play') {
    await page.goto(`${BASE}?level=${at(level)}&quality=${SHOTS ? 'medium' : 'low'}&noadapt`);
    await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
    if (save) {
      await page.evaluate((data) => new Promise((res, rej) => {
        const r = indexedDB.open('timefold');
        r.onerror = rej;
        r.onsuccess = () => {
          const t = r.result.transaction('saves', 'readwrite');
          t.objectStore('saves').put({ version: 2, settings: {}, storyFlags: {}, ...data }, 'slot1');
          t.oncomplete = () => { r.result.close(); res(); };
        };
      }), save);
      await page.reload();
      await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 120000 });
    }
    await tf(`start('${mode}')`);
    await page.waitForFunction(() => window.__timefold.state() === 'playing', null, { timeout: 20000 });
    await page.locator('.lore-card').waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    await page.evaluate(() => document.querySelector('.lore-card')?.click());
    await sleep(300);
  }
  const ready = async (slot) => (await combat()).skills.find((k) => k.slot === slot)?.ready;
  async function hold(key) { // keep the strike key down until the power skill goes off
    await page.keyboard.down(key);
    const ok = await see(() => window.__timefold.combat().skills.find((k) => k.slot === 'power').ready < 1);
    await page.keyboard.up(key);
    return ok;
  }
  return { tf, sleep, combat, see, shot, drawn, open, ready, hold };
}
const DESK = SHOTS ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 } : { viewport: { width: 800, height: 450 }, deviceScaleFactor: 1 };
const DONE = (n) => Array.from({ length: n }, (_, i) => i + 1);
const LESSONS = ['timePulse', 'temporalGuard', 'timeStrike', 'vineSnare', 'natureShield', 'thornBurst', 'slowField', 'temporalCounter', 'timeSlash', 'shockPulse', 'energyBarrier', 'turretModule'];
const TAUGHT = Object.fromEntries(LESSONS.map((id) => [`skill:${id}`, true]));

async function lessons() {
  const page = watch(await (await browser.newContext(DESK)).newPage());
  const { tf, sleep, combat, see, shot, drawn, open } = tools(page);
  await open(3);
  check('Level 3 has the strike and no skills yet', (await combat()).skills.length === 0 && await drawn('weapon:chronoBlade'), JSON.stringify((await combat()).skills));
  await open(4, { completedLevels: DONE(3), unlockedCharacters: ['aaron'] });
  check('Level 4 teaches one skill: Time Pulse', (await combat()).skills.map((k) => k.name).join() === 'Time Pulse');
  const told = await see(() => { const h = document.querySelector('.hint'); return !h.classList.contains('hidden') && /New: Time Pulse/.test(h.textContent); }, null, 40000);
  const text = await page.locator('.hint').first().innerText();
  check('It is explained in a calm moment, naming its key', told && /\bR\b/.test(text) && text.length <= 110, `${text} (${text.length})`);
  await shot('skills-01-lesson');
  // the game marks the lesson as read in the save after 4 s of game time (slower than the clock on a slow machine)
  const isMarked = () => page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('timefold');
    r.onerror = () => res(false);
    r.onsuccess = () => {
      const q = r.result.transaction('saves').objectStore('saves').get('slot1');
      q.onsuccess = () => { r.result.close(); res(q.result?.storyFlags?.['skill:timePulse'] === true); };
    };
  }));
  let marked = false;
  for (let i = 0; i < 40 && !marked; i++) { await sleep(500); marked = await isMarked(); }
  check('The lesson is marked as read in the save', marked);
  await open(4, null, 'play');
  const again = await page.waitForFunction(() => /New: Time Pulse/.test(document.querySelector('.hint').textContent), null, { timeout: 14000 }).then(() => true, () => false);
  check('It is not explained again', !again);
  await open(5, { completedLevels: DONE(4), unlockedCharacters: ['aaron'], storyFlags: { 'encounter:l3-root-yard': true } });
  const c = await combat();
  check('Level 5 adds the guard', c.skills.map((k) => k.name).join() === 'Time Pulse,Temporal Guard');
  check('An upgrade from an earlier optional fight is active', c.upgrades.join() === 'quickHands', c.upgrades.join());
  await page.close();
}

async function party() {
  const page = watch(await (await browser.newContext(DESK)).newPage());
  const { tf, sleep, combat, see, shot, drawn, open, ready, hold } = tools(page);
  await open(8, { completedLevels: DONE(11), unlockedCharacters: ['aaron', 'aerin', 'kael', 'nyra'], storyFlags: { ...TAUGHT, 'encounter:l3-root-yard': true } });
  const EXPECT = [
    ['aaron', 'chronoBlade', ['Time Pulse', 'Temporal Guard', 'Time Strike'], { guard: 'guard' }],
    ['aerin', 'livingVineStaff', ['Vine Snare', 'Nature Shield', 'Thorn Burst'], { guard: 'guard' }],
    ['kael', 'temporalTwinBlades', ['Slow Field', 'Temporal Counter', 'Time Slash'], { skill: 'slow-field', guard: 'guard' }],
    ['nyra', 'energyGauntlets', ['Shock Pulse', 'Energy Barrier', 'Turret Module'], { guard: 'barrier', power: 'turret' }],
  ];
  for (const [id, weapon, names, effects] of EXPECT) {
    if (id !== 'aaron') {
      await page.keyboard.press('KeyC');
      await page.locator(`.char-card[data-id="${id}"]`).waitFor();
      if (id === 'aerin') {
        const panel = await page.locator('.char-card').allInnerTexts();
        check('The character screen lists weapons, skills and upgrades', /Chrono Blade/.test(panel[0]) && /Time Strike/.test(panel[0]) && /Quick Hands/i.test(await page.locator('.char-upgrades').innerText()), await page.locator('.char-upgrades').innerText());
        await shot('skills-02-characters');
      }
      await page.locator(`.char-card[data-id="${id}"]`).click();
      await see((n) => document.querySelector('.char-card') === null || document.querySelector('.char-card').offsetParent === null, id);
    }
    check(`${id} carries the ${weapon}`, await drawn(`weapon:${weapon}`, 20000));
    check(`${id} has all three skills`, (await combat()).skills.map((k) => k.name).join() === names.join());
    await sleep(500);
    await page.keyboard.press('KeyR');
    check(`${id}: R uses ${names[0]}`, await see(() => window.__timefold.combat().skills[0].ready < 1, null, 4000) && (!effects.skill || await drawn(effects.skill)));
    await shot(`skills-03-${id}-skill`);
    await sleep(400);
    const showing = drawn(effects.guard, 6000); // watch first: Kael's counter lasts half a second
    await sleep(100);
    await page.keyboard.press('KeyG');
    check(`${id}: G uses ${names[1]} and it shows`, await showing && await see(() => window.__timefold.combat().skills[1].ready < 1, null, 4000));
    await shot(`skills-04-${id}-guard`);
    await sleep(400);
    check(`${id}: holding F uses ${names[2]}`, await hold('KeyF') && (!effects.power || await drawn(effects.power)));
    await shot(`skills-05-${id}-power`);
    await sleep(300);
  }
  await page.close();
}

async function fight() {
  const page = watch(await (await browser.newContext(DESK)).newPage());
  const { tf, combat, see, shot, open, drawn } = tools(page);
  await open(8, { completedLevels: DONE(7), unlockedCharacters: ['aaron'], storyFlags: TAUGHT });
  await tf('teleport(111, 1)');
  check('The Crystal Stalker raises its shell', await see(() => window.__timefold.combat().enemies[0]?.shielded, null, 30000));
  let broke = false;
  for (let k = 0; k < 6 && !broke; k++) {
    await see(() => window.__timefold.combat().enemies[0]?.shielded && window.__timefold.combat().skills[2].ready >= 1, null, 12000);
    const e = (await combat()).enemies[0];
    if (!e) break;
    await tf(`teleport(${e.x - 1.5}, 1)`);
    await page.keyboard.press('KeyD');
    await page.keyboard.down('KeyF');
    broke = await see(() => { const x = window.__timefold.combat().enemies[0]; return x && !x.shielded && window.__timefold.combat().skills[2].ready < 1; }, null, 2500);
    await page.keyboard.up('KeyF');
  }
  await shot('skills-06-shell');
  check('Holding F breaks its shell', broke);
  await page.close();
}

async function phone() {
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'], viewport: { width: 800, height: 360 }, ...(SHOTS ? {} : { deviceScaleFactor: 1 }) });
  const page = watch(await ctx.newPage());
  const { tf, sleep, combat, see, shot, drawn, open } = tools(page);
  const visible = (s) => page.locator(s).isVisible();
  await open(4, { completedLevels: DONE(3), unlockedCharacters: ['aaron'] });
  check('Phone, Level 4: the spark button is there, the shield is not yet', await visible('.tbtn-skill') && !(await visible('.tbtn-guard')));
  const told = await see(() => { const h = document.querySelector('.hint'); return !h.classList.contains('hidden') && /New: Time Pulse/.test(h.textContent); }, null, 40000);
  const text = await page.locator('.hint').first().innerText();
  check('Phone: the lesson names the button', told && /spark button/i.test(text) && text.length <= 110, `${text} (${text.length})`);
  await open(7, { completedLevels: DONE(6), unlockedCharacters: ['aaron', 'aerin', 'kael'], storyFlags: TAUGHT });
  await sleep(500);
  check('Phone, Level 7: both buttons are there and the key row is not', await visible('.tbtn-skill') && await visible('.tbtn-guard') && !(await visible('.hud-skills')));
  const boxes = await page.evaluate(() => {
    const seen = [...document.querySelectorAll('.tbtn, .stick-zone .stick, .hud-panel, .minimap, .hint')].filter((e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && !e.classList.contains('hidden'));
    // the interact button is only shown beside something to use, but must have room
    const b = seen.map((e) => { const r = e.getBoundingClientRect(); return { n: e.className, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2, w: r.width, l: r.left, t: r.top, R: r.right, B: r.bottom, round: e.classList.contains('tbtn') }; }).filter((x) => x.w > 0);
    const bad = [];
    b.forEach((p, i) => b.slice(i + 1).forEach((q) => {
      const hit = p.round && q.round ? Math.hypot(p.x - q.x, p.y - q.y) < p.r + q.r - 1 : p.round !== q.round && p.l < q.R && q.l < p.R && p.t < q.B && q.t < p.B;
      if (hit) bad.push(`${p.n} × ${q.n}`);
    }));
    const small = b.filter((x) => x.round && x.w < 38).map((x) => `${x.n} ${Math.round(x.w)}`);
    const off = b.filter((x) => x.round && (x.l < 0 || x.t < 0 || x.R > innerWidth || x.B > innerHeight)).map((x) => x.n);
    return { bad, small, off, count: b.filter((x) => x.round).length };
  });
  check('Phone: no button overlaps another, all on screen and big enough', !boxes.bad.length && !boxes.small.length && !boxes.off.length, JSON.stringify(boxes));
  await page.locator('.tbtn-skill').tap();
  check('Phone: tapping the spark uses Time Pulse', await see(() => window.__timefold.combat().skills[0].ready < 1, null, 4000));
  await page.locator('.tbtn-guard').tap();
  check('Phone: tapping the shield guards', await see(() => window.__timefold.combat().casts.guard !== null, null, 4000) && await drawn('guard', 2000));
  await shot('skills-07-phone');
  const b = await page.locator('.tbtn-attack').boundingBox();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
  const strong = await see(() => window.__timefold.combat().skills[2].ready < 1, null, 6000);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('Phone: holding the blade button uses Time Strike', strong);
}

const ONLY = process.argv.find((a) => a.startsWith('--part='))?.slice(7);
const part = async (name, fn) => (!ONLY || ONLY === name) && fn().catch((e) => check(`${name} ran without exceptions`, false, String(e).split('\n')[0]));
// two pages at a time: more would slow the game down and make its timing unreliable
await Promise.all([part('Lessons', lessons).then(() => part('Fight', fight)), part('Party', party).then(() => part('Phone', phone))]);
check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
stopServer();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
