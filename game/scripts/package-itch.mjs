// Packages dist/ into release/TIMEFOLD_ITCHIO.zip with index.html at the archive root
// (itch.io requirement for HTML5 games). Run via `npm run package:itch` (builds first).
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const releaseDir = resolve(root, 'release');
const zipPath = resolve(releaseDir, 'TIMEFOLD_ITCHIO.zip');

if (!existsSync(resolve(dist, 'index.html'))) {
  console.error('dist/index.html not found — run `npm run build` first.');
  process.exit(1);
}
mkdirSync(releaseDir, { recursive: true });
if (existsSync(zipPath)) rmSync(zipPath);

// zip from inside dist so paths are relative (index.html at root, no "dist/" prefix).
execFileSync('zip', ['-r', '-q', '-X', zipPath, '.'], { cwd: dist, stdio: 'inherit' });

const listing = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' }).split('\n').filter(Boolean);
if (!listing.includes('index.html')) {
  console.error('Packaging error: index.html is not at the zip root.');
  process.exit(1);
}
const mb = (statSync(zipPath).size / 1024 / 1024).toFixed(2);
console.log(`Created ${zipPath} (${mb} MB, ${listing.length} entries, index.html at root).`);
if (listing.length > 1000) console.warn('Warning: itch.io limits HTML5 uploads to 1000 files.');
