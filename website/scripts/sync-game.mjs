// Copies the built TIMEFOLD game (../game/dist, from `npm run build` there) into
// public/game/, so the website serves it at game/index.html and the lobby's Play Game can open it on
// the same origin (shared save). The copy is a build input, not source: public/game/ is git-ignored.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve(process.argv[2] ?? '../game/dist');
const dst = resolve('public/game');
if (!existsSync(resolve(src, 'index.html'))) {
  console.error(`No game build at ${src}. Build the game first (npm run build in game/).`);
  process.exit(1);
}
rmSync(dst, { recursive: true, force: true });
cpSync(src, dst, { recursive: true });
console.log(`Copied the game build from ${src} to ${dst}`);
