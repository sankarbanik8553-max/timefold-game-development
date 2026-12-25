// The game's travel map (shown after a level) is one still picture of the 3D world map, plus where every
// level and road stands on it. Run after changing the land, the level positions or how many levels are built:
//   npm run build && node scripts/map/travel.mjs
// Writes game/public/ui/journey-land.jpg and game/src/progression/journeyView.ts.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4196, W = 2560, H = 1440, UNIT = W / 1280;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
process.on('exit', () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* gone */ } });
await new Promise((ok, no) => { setTimeout(() => no(new Error('no preview server')), 20000).unref(); server.stdout.on('data', (d) => String(d).includes(String(PORT)) && ok()); });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
await page.goto(`http://localhost:${PORT}/?mapdebug#/map`);
await page.waitForFunction(() => window.__map?.now && window.__map.settled, null, { timeout: 45000 });
const r = await page.evaluate(([w, h]) => window.__map.still(w, h, 0.93, 24), [W, H]);
await browser.close();
writeFileSync('../game/public/ui/journey-land.jpg', Buffer.from(r.picture.split(',')[1], 'base64'));
const n = (v) => Math.round(v / UNIT);
const pt = ([x, y]) => `{ x: ${n(x)}, y: ${n(y)} }`;
const rows = (list, f) => Array.from({ length: Math.ceil(list.length / 6) }, (_, i) => `  ${list.slice(i * 6, i * 6 + 6).map(f).join(', ')},`).join('\n');
writeFileSync('../game/src/progression/journeyView.ts', `/** Made by website/scripts/map/travel.mjs from the 3D world map: do not edit by hand. */
/** Every level on the lobby's map (a website test keeps it the same as there). */
export const MAP_SPOTS = [
${rows(r.map, ([x, y]) => `{ x: ${x}, y: ${y} }`)}
];
/** The same levels on the picture public/ui/journey-land.jpg (1280 x 720). */
export const PICTURE_SPOTS = [
${rows(r.spots, pt)}
];
/** The way to each level on that picture, without its two ends. */
export const PICTURE_WAYS: Readonly<Record<number, string>> = {
${r.ways.map(([to, line]) => `  ${to}: 'L ${line.slice(1, -1).filter((_, i) => i % 2 === 1).map(([x, y]) => `${n(x)} ${n(y)}`).join(' ')}',`).join('\n')}
};
`);
console.log('levels', r.spots.length, 'roads', r.ways.length, 'picture', Math.round(r.picture.length * 0.75 / 1024), 'KB');
process.exit(0);
