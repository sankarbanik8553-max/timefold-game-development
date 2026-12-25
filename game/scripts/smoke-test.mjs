// End-to-end smoke test: serves the production build, boots the game in
// headless Chromium, starts a New Game and plays the Forest Gate and the Echo
// Gate (mural → Echo Sight → glyph-stone order → shrine door) to the Time
// Shrine with simulated keyboard input. Fails on any page error.
//
// Usage: npm run build && npm run smoke  [-- --shots]   (--shots saves screenshots)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const PORT = 4179;
// Quality preset for the run (low keeps SwiftShader frame times sane; use --quality=high to exercise post FX).
const QUALITY = (process.argv.find((a) => a.startsWith("--quality=")) ?? "--quality=low").split("=")[1];
// Level 2 (The Forest Gate). Since Milestone 4, New Game starts Level 1; the
// campaign test (scripts/campaign-test.mjs) covers that path.
const URL = `http://localhost:${PORT}/?side&level=2&quality=${QUALITY}`;
const SHOTS = process.argv.includes('--shots');
const shotDir = 'docs/screenshots';
if (SHOTS) mkdirSync(shotDir, { recursive: true });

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
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: SHOTS ? 2 : 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const tf = (expr) => page.evaluate(`window.__timefold.${expr}`);
const sleep = (ms) => page.waitForTimeout(ms);
const pos = () => tf('player()');
// Diagnostics for failed checks: era, position and any toast currently shown.
const diag = async () => {
  const p = await pos();
  const toasts = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  return `era=${await tf('era()')} x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} grounded=${p.grounded}${toasts ? ' toasts=' + toasts : ''}`;
};

async function holdUntil(key, cond, timeoutMs = 15000, jumpEveryMs = 0) {
  await page.keyboard.down(key);
  const start = Date.now();
  let lastJump = 0;
  try {
    while (Date.now() - start < timeoutMs) {
      const p = await pos();
      if (cond(p)) return true;
      if (jumpEveryMs && Date.now() - lastJump > jumpEveryMs) {
        lastJump = Date.now();
        await page.keyboard.down('Space');
        await sleep(380);
        await page.keyboard.up('Space');
      }
      await sleep(40);
    }
    return false;
  } finally {
    await page.keyboard.up(key);
  }
}

// Walk (no jumping) until Aaron stands within `tol` of x; corrects overshoot on slow frames.
async function approach(x, tol = 0.6) {
  for (let i = 0; i < 5; i++) {
    const p = await pos();
    if (Math.abs(p.x - x) < tol) return true;
    const right = p.x < x;
    await holdUntil(right ? 'KeyD' : 'KeyA', (q) => (right ? q.x > x - 0.3 : q.x < x + 0.3), 5000);
    await settle();
  }
  return Math.abs((await pos()).x - x) < tol;
}

async function settle() {
  for (let i = 0; i < 60; i++) {
    if ((await pos()).grounded) return;
    await sleep(50);
  }
}

try {
  await page.goto(URL);
  await page.waitForFunction(() => window.__timefold?.state() === 'menu', null, { timeout: 60000 });
  check('Game boots to main menu', true, `quality=${await tf('quality()')}`);
  await sleep(1500);
  if (SHOTS) await page.screenshot({ path: `${shotDir}/01-main-menu.png` });

  // a fresh browser profile: Level 2 starts as a player arriving from Level 1 (Time Core, no Echo Sight yet)
  await page.evaluate(() => window.__timefold.start('play'));
  await sleep(600);
  check('Level 2 starts play', (await tf('state()')) === 'playing');
  check('Time Core carried in Level 2, Echo Sight still to learn', await page.evaluate(() => {
    const p = window.__timefold.progress();
    return p.level === 2 && p.timeCore && !p.echoUnlocked;
  }));
  await settle();
  const p0 = await pos();
  check('Aaron spawns grounded', p0.grounded, `x=${p0.x.toFixed(2)} y=${p0.y.toFixed(2)}`);

  // Jump test
  await page.keyboard.down('Space'); await sleep(250);
  const pj = await pos();
  await page.keyboard.up('Space');
  check('Jump lifts Aaron', pj.y > p0.y + 0.5, `peak sample y=${pj.y.toFixed(2)}`);
  await settle();

  // Audio: the ElevenLabs files decode and replace the synth placeholders.
  const audioReady = await page.waitForFunction(() => {
    const a = window.__timefold.audio();
    return a.sfxLoaded + a.sfxFailed === 22 && a.music !== 'loading' && a.ambience !== 'loading';
  }, null, { timeout: 20000 }).then(() => true, () => false);
  const a0 = await tf('audio()');
  check('Audio files decode (22 SFX, music, ambience)', audioReady && a0.sfxLoaded === 22 && a0.sfxFailed === 0, JSON.stringify(a0));
  check('Music and forest ambience loop from files', a0.music === 'file' && a0.ambience === 'file', `music=${a0.music} ambience=${a0.ambience}`);
  await page.keyboard.down('Space'); await sleep(120); await page.keyboard.up('Space');
  await settle();
  const a1 = await tf('audio()');
  check('Jump/land SFX play from recorded files', a1.lastPlayed?.via === 'file', JSON.stringify(a1.lastPlayed));

  // 1. Walk to the collapsed bridge (Present)
  await holdUntil('KeyD', (p) => p.x > 20.6, 20000, 600);
  await settle();
  if (SHOTS) await page.screenshot({ path: `${shotDir}/02-chasm-present.png` });
  check('Reached chasm checkpoint', (await tf('checkpoint()')) === 'cp-chasm');

  // Regression: perched on the far corner of the broken bridge stub, Aaron used
  // to be unable to walk back (wall check zeroed his speed every step).
  await tf('teleport(23.35, 1.2)');
  await sleep(600);
  const unstuck = await holdUntil('KeyA', (p) => p.x < 21.2, 10000);
  check('Can walk back off the bridge-stub corner', unstuck, await diag());
  await settle();

  // Walking into the chasm in the Present must fall and respawn
  // respawn = x jumps back from over the chasm to the checkpoint (x≈18)
  let maxX = 0;
  const respawned = await holdUntil('KeyD', (p) => { maxX = Math.max(maxX, p.x); return maxX > 23 && p.x < 19.5; }, 15000);
  const pr = await pos();
  check('Falling into chasm respawns at checkpoint', respawned && pr.y > 0, `x=${pr.x.toFixed(2)} y=${pr.y.toFixed(2)}`);
  await settle();
  await holdUntil('KeyD', (p) => p.x > 20.6, 20000, 600);
  await settle();
  // On slow frames Aaron can slide onto the bridge stub (x > 21.8) where the
  // Past bridge would materialise; the game then (correctly) refuses the shift.
  // Step back onto solid ground first, like a player reading the warning would.
  if ((await pos()).x > 21.3) {
    await holdUntil('KeyA', (p) => p.x < 21.2, 10000);
    await settle();
  }

  // 2. Time Shift to the Past → bridge appears
  await page.keyboard.press('KeyT');
  await sleep(1000);
  check('Time Shift switches to Past', (await tf('era()')) === 'past', await diag());
  const aShift = await tf('audio()');
  check('Past era warms the music bed', aShift.era === 'past' && aShift.lastPlayed?.name === 'shiftPast' && aShift.lastPlayed?.via === 'file', JSON.stringify({ era: aShift.era, last: aShift.lastPlayed }));
  if (SHOTS) await page.screenshot({ path: `${shotDir}/03-chasm-past-bridge.png` });
  const crossed = await holdUntil('KeyD', (p) => p.x > 32, 15000, 700);
  check('Crossed the Past bridge', crossed && (await pos()).y > -0.5);

  // 3. Gate is sealed in the Past
  await holdUntil('KeyD', (p) => p.x > 40.9, 15000);
  const pg = await pos();
  check('Sealed gate blocks in the Past', pg.x < 41.5, `x=${pg.x.toFixed(2)}`);
  if (SHOTS) await page.screenshot({ path: `${shotDir}/04-gate-past.png` });
  await sleep(1000); // cooldown
  await page.keyboard.press('KeyT');
  await sleep(800);
  check('Shift back to Present', (await tf('era()')) === 'present');
  if (SHOTS) await page.screenshot({ path: `${shotDir}/05-gate-present-rubble.png` });
  const passed = await holdUntil('KeyD', (p) => p.x > 46.5, 20000, 500);
  check('Passed the ruined gate in the Present', passed);
  await settle();

  // 4. Cliff is too high in the Present
  await holdUntil('KeyD', (p) => p.x > 53.3, 15000, 400);
  await settle();
  const pc = await pos();
  check('Cliff blocks in the Present', pc.x < 54 && pc.y < 2, `x=${pc.x.toFixed(2)} y=${pc.y.toFixed(2)}`);
  // safety: shifting while standing where stairs would appear must be blocked
  await sleep(1000);
  await page.keyboard.press('KeyT');
  await sleep(300);
  check('Shift blocked when stairs would overlap Aaron', (await tf('era()')) === 'present');
  // step back clear of the stairs, then shift
  await holdUntil('KeyA', (p) => p.x < 47.4, 10000);
  await settle();
  await sleep(1000);
  await page.keyboard.press('KeyT');
  await sleep(900);
  check('Shift to Past beside the stairs', (await tf('era()')) === 'past');
  if (SHOTS) await page.screenshot({ path: `${shotDir}/06-stairs-past.png` });
  const climbed = await holdUntil('KeyD', (p) => p.x > 56 && p.y > 4, 20000, 450);
  check('Climbed the ancient stairs', climbed);

  // 5. Echo Gate — the mural awakens Echo Sight
  const mech = () => tf('mech()');
  const echo = () => tf('echo()');
  const prompt = () => page.evaluate(() => {
    const el = document.querySelector('.interact-prompt');
    return el && !el.classList.contains('hidden') ? el.textContent.trim() : '';
  });
  const waitEcho = async (phase, ms = 75000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if ((await echo()).phase === phase) return true; await sleep(100); }
    return false;
  };
  await page.keyboard.press('KeyQ');
  await sleep(300);
  check('Echo Sight is locked before the mural', (await echo()).phase === 'locked');
  await holdUntil('KeyD', (p) => p.x > 60, 15000, 450); // hop the column base
  await settle();
  await approach(63);
  check('Interact prompt at the mural', (await prompt()).includes('mural'), `prompt="${await prompt()}" ${await diag()}`);
  await page.keyboard.press('KeyE');
  await sleep(400);
  check('Touching the mural awakens Echo Sight', (await echo()).phase === 'ready');
  check('Mural lore card shown', await page.evaluate(() => !document.querySelector('.lore-card').classList.contains('hidden')));
  await page.keyboard.press('KeyQ');
  await sleep(700);
  const e1 = await echo();
  check('Echo Sight activates (Q)', e1.phase === 'active' && e1.strength > 0.5, JSON.stringify(e1));
  if (SHOTS) await page.screenshot({ path: `${shotDir}/07-echo-sight-mural.png` });
  await holdUntil('KeyD', (p) => p.x > 66, 12000);
  check('Echo-only memory fragment collected', (await mech()).collected.includes('memory-awakening'), JSON.stringify(await mech()));

  // The giant tree bars the way in the Past
  await holdUntil('KeyD', (p) => p.x > 70.9, 8000);
  const pt = await pos();
  check('Ancient tree blocks in the Past', pt.x < 70.9, `x=${pt.x.toFixed(2)}`);
  await sleep(300);
  await page.keyboard.press('KeyT');
  await sleep(900);
  check('Shift to Present (the tree has fallen)', (await tf('era()')) === 'present', await diag());

  // Echo Sight shows the priestess's echo and the order marks above the stones
  await holdUntil('KeyD', (p) => p.x > 79.2, 16000);
  await settle();
  check('Echo Sight recharges', await waitEcho('ready'));
  await page.keyboard.press('KeyQ');
  await sleep(1600);
  if (SHOTS) await page.screenshot({ path: `${shotDir}/08-echo-sight-stones.png` });

  // Star → Sun → (Past) Moon
  await approach(85);
  check('Interact prompt names the Star stone', (await prompt()).includes('Star'), `prompt="${await prompt()}"`);
  await page.keyboard.press('KeyE');
  await sleep(300);
  await approach(75);
  await page.keyboard.press('KeyE');
  await sleep(300);
  check('Star and Sun stones lit', JSON.stringify((await mech()).lit) === JSON.stringify(['stone-star', 'stone-sun']), JSON.stringify(await mech()));
  await approach(80);
  await page.keyboard.press('KeyE');
  await sleep(400);
  const moonToast = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  check('Moon stone is dormant in the Present', moonToast.includes('moon stone') && !(await mech()).doorOpen, moonToast);
  await page.keyboard.press('KeyT');
  await sleep(900);
  check('Shift to Past at the moon stone', (await tf('era()')) === 'past', await diag());
  await page.keyboard.press('KeyE');
  await sleep(1800);
  check('Correct order opens the shrine door', (await mech()).doorOpen, JSON.stringify(await mech()));
  if (SHOTS) await page.screenshot({ path: `${shotDir}/09-shrine-door-open.png` });

  // 6. Reach the Time Shrine, gathering the last memory with Echo Sight
  check('Echo Sight ready again', await waitEcho('ready'));
  await holdUntil('KeyD', (p) => p.x > 92.5, 16000);
  await page.keyboard.press('KeyQ');
  await sleep(400);
  await holdUntil('KeyD', (p) => p.x > 97, 15000);
  await settle();
  // the road itself is crossed with real physics in tests/roads.test.ts
  const goal = await tf('goal()');
  await tf(`teleport(${goal - 2.5}, 4.6)`);
  const reached = await holdUntil('KeyD', (p) => p.x > goal - 0.7, 15000, 700) || (await tf('state()')) === 'complete';
  await sleep(800);
  check('Reached the Time Shrine', reached, await diag());
  check('Memory fragment behind the door collected', (await mech()).collected.includes('memory-fracture'), JSON.stringify(await mech()));
  check('Level complete screen shown', (await tf('state()')) === 'complete');
  check('Level 2 saved as completed, Next Level offered', (await page.evaluate(() => window.__timefold.progress().completed)).includes(2)
    && await page.locator('[data-x="next"]').isVisible());
  if (SHOTS) await page.screenshot({ path: `${shotDir}/10-puzzle-solved.png` });
  check('FPS sample (headless SwiftShader, not representative)', true, `${await tf('fps()')} fps`);
} catch (e) {
  check('Smoke test ran without exceptions', false, String(e));
} finally {
  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  stopServer();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
