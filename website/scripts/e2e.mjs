// End-to-end check of the built site (dist/) in headless Chromium.
// Usage: npm run build && npm run e2e
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright'); // preinstalled globally; not a project dependency
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const PORT = 4279; // not one of the game suites' ports, so both can run at once
const BASE = `http://localhost:${PORT}/`;
const SHOTS = 'docs/screenshots';
mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'pipe' });
await new Promise((res, rej) => {
  process.on('exit', () => server.kill());
  const t = setTimeout(() => rej(new Error('preview server did not start')), 20000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); res(); } });
});

let pass = 0, fail = 0;
/** The recorded line the hero speaks after sound number n; whether these words come up on screen. */
const heard = (p, n, who) => p.waitForFunction(([k, w]) => window.__sounds.slice(k).find((x) => x.src.includes(`audio/characters/${w}/${w}_`) && x.duration > 0.5)?.src.split('/').pop(), [n, who], { timeout: 10000 }).then((x) => x.jsonValue(), () => null);
const says = (p, words) => p.waitForFunction((w) => document.querySelector('[data-testid="subtitle"]')?.textContent.includes(w), words, { timeout: 8000 }).then(() => true, () => false);

const check = (name, ok, extra = '') => {
  if (ok) { pass++; console.log(`  PASS  ${name}  (${Math.round(performance.now() / 1000)} s)`); } else { fail++; console.log(`  FAIL  ${name} ${extra}`); }
};
/** Where the 3D map's camera is: "centre x,centre y,zoom" on the map. */
const viewOf = (page) => page.$eval('.map-land', (e) => e.dataset.at ?? '');
const mapReady = (page) => page.waitForFunction(() => document.querySelector('.map-land')?.classList.contains('ready') && document.querySelector('.map-land').dataset.at, null, { timeout: 60000 });
/** The camera has arrived (software drawing in this test is slow, so a fixed wait would guess). */
const arrived = async (page) => { await page.waitForTimeout(250); await page.waitForFunction(() => document.querySelector('.map-land')?.dataset.still === 'true', null, { timeout: 30000 }); };
const BUILT = Number(/BUILT = (\d+)/.exec(readFileSync('../game/src/progression/journey.ts', 'utf8'))[1]);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// The title screen waits for a tap the first time the app opens in a tab.
const enter = async (page) => {
  await page.waitForSelector('#boot.ready', { timeout: 90000 });
  await page.click('#boot');
  await page.waitForFunction(() => document.getElementById('boot').hidden, null, { timeout: 5000 });
};
/** Pairs of lobby controls that touch each other or run off the screen. */
const clashes = (page) => page.evaluate(() => {
  const sel = ['.lb-profile', '.lb-wallet', '.lb-goal', '.lb-sys', '.lb-menu', '.lb-party', '.lb-hero', '.lb-play'];
  const el = Object.fromEntries(sel.map((q) => [q, document.querySelector(q)]));
  const b = sel.map((q) => [q, el[q]?.getBoundingClientRect()]).filter(([, x]) => x);
  const bad = b.filter(([, x]) => x.left < 0 || x.top < 0 || x.right > innerWidth + 0.5 || x.bottom > innerHeight + 0.5).map(([q]) => `${q} off screen`);
  b.forEach(([q, x], i) => b.slice(i + 1).forEach(([w, y]) => { if (!el[q].contains(el[w]) && !el[w].contains(el[q]) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) bad.push(`${q} × ${w}`); }));
  return bad;
});
/** A saved game, written the way the game writes it. */
const SAVE = { version: 2, completedLevels: [1, 2, 3], unlockedCharacters: ['aaron', 'aerin'], timeShards: 7, collectibles: { a: true, b: true, c: false }, achievements: ['time-core', 'aerin'],
  records: { 'ch1-waking-grove': { best: 83.44, route: 2, stars: ['explorer', 'unbroken', 'racer'] }, 'proto-forest-gate': { best: 190, route: 2, stars: ['unbroken'] } } };
const putSave = (page, save) => page.evaluate((v) => new Promise((res, rej) => {
  const rq = indexedDB.open('timefold');
  rq.onsuccess = () => { const db = rq.result; const t = db.transaction('saves', 'readwrite'); t.objectStore('saves').put(v, 'slot1'); t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error); };
  rq.onerror = () => rej(rq.error);
}), save);

// Software WebGL so the three.js character viewer renders headless.
// this machine draws 3D in software: the pages are told it is a weak device, so Auto picks Low graphics
const launch = async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const plain = browser.newContext.bind(browser);
  browser.newContext = async (o) => { const c = await plain(o); await c.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 })); return c; };
  return browser;
};
const ignorable = (u) => /\/audio\/characters\//.test(u); // a voice line cut short by the next one aborts its request
try {
  // Two lanes at once: the desktop walk, and the phone and special cases. Each has its own browser (full screen belongs to one window).
  const desktop = async () => {
  const browser = await launch();
  // ---------- Desktop ----------
  console.log('Desktop 1440×900');
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  // leaving a page cuts off its music or sound downloads: that is expected, any other failure is not
  const cutSound = (r) => r.url().endsWith('.mp3') && r.failure()?.errorText === 'net::ERR_ABORTED';
  page.on('requestfailed', (r) => { if (!ignorable(r.url()) && !cutSound(r)) errors.push(`request failed: ${r.url()} ${r.failure()?.errorText}`); });

  // The app opens on the title screen: real progress, then "Tap to begin".
  await page.addInitScript(() => { // the last pointer events, printed if a drag check fails
    window.__ev = [];
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'dragstart', 'blur', 'click']) {
      window.addEventListener(t, (e) => {
        window.__ev.push([Math.round(performance.now()), t, e.target?.className?.baseVal ?? e.target?.className ?? '', `b${e.buttons}`, e.clientX, e.clientY].join(' '));
        if (window.__ev.length > 24) window.__ev.shift();
      }, true);
    }
  });
  await page.addInitScript(() => {
    window.__bar = [];
    document.addEventListener('DOMContentLoaded', () => {
      const b = document.querySelector('.bt-bar'); // not on the game's own page
      if (b) new MutationObserver(() => window.__bar.push(Number(b.getAttribute('aria-valuenow')))).observe(b, { attributes: true });
    });
  });
  await page.addInitScript(() => { // what the title sound does, and how far it is from the picture
    const play = HTMLAudioElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this.tagName === 'AUDIO') (window.__sounds ??= []).push(this); return play.call(this); };
  });
  await page.goto(BASE);
  check('while loading, the title picture is up', await page.isVisible('.bt-hero') && await page.isVisible('.bt-bar'));
  await page.waitForSelector('#boot.ready', { timeout: 90000 });
  const bar = await page.evaluate(() => window.__bar);
  check('opening screen: the bar only moves forward and ends at 100', bar.length > 2 && bar.every((v, i) => i === 0 || v >= bar[i - 1]) && bar.at(-1) === 100, bar.join(' '));
  check('opening screen: waits on "Tap to begin"', await page.isVisible('.bt-begin') && !(await page.isVisible('.bt-bar')));
  const runs = (sel) => page.waitForSelector(sel, { timeout: 15000 }).then((h) => h.evaluate(async (v) => {
    const t = v.currentTime; await new Promise((r) => setTimeout(r, 400));
    return { file: v.currentSrc.split('/').pop(), moves: v.currentTime !== t, w: v.videoWidth, secs: v.duration, muted: v.muted, loop: v.loop };
  })).catch((e) => ({ err: String(e) }));
  const burst = await runs('#boot.intro .bt-video.on');
  await page.screenshot({ path: `${SHOTS}/18a-title-intro.png` });
  check('the intro comes first, 3.6 seconds long: plays once', burst.file === 'title-intro.webm' && burst.moves && Math.abs(burst.secs - 3.6) < 0.1 && burst.w === 1280 && burst.muted && !burst.loop, JSON.stringify(burst));
  const snd = await page.evaluate(() => {
    const a = window.__sounds?.[0], v = document.querySelector('.bt-video');
    return { n: window.__sounds?.length, file: a?.currentSrc.split('/').pop(), on: a && !a.paused, secs: a?.duration, apart: a && !v.ended ? +(a.currentTime - v.currentTime).toFixed(2) : null };
  });
  check('the entrance has its sound, in step with the picture', snd.n === 1 && snd.file === 'title.mp3' && snd.on && snd.secs > 6 && (snd.apart === null || Math.abs(snd.apart) < 0.25), JSON.stringify(snd));
  await page.waitForSelector('#boot:not(.intro)', { timeout: 40000 });
  await page.waitForTimeout(1500);
  const idle = await runs('.bt-video.on:last-of-type');
  check('then the title picture loops with "Tap to begin"', idle.file === 'title-loop.webm' && idle.moves && idle.loop && await page.evaluate(() => getComputedStyle(document.querySelector('.bt-begin')).opacity > 0.4), JSON.stringify(idle));
  const t1 = await page.screenshot(); await page.waitForTimeout(700); const t2 = await page.screenshot({ path: `${SHOTS}/18-title.png` });
  check('title picture is moving', !t1.equals(t2));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('boot').hidden, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(600);
  check('the title sound stops when the lobby opens', await page.evaluate(() => window.__sounds[0].paused));
  const music = await page.waitForFunction(() => window.__sounds.find((s) => s.src.endsWith('lobby-theme.mp3') && !s.paused && s.volume > 0.05), null, { timeout: 10000 }).then(() => true, () => false);
  check('then the lobby has its own music', music);
  check('a key (or tap) opens the lobby', await page.evaluate(() => document.getElementById('boot').hidden));

  // Home is the Chrono Sanctum lobby: one character in full view and the controls along the edges.
  await page.waitForSelector('[data-testid="lobby"][data-stage="ready"]', { timeout: 90000 });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${SHOTS}/00-lobby.png` });
  check('home is the lobby with a 3D scene', !!(await page.$('[data-testid="lobby-scene"] canvas')));
  const menu = await page.$$eval('.lb-menu button', (e) => e.map((x) => x.textContent.trim()));
  check('lobby menu: Missions, World Map, Chapters, Characters', JSON.stringify(menu) === '["Missions","World Map","Chapters","Characters"]', JSON.stringify(menu));
  check('no icon rail or mini-map on the lobby', !(await page.$('.side-nav')) && !(await page.$('[data-testid="minimap"]')));
  check('lobby controls do not touch each other', (await clashes(page)).length === 0, (await clashes(page)).join(', '));
  check('TIMEFOLD logo image shown', await page.$eval('.brand-logo', (i) => i.complete && i.naturalWidth > 0));
  check('full screen button next to the sound button', await page.isVisible('[data-testid="fullscreen-toggle"]'));
  await page.click('[data-testid="fullscreen-toggle"]');
  await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
  check('full screen button enters full screen', await page.evaluate(() => !!document.fullscreenElement)
    && (await page.getAttribute('[data-testid="fullscreen-toggle"]', 'aria-pressed')) === 'true');
  await page.click('[data-testid="fullscreen-toggle"]');
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
  check('pressing it again leaves full screen', await page.evaluate(() => !document.fullscreenElement)
    && (await page.getAttribute('[data-testid="fullscreen-toggle"]', 'aria-pressed')) === 'false');
  check('player card: name and level', /Explorer/.test(await page.textContent('[data-testid="lobby-profile"]')) && /Level 1/.test(await page.textContent('[data-testid="lobby-profile"]')));
  check('new player: no stars, no shards, and a first goal for Level 1', (await page.textContent('[data-testid="lobby-wallet"]')) === '00' && /Goal · Level 1/.test(await page.textContent('[data-testid="lobby-goal"]')));
  check('the lobby place is loaded', await page.evaluate(() => document.querySelector('.lobby-place img').naturalWidth > 2000));
  check('no party buttons while Aaron travels alone', !(await page.$('[data-testid="lobby-roster"]')));
  check('only Aaron is in the scene', (await page.getAttribute('[data-testid="lobby-scene"]', 'data-shown')) === 'aaron');
  check('Aaron stands in the centre', (await page.textContent('[data-testid="hero-plate"]')).includes('Aaron'));
  check('Play Game names its target (new game, Level 1)', /Level 1/.test(await page.textContent('[data-testid="play-detail"]')));
  const sc = await page.$('[data-testid="lobby-scene"]');
  const s1 = await sc.screenshot(); await page.waitForTimeout(800); const s2 = await sc.screenshot();
  check('lobby scene renders and animates', s1.length > 50000 && !s1.equals(s2), `${s1.length} bytes`);
  // tapping the hero: they say their next line and act it out
  const n0 = await page.evaluate(() => window.__sounds.length);
  const mid = page.viewportSize();
  await page.mouse.click(mid.width / 2, mid.height / 2);
  check('tapping Aaron in the lobby: he introduces himself', await says(page, "I'm Aaron"));
  check('his recorded voice plays', (await heard(page, n0, 'aaron')) === 'aaron_intro.mp3');
  await page.screenshot({ path: `${SHOTS}/00b-lobby-speaking.png` });
  await page.mouse.click(mid.width / 2, mid.height / 2);
  check('tapping again: his power is next', await says(page, 'Time Shift'));
  check('the lobby has no voice button or panel', !(await page.$('[data-testid="lobby-panel"], [data-testid="voice-btn"]')));
  await page.click('[data-testid="hero-plate"]');
  await page.waitForTimeout(300);
  check('the name under the hero opens their skills and story', page.url().endsWith('#/characters/aaron') && !!(await page.$('[data-testid="skills"]')) && !!(await page.$('[data-testid="story"]')));
  await page.goto(`${BASE}#/`);
  await page.waitForSelector('[data-testid="lobby-map"]');
  await page.click('[data-testid="lobby-map"]');
  await page.waitForTimeout(300);
  check('World Map opens the full map', page.url().endsWith('#/map'));
  await page.waitForSelector('[data-level="50"]');
  await mapReady(page);
  check('the map is the 3D land, not the painted picture', await page.$eval('.map-land', (e) => e.dataset.mode) === '3d' && !(await page.$('.map-art')));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/01-world-map.png` });

  check('8 region labels', (await page.$$('[data-region]')).length === 8);
  check('exactly 50 level markers', (await page.$$('[data-level]')).length === 50);
  const states = await page.$$eval('[data-level]', (els) => els.map((e) => [Number(e.dataset.level), e.dataset.state]));
  const byState = (s) => states.filter(([, st]) => st === s).map(([n]) => n);
  check('new player: Level 1 is current, the other built levels locked (game unlock rule)', JSON.stringify(byState('current')) === '[1]'
    && JSON.stringify(byState('locked')) === JSON.stringify(range(2, BUILT)), JSON.stringify({ c: byState('current'), l: byState('locked') }));
  check('No level is marked coming soon: some are built, the rest planned', byState('comingSoon').length === 0);
  check('the levels not built yet are planned', JSON.stringify(byState('planned')) === JSON.stringify(range(BUILT + 1, 50)));
  check('nothing completed without a saved game', byState('completed').length === 0);
  check('journey overview shows how many are built', (await page.textContent('[data-testid="built-count"]'))?.includes(String(BUILT)));
  check('world intro panel shown', !!(await page.$('[data-panel="world"]')));

  // Region selection
  const before = await viewOf(page);
  await page.click('[data-region="echo-caverns"]');
  await page.waitForSelector('[data-panel="region"]');
  await arrived(page);
  check('region click → region panel', (await page.textContent('[data-panel="region"]'))?.includes('Echo Caverns'));
  check('region click → URL #/map/region/echo-caverns', page.url().endsWith('#/map/region/echo-caverns'));
  check('region focus moves the map', (await viewOf(page)) !== before);
  check('region panel lists 8 level chips (12–19)', (await page.$$('[data-panel="region"] .level-chips button')).length === 8);
  await page.screenshot({ path: `${SHOTS}/02-region-echo-caverns.png` });

  // Level selection (developed). The forest is off-screen while Echo Caverns is focused: zoom out first.
  await page.click('button[aria-label="Show the whole map"]');
  await arrived(page);
  await page.click('[data-region="ancient-forest"]');
  await arrived(page);
  await page.click('[data-level="3"]');
  await page.waitForSelector('[data-panel="level"]');
  await arrived(page);
  const l3 = await page.textContent('[data-panel="level"]');
  check('level 3 panel shows name and reward', l3.includes('The Thornwood') && l3.includes('Aerin joins the party'), l3.slice(0, 200));
  check('level URL', page.url().endsWith('#/map/level/3'));
  await page.screenshot({ path: `${SHOTS}/03-level-3.png` });

  // Undeveloped level
  await page.goto(`${BASE}#/map/level/30`);
  await page.waitForSelector('[data-panel="level"]');
  await arrived(page);
  const l30 = await page.textContent('[data-panel="level"]');
  check('level 30 panel says not designed / planned', /Not designed yet/i.test(l30) && /Planned/i.test(l30));
  check('level 30 does not claim to be playable', !/playable in the game/i.test(l30));
  await page.screenshot({ path: `${SHOTS}/04-level-30-planned.png` });

  // Back navigation (panel back button, then browser Back)
  await page.click('[data-panel="level"] .back');
  await page.waitForTimeout(400);
  check('panel Back from level 30 → its region (Time Lab)', page.url().endsWith('#/map/region/time-lab'));
  await page.goBack();
  await page.waitForTimeout(400);
  check('browser Back returns to level 30', page.url().endsWith('#/map/level/30'));

  // Drag + zoom
  await page.goto(`${BASE}#/map`);
  await mapReady(page);
  await arrived(page);
  const vp = await page.$('[data-testid="map-viewport"]');
  const box = await vp.boundingBox();
  await page.click('button[aria-label="Zoom in"]');
  await arrived(page);
  const z1 = await viewOf(page);
  const scaleOf = (t) => Number(t.split(',')[2]);
  check('zoom in increases scale', scaleOf(z1) > scaleOf(before), `${before} → ${z1}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 200, box.y + box.height / 2 - 80, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction((t) => document.querySelector('.map-land').dataset.at !== t, z1, { timeout: 3000 }).catch(() => {});
  const d1 = await viewOf(page);
  check('drag pans the map', d1 !== z1, `${z1} → ${d1}\n${await page.evaluate(() => window.__ev.join('\n'))}`);
  check('drag does not select anything', page.url().endsWith('#/map'));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 400);
  await arrived(page);
  check('wheel zooms out', scaleOf(await viewOf(page)) < scaleOf(d1));
  await page.click('button[aria-label="Show the whole map"]');
  await arrived(page);

  await page.click('[data-testid="minimap-close"]');
  await page.waitForTimeout(300);
  check('Close map returns to the lobby', page.url().endsWith('#/'), page.url());

  // Settings and Profile from the lobby
  await page.click('[data-testid="lobby-settings"]');
  await page.waitForSelector('[data-testid="settings"]');
  const navBoxes = await page.$$eval('[data-nav]', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { nav: e.dataset.nav, x: r.x, y: r.y, w: r.width, text: e.textContent.trim(), label: e.getAttribute('aria-label') }; }));
  check('other pages: the rail has exactly Settings, Chapters, Characters', JSON.stringify(navBoxes.map((b) => b.nav)) === '["settings","chapters","characters"]', JSON.stringify(navBoxes.map((b) => b.nav)));
  check('rail is thin, icon-only, on the left, Settings on top', navBoxes.every((b, i) => b.x < 40 && b.w <= 60 && b.text === '' && !!b.label && (i === 0 || b.y > navBoxes[i - 1].y))
    && (await page.$eval('.side-nav', (n) => n.getBoundingClientRect().width)) <= 72, JSON.stringify(navBoxes));
  await page.goto(`${BASE}#/`);
  await page.waitForSelector('[data-testid="lobby-profile"]');
  check('coming back to the lobby does not show the title again', await page.evaluate(() => document.getElementById('boot').hidden));
  await page.click('[data-testid="lobby-profile"]');
  await page.waitForSelector('.profile-page');
  check('player card opens the profile', page.url().endsWith('#/profile'));
  check('Rubies wait until Level 12', /From Level 12/.test(await page.textContent('[data-testid="ruby-badge"]')));
  check('new player: six badges, none earned', (await page.$$('.pf-badges li')).length === 6 && (await page.$$('.pf-badges li.got')).length === 0);
  await page.fill('.pf-name input', ' Rin  the Bold and Brave');
  await page.click('.pf-name button[type="submit"]');
  await page.waitForTimeout(600); // let the tap sound finish before the page goes away
  await page.reload();
  await page.waitForSelector('.profile-page');
  check('player name is tidied, kept and survives a reload', (await page.inputValue('.pf-name input')) === 'Rin the Bold', await page.inputValue('.pf-name input'));
  await page.goto(`${BASE}#/map`);
  await page.waitForTimeout(300);

  // Navigation
  for (const p of ['chapters', 'characters', 'settings']) {
    await page.click(`[data-nav="${p}"]`);
    await page.waitForTimeout(250);
    const ok = page.url().endsWith(`#/${p}`);
    if (p === 'chapters') {
      check('Chapters shows 8 cards', ok && (await page.$$('.chapter-card')).length === 8);
      await page.screenshot({ path: `${SHOTS}/05-chapters.png`, fullPage: true });
    } else if (p === 'characters') {
      check('Characters page shows the 9-card roster', ok && (await page.$$('[data-character]')).length === 9);
    } else if (p === 'settings') {
      const groups = await page.$$eval('.set-group h2', (e) => e.map((x) => x.textContent));
      check('Settings has Audio, Graphics, Display, Controls, Language, Accessibility',
        ok && ['Audio', 'Graphics', 'Display', 'Controls', 'Language', 'Accessibility'].every((g) => groups.some((t) => t.includes(g))), JSON.stringify(groups));
      await page.screenshot({ path: `${SHOTS}/06-settings.png`, fullPage: true });
      await page.click('[data-setting="fullscreen"] [data-value="on"]');
      await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
      check('Settings › Display › Full screen: On enters full screen', await page.evaluate(() => !!document.fullscreenElement));
      await page.click('[data-setting="fullscreen"] [data-value="off"]');
      await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 }).catch(() => {});
      check('Full screen: Off leaves it', await page.evaluate(() => !document.fullscreenElement));
    }
  }
  await page.goto(`${BASE}#/lore`);
  await page.waitForTimeout(250);
  check('unlinked pages still answer with an honest Coming Soon', /Coming soon/i.test(await page.textContent('[data-soon="lore"]').catch(() => '')));

  // Characters section
  await page.goto(`${BASE}#/characters`);
  await page.waitForSelector('[data-testid="details"]');
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  check('Characters defaults to Aaron, owned', (await page.textContent('[data-testid="details"] h2')) === 'Aaron'
    && (await page.textContent('[data-character="aaron"]')).includes('Owned') && (await page.textContent('[data-testid="use-hero"]')) === 'In your lobby');
  const counts = {};
  for (const f of ['all', 'owned', 'locked', 'ultra', 'powerful', 'moderate', 'basic', 'story']) {
    await page.selectOption('[data-testid="roster-filter"]', f);
    counts[f] = (await page.$$('[data-character]')).length;
  }
  check('filter counts 9/1/8/1/2/1/1/4', JSON.stringify(Object.values(counts)) === '[9,1,8,1,2,1,1,4]', JSON.stringify(counts));
  await page.selectOption('[data-testid="roster-filter"]', 'all');
  const greeting = page.waitForFunction(() => document.querySelector('[data-testid="subtitle"]')?.textContent.includes('I am Solaris') && document.querySelector('[data-testid="subtitle"]').textContent, null, { timeout: 60000 }).then((x) => x.jsonValue(), () => ''); // watched from the start: it is short
  await page.click('[data-character="solaris"]');
  await page.waitForTimeout(300);
  check('selecting Solaris updates URL, showcase and details', page.url().endsWith('#/characters/solaris')
    && (await page.getAttribute('[data-testid="showcase"]', 'aria-label')) === 'Solaris showcase' && (await page.textContent('[data-testid="details"] h2')) === 'Solaris');
  const skills = await page.$$eval('[data-testid="skills"] h4', (e) => e.map((x) => x.textContent));
  check('Solaris has exactly Radiant Burst + Light Dominion', JSON.stringify(skills) === '["Radiant Burst","Light Dominion"]', JSON.stringify(skills));
  check('unlock disabled before Level 12, with the reason', await page.isDisabled('[data-testid="unlock-btn"]')
    && (await page.textContent('[data-testid="unlock-reason"]')).includes('Level 12'));
  await page.waitForFunction(() => document.querySelector('[data-testid="showcase"]')?.dataset.state !== 'loading', null, { timeout: 60000 });
  check('Solaris 3D model loads (WebGL canvas, with his signature move)', (await page.getAttribute('[data-testid="showcase"]', 'data-state')) === 'ready'
    && !!(await page.$('[data-testid="stage-3d"] canvas')) && (await page.getAttribute('[data-testid="showcase"]', 'data-clips')).includes('power'));
  const greeted = await greeting;
  check('choosing Solaris: he introduces himself', greeted.includes('I am Solaris'), greeted);
  check('sound on by default: the line does not say it is off', !!greeted && !greeted.includes('Sound is off'));
  const stageEl = await page.$('[data-testid="stage-3d"]');
  const f1 = await stageEl.screenshot(); await page.waitForTimeout(700); const f2 = await stageEl.screenshot();
  check('3D canvas is rendering and animating (frames differ)', f1.length > 20000 && !f1.equals(f2), `${f1.length} bytes`);
  await page.screenshot({ path: `${SHOTS}/09-characters-solaris.png` });
  check('no voice buttons, tabs or view buttons on the page', !(await page.$('[data-testid="voice-btn"], [data-tab], .view-modes, .line-play')));
  const n1 = await page.evaluate(() => window.__sounds.length);
  const spot = await page.$eval('[data-testid="showcase"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(spot.x, spot.y);
  check('tapping Solaris: his power line shows', await says(page, 'Radiant Burst'));
  check('tapping Solaris: his recorded voice plays', (await heard(page, n1, 'solaris')) === 'solaris_ability_1.mp3');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/13-characters-solaris-power.png` });
  await page.click('[data-testid="story-more"]');
  check('Full story opens in place of the skills', !(await page.$('[data-testid="skills"]')) && (await page.$$('[data-testid="story"] p')).length > 1);
  await page.click('[data-testid="story-more"]');
  check('and closes back to the skills', !!(await page.$('[data-testid="skills"]')));
  await page.click('[data-character="darius"]');
  await page.waitForTimeout(250);
  check('Darius: free, joins through the story at Level 15', (await page.textContent('[data-testid="recruit"]')).includes('Level 15'));
  await page.screenshot({ path: `${SHOTS}/10-characters-darius.png` });
  const hello = page.waitForFunction(() => document.querySelector('[data-testid="subtitle"]')?.textContent.includes("I'm Aaron"), null, { timeout: 60000 }).then(() => true, () => false);
  await page.goto(`${BASE}#/characters/ghost`);
  await page.waitForTimeout(250);
  check('unknown character id falls back to Aaron', (await page.textContent('[data-testid="details"] h2')) === 'Aaron');
  await page.waitForFunction(() => document.querySelector('[data-testid="showcase"]')?.dataset.state !== 'loading', null, { timeout: 60000 });
  check('Aaron: 3D model loads (idle animation)', (await page.getAttribute('[data-testid="showcase"]', 'data-state')) === 'ready');
  check('Aaron has a voice too', await hello);

  // Every model and voice file is served
  const ids = ['aaron', 'aerin', 'kael', 'nyra', 'solaris', 'vexa', 'orion', 'lyra', 'darius'];
  let models = 0;
  for (const id of ids) { const r = await page.request.get(`${BASE}models/characters/${id}.glb`); if (r.ok() && (await r.body()).length > 500000) models++; }
  check('9 character GLB models served', models === 9, `${models}/9`);
  let clips = 0;
  for (const id of ids) for (const k of ['intro', 'ability_1', 'ability_2', 'story', 'idle', 'select']) {
    if (k === 'ability_2' && ['aerin', 'kael', 'nyra'].includes(id)) continue; // one skill each
    const r = await page.request.get(`${BASE}audio/characters/${id}/${id}_${k}.mp3`);
    if (r.ok() && (await r.body()).length > 5000) clips++;
  }
  check('51 voice clips served', clips === 51, `${clips}/51`);

  // Sound toggle (on by default, persists)
  await page.click('[data-nav="settings"]');
  const soundOnBtn = '[data-setting="sound"] [data-value="on"]';
  check('sound on by default', (await page.getAttribute(soundOnBtn, 'aria-pressed')) === 'true');
  await page.click('[data-setting="sound"] [data-value="off"]');
  await page.click(soundOnBtn);
  check('sound setting saved', (await page.evaluate(() => localStorage.getItem('timefold-site:sound'))) === 'on');
  check('nav sound toggle reflects it', (await page.getAttribute('[data-testid="sound-toggle"]', 'aria-pressed')) === 'true');
  await page.reload();
  await page.waitForSelector('[data-testid="settings"]');
  check('sound setting survives reload', (await page.getAttribute(soundOnBtn, 'aria-pressed')) === 'true');
  await page.click('[data-testid="sound-toggle"]');
  check('nav toggle turns sound off', (await page.evaluate(() => localStorage.getItem('timefold-site:sound'))) === 'off');

  // Game settings are written into the game's own save in this browser
  await page.click('[data-setting="graphics"] [data-value="low"]');
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-testid="settings-status"]')?.textContent ?? ''));
  const saved = await page.evaluate(() => new Promise((res) => {
    const rq = indexedDB.open('timefold');
    rq.onsuccess = () => { const g = rq.result.transaction('saves').objectStore('saves').get('slot1'); g.onsuccess = () => res(g.result); g.onerror = () => res(null); };
    rq.onerror = () => res(null);
  }));
  check('Graphics: Low is stored in the game save (slot1)', saved?.settings?.graphics === 'low' && saved?.version === 2, JSON.stringify(saved?.settings));
  await page.reload();
  await page.waitForSelector('[data-testid="settings"]');
  await page.waitForTimeout(300);
  check('game setting survives reload', (await page.getAttribute('[data-setting="graphics"] [data-value="low"]', 'aria-pressed')) === 'true');
  await page.click('[data-setting="graphics"] [data-value="auto"]');
  await page.waitForTimeout(200);

  // Chapters "View on map"
  await page.click('[data-nav="chapters"]');
  await page.click('.chapter-card:nth-child(6) button');
  await page.waitForTimeout(300);
  check('chapter card → region on map', page.url().endsWith('#/map/region/temporal-peaks'));

  await page.goto(`${BASE}#/chapters`);
  await page.waitForSelector('.chapter-card');
  const playable = await page.$$eval('[data-play-level]', (e) => e.map((x) => x.dataset.playLevel));
  check('Chapters: only Level 1 is playable for a new player', JSON.stringify(playable) === '["1"]', JSON.stringify(playable));
  await page.goto(`${BASE}#/map/level/1`);
  await page.waitForSelector('[data-panel="level"]');
  check('Level 1 panel has a Play button', !!(await page.$('[data-testid="play-level"]')));
  await page.goto(`${BASE}#/map/level/3`);
  await page.waitForTimeout(400);
  check('Level 3 panel: locked until Level 2 is finished (no Play button)', !(await page.$('[data-testid="play-level"]'))
    && (await page.textContent('[data-panel="level"]')).includes('Locked — finish Level 2'));

  // Audio files exist
  for (const n of ['tap', 'region', 'level', 'locked', 'panel', 'zoom', 'lobby-theme']) {
    const r = await page.request.get(`${BASE}audio/${n}.mp3`);
    check(`audio/${n}.mp3 served`, r.ok() && (await r.body()).length > 1000);
  }

  check('no console errors / failed requests (desktop)', errors.length === 0, errors.join(' | '));

  // Play Game: the lobby hands Level 1 to the game, which starts it straight away
  const gerr = [];
  page.on('pageerror', (e) => gerr.push(String(e)));
  await page.goto(BASE);
  await page.waitForSelector('[data-testid="lobby"][data-stage="ready"]', { timeout: 90000 });
  await page.waitForFunction(() => document.getElementById('boot').hidden, null, { timeout: 90000 });
  check('no second "Tap to begin" in the same visit', true);
  await page.click('[data-testid="play-game"]');
  await page.waitForURL(/game\/index\.html\?level=1$/, { timeout: 15000 }).catch(() => {});
  check('Play Game opens the game at Level 1', /game\/index\.html\?level=1$/.test(page.url()), page.url());
  const started = await page.waitForSelector('.hud:not(.hidden)', { timeout: 90000 }).then(() => true).catch(() => false);
  check('the game starts Level 1 without its title menu', started && (await page.$eval('.overlay.menu', (m) => m.classList.contains('hidden')).catch(() => false)));
  check('the start request was consumed by the game', (await page.evaluate(() => sessionStorage.getItem('timefold:autostart'))) === null);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${SHOTS}/15-game-from-lobby.png` });
  // Back from the game with progress: the lobby and the profile show it
  await page.goto(`${BASE}#/chapters`);
  await page.waitForSelector('.chapter-card');
  await putSave(page, SAVE);
  await page.goto(`${BASE}#/profile`);
  await page.reload();
  await page.waitForSelector('.pf-badges li.got');
  const pf = await page.textContent('.profile-page');
  check('profile shows the real save', pf.includes(`3 of ${BUILT}`) && /Aaron, Aerin/.test(pf) && (await page.$$('.pf-badges li.got')).length === 2, pf.slice(0, 300));
  await page.waitForFunction(() => document.getElementById('boot').hidden);
  await page.screenshot({ path: `${SHOTS}/19-profile.png` });
  check('profile shows the rank and stars', /Trailfinder/.test(await page.textContent('[data-testid="pf-rank"]')) && pf.includes(`4 of ${BUILT * 3}`), pf.slice(0, 200));

  // Rubies: found from Level 12 on, spent once, after a clear question
  const RICH = { ...SAVE, completedLevels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rubies: 4, collectibles: { 'ch5-answering-dark:ruby-first': true }, keepMe: 'untouched' };
  const slot = () => page.evaluate(() => new Promise((res) => { const rq = indexedDB.open('timefold'); rq.onsuccess = () => { const q = rq.result.transaction('saves').objectStore('saves').get('slot1'); q.onsuccess = () => { rq.result.close(); res(q.result); }; }; }));
  await putSave(page, RICH);
  await page.goto(`${BASE}#/characters/solaris`);
  await page.reload();
  await page.waitForSelector('[data-testid="unlock-btn"]');
  await page.waitForFunction(() => /You have 4/.test(document.querySelector('[data-testid="unlock-reason"]').textContent));
  check('Solaris costs more than the wallet holds: no way to pay', await page.isDisabled('[data-testid="unlock-btn"]'));
  await page.click('[data-character="vexa"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="details"] h2').textContent === 'Vexa');
  await page.click('[data-testid="unlock-btn"]');
  check('unlocking asks first, says the price and what is left', /Unlock Vexa for/.test(await page.textContent('[data-testid="unlock-ask"]')) && /You keep 1/.test(await page.textContent('[data-testid="unlock-ask"]')), await page.textContent('[data-testid="unlock-ask"]'));
  await page.screenshot({ path: `${SHOTS}/22-unlock.png` });
  await page.click('[data-testid="unlock-no"]');
  check('Not now spends nothing', (await slot()).rubies === 4);
  await page.click('[data-testid="unlock-btn"]');
  await page.evaluate(() => { const b = document.querySelector('[data-testid="unlock-yes"]'); b.click(); b.click(); b.click(); });
  await page.waitForSelector('[data-testid="use-hero"]');
  const after = await slot();
  check('three quick taps pay once; the rest of the save is untouched', after.rubies === 1 && JSON.stringify(after.recruited) === '["vexa"]' && after.keepMe === 'untouched' && after.completedLevels.length === 11, JSON.stringify([after.rubies, after.recruited]));
  check('Vexa can stand in the lobby now', (await page.textContent('[data-character="vexa"]')).includes('Owned') && (await page.textContent('[data-testid="use-hero"]')) === 'Show in lobby');
  await page.reload();
  await page.waitForSelector('[data-testid="use-hero"]');
  await page.goto(`${BASE}#/`);
  await page.waitForSelector('[data-testid="lobby-rubies"]');
  check('the lobby shows the Rubies left', (await page.textContent('[data-testid="lobby-rubies"]')) === '1');
  await putSave(page, SAVE);
  await page.reload();

  // Missions: stars, best times and rank from the same save
  await page.goto(`${BASE}#/`);
  await page.click('[data-testid="lobby-missions"]');
  await page.waitForSelector('.missions-page');
  const row = (n) => page.locator(`[data-mission-level="${n}"]`);
  check('missions: rank and stars from the real save', (await page.textContent('[data-testid="ms-rank"]')) === 'Trailfinder' && (await page.textContent('[data-testid="ms-stars"]')) === `4 of ${BUILT * 3} stars · 6 more for Timekeeper`);
  check('missions: Level 1 shows three stars and its time', await row(1).locator('.ms-stars .got').count() === 3 && /Past Self 1:23\.4/.test(await row(1).innerText()), await row(1).innerText());
  const third = await row(3).innerText();
  await page.click('[data-chapter="2"]'); // Chapter 2 has its own tab
  check('missions: a level without a run says so; a locked one cannot be started', /No Past Self yet/.test(third) && /Complete Level 4 first/.test(await row(5).innerText()) && await row(5).locator('button').count() === 0);
  await page.screenshot({ path: `${SHOTS}/21-missions.png` });
  await page.goto(`${BASE}#/`);
  await page.waitForSelector('[data-testid="lobby"][data-stage="ready"]', { timeout: 90000 });
  check('with Aerin in the party: two party buttons, next is Level 4', (await page.$$('[data-testid="lobby-roster"] [data-char]')).length === 2
    && /Level 4/.test(await page.textContent('[data-testid="play-detail"]')));
  check('stars and shards come from the save', (await page.textContent('[data-testid="lobby-wallet"]')) === '47', await page.textContent('[data-testid="lobby-wallet"]'));
  await page.click('[data-testid="lobby-roster"] [data-char="aerin"]');
  await page.waitForTimeout(2500);
  check('tapping Aerin puts Aerin in the lobby', /Aerin/.test(await page.textContent('[data-testid="hero-plate"]')));
  check('only the chosen character is shown: Aerin, not Aaron', (await page.getAttribute('[data-testid="lobby-scene"]', 'data-shown')) === 'aerin');
  check('lobby controls still clear with a party', (await clashes(page)).length === 0, (await clashes(page)).join(', '));
  await page.screenshot({ path: `${SHOTS}/20-lobby-party.png` });
  check('no page errors in the game', gerr.length === 0, gerr.join(' | '));
  await ctx.close();

  await browser.close();
  };
  const phones = async () => {
  const browser = await launch();
  // ---------- Mobile ----------
  console.log('Mobile (Pixel 7)');
  const mctx = await browser.newContext({ ...devices['Pixel 7'] });
  const m = await mctx.newPage();
  const merr = [];
  m.on('pageerror', (e) => merr.push(String(e)));
  m.on('console', (x) => { if (x.type() === 'error') merr.push(x.text()); });
  await m.goto(BASE);
  await enter(m);
  await m.waitForSelector('[data-testid="lobby"][data-stage="ready"]', { timeout: 90000 });
  await m.waitForFunction(() => [...document.images].every((i) => i.complete));
  await m.waitForTimeout(2500);
  await m.screenshot({ path: `${SHOTS}/16-mobile-lobby.png` });
  check('mobile lobby: no horizontal overflow', (await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1);
  check('mobile lobby: controls do not touch each other', (await clashes(m)).length === 0, (await clashes(m)).join(', '));
  const small = await m.$$eval('.lobby button', (e) => e.map((x) => [x.getAttribute('aria-label') ?? x.textContent, x.getBoundingClientRect()]).filter(([, b]) => b.width < 40 || b.height < 40).map(([n]) => n));
  check('mobile lobby: every button is at least 40 px', small.length === 0, small.join(', '));
  const mv = m.viewportSize();
  await m.touchscreen.tap(mv.width / 2, mv.height / 2);
  check('mobile lobby: a tap on the hero makes them speak', await says(m, "I'm Aaron"));
  const gaps = await m.$eval('[data-testid="subtitle"]', (e) => { const r = e.getBoundingClientRect(); return [r.left, innerWidth - r.right]; });
  check('mobile lobby: the words fit the width', gaps.every((x) => x >= 0), gaps.join(' '));
  await m.screenshot({ path: `${SHOTS}/17-mobile-lobby-speaking.png` });
  await m.goto(`${BASE}#/missions`);
  await m.waitForSelector('.missions-page');
  check('missions: nothing runs off the side on mobile', await m.evaluate(() => [...document.querySelectorAll('.missions-page .frame, .ms-go')].every((e) => e.getBoundingClientRect().right <= innerWidth + 0.5)));
  await m.goto(`${BASE}#/profile`);
  await m.waitForSelector('.profile-page');
  check('profile: nothing runs off the side on mobile', await m.evaluate(() => [...document.querySelectorAll('.profile-page .frame')].every((e) => e.getBoundingClientRect().right <= innerWidth + 0.5)));
  await m.goto(`${BASE}#/map`);
  await m.waitForSelector('[data-level="50"]');
  await mapReady(m);
  await m.waitForTimeout(600);
  await m.screenshot({ path: `${SHOTS}/07-mobile-map.png` });
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal page overflow on mobile', overflow <= 1, `overflow ${overflow}px`);
  await m.goto(`${BASE}#/map`);
  await mapReady(m);
  await m.tap('[data-region="sunken-ruins"]');
  await m.waitForSelector('[data-panel="region"]');
  await arrived(m);
  check('tap region on mobile → panel', (await m.textContent('[data-panel="region"]')).includes('Sunken Ruins'));
  await m.tap('[data-level="6"]');
  await m.waitForSelector('[data-panel="level"]');
  await arrived(m);
  check('tap level on mobile → panel', (await m.textContent('[data-panel="level"]')).includes('Kael'));
  await m.screenshot({ path: `${SHOTS}/08-mobile-level-6.png`, fullPage: true });
  // Marker hit-size at default zoom
  const minHit = await m.$$eval('[data-level]', (els) => Math.min(...els.map((e) => e.getBoundingClientRect().width)));
  check('markers at least 22 px wide on mobile', minHit >= 22, `${minHit.toFixed(1)}px`);
  // Characters on mobile
  await m.goto(`${BASE}#/characters`);
  await m.waitForSelector('[data-testid="details"]');
  await m.waitForFunction(() => [...document.images].every((i) => i.complete));
  const coverflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('characters: the close button is whole on an upright phone', await m.$eval('[data-testid="page-close"]', (e) => e.getBoundingClientRect().right <= innerWidth));
  check('characters: no horizontal overflow on mobile', coverflow <= 1, `overflow ${coverflow}px`);
  await m.screenshot({ path: `${SHOTS}/11-mobile-characters.png` });
  await m.tap('[data-character="lyra"]');
  await m.waitForTimeout(900);
  check('tap Lyra on mobile → details + showcase scrolled into view', (await m.textContent('[data-testid="details"] h2')) === 'Lyra'
    && (await m.evaluate(() => Math.abs(document.querySelector('[data-testid="showcase"]').getBoundingClientRect().top) < 60)));
  await m.waitForFunction(() => document.querySelector('[data-testid="showcase"]')?.dataset.state !== 'loading', null, { timeout: 60000 });
  check('Lyra 3D model loads on mobile', (await m.getAttribute('[data-testid="showcase"]', 'data-state')) === 'ready');
  check('mobile mini-map visible', await m.isVisible('[data-testid="minimap"]'));
  await m.waitForTimeout(800);
  await m.screenshot({ path: `${SHOTS}/12-mobile-lyra.png` });
  check('no console errors (mobile)', merr.length === 0, merr.join(' | '));
  await mctx.close();

  // ---------- A phone held sideways, the way the game is played ----------
  console.log('Phone sideways (800×360)');
  const sctx = await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const sp = await sctx.newPage();
  await sp.goto(`${BASE}#/chapters`);
  await sp.waitForSelector('.chapter-card');
  await putSave(sp, { ...SAVE, completedLevels: [1, 2, 3, 4, 5, 6, 7], unlockedCharacters: ['aaron', 'aerin', 'kael', 'nyra'] });
  await sp.goto(BASE);
  await sp.reload();
  await enter(sp);
  await sp.waitForTimeout(1500);
  check('sideways: full party of four, controls clear of each other', (await sp.$$('[data-testid="lobby-roster"] [data-char]')).length === 4 && (await clashes(sp)).length === 0, (await clashes(sp)).join(', '));
  const covered = await sp.evaluate(() => { // the character: middle third, below the top bar and above the name
    const b = [...document.querySelectorAll('.lb-profile, .lb-goal, .lb-sys, .lb-menu button, .lb-party, .lb-play')].map((e) => e.getBoundingClientRect());
    return b.filter((r) => r.right > innerWidth * 0.36 && r.left < innerWidth * 0.64).length;
  });
  check('sideways: nothing in front of the character', covered === 0, String(covered));
  const menuBox = await sp.evaluate(() => { const r = document.querySelector('.lb-menu').getBoundingClientRect(); return [r.right / innerWidth, r.height > r.width]; });
  check('sideways: the menu is a column on the left', menuBox[0] < 0.25 && menuBox[1], String(menuBox));
  await sp.screenshot({ path: `${SHOTS}/21-phone-lobby.png` });
  await sctx.close();

  // ---------- Every page fits one screen ----------
  const fits = async ([name, width, height, touch]) => {
    const fctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    const fp = await fctx.newPage();
    await fp.goto(BASE);
    await enter(fp);
    const bad = [];
    for (const route of ['map', 'map/region/final-timeline', 'map/level/3', 'characters', 'missions', 'profile', 'settings', 'chapters']) {
      await fp.evaluate((r) => { location.hash = `#/${r}`; }, route);
      await fp.waitForTimeout(700);
      const b = await fp.evaluate(() => {
        const main = document.querySelector('main').getBoundingClientRect();
        const cards = [...document.querySelectorAll('.ms-list li, .chapter-card, .pf-grid > *, .info, .map-frame, .char-card, .set-grid')].filter((e) => e.offsetParent);
        const low = Math.max(main.bottom, ...cards.map((e) => e.getBoundingClientRect().bottom));
        return { page: document.scrollingElement.scrollHeight - innerHeight, wide: document.scrollingElement.scrollWidth - innerWidth, low: Math.round(low - innerHeight) };
      });
      if (b.page > 1 || b.wide > 1 || b.low > 1) bad.push(`${route} ${JSON.stringify(b)}`);
    }
    check(`${name} (${width}×${height}): all pages fit the screen, no page scrolling`, bad.length === 0, bad.join(' | '));
    await fctx.close();
  };
  await Promise.all([['phone sideways', 800, 360, true], ['small phone sideways', 667, 375, true]].map(fits));
  await Promise.all([['laptop', 1366, 768, false], ['desktop', 1920, 1080, false]].map(fits));

  // ---------- The opening screen never traps the player ----------
  const wctx = await browser.newContext({ viewport: { width: 800, height: 360 } });
  const wp = await wctx.newPage();
  await wp.route('**/models/characters/**', (r) => r.abort());
  await wp.goto(BASE);
  await enter(wp);
  check('models missing: the lobby still opens and Play works', await wp.isEnabled('[data-testid="play-game"]'));
  await wctx.close();
  const xctx = await browser.newContext({ viewport: { width: 800, height: 360 } });
  const xp = await xctx.newPage();
  await xp.route('**/assets/*.js', (r) => r.abort());
  await xp.goto(BASE);
  check('scripts missing: says so and offers Try again', await xp.waitForSelector('.bt-error button', { state: 'visible', timeout: 5000 }).then(() => true).catch(() => false));
  await xctx.close();

  // ---- a 1440p monitor: the interface grows with the window
  const big = await (await browser.newContext({ viewport: { width: 2560, height: 1440 } })).newPage();
  await big.goto(BASE + '#/map');
  await mapReady(big);
  await big.waitForTimeout(800);
  const nav = await big.locator('.nav-item').first().boundingBox();
  check('1440p: buttons are enlarged', nav.width > 75, `${Math.round(nav.width)} px`);
  const mapBox = await big.locator('[data-testid="map-viewport"]').boundingBox();
  const marker = big.locator('[data-level="15"]'); // the level nearest the middle of the map
  const m0 = await marker.boundingBox();
  await big.mouse.move(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
  await big.mouse.wheel(0, -600);
  await arrived(big);
  const m1 = await marker.boundingBox();
  await big.mouse.down();
  await big.mouse.move(mapBox.x + mapBox.width / 2 - 120, mapBox.y + mapBox.height / 2, { steps: 6 });
  await big.mouse.up();
  await arrived(big);
  const m2 = await marker.boundingBox();
  check('1440p: the map zooms, and follows the pointer when dragged', m1.width >= m0.width - 1 && Math.abs(m2.x - m1.x + 120) < 12, `moved ${Math.round(m2.x - m1.x)} px`);
  check('1440p: nothing runs off the side', await big.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await browser.close();
  };
  await Promise.all([desktop(), phones()]);
} finally {
  server.kill();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
