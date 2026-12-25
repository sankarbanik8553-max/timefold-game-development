// Where each level stands today, read from src/config/levels.ts. The browser tests name levels by their
// first number (their stage), which never changes; `at(stage)` is the number on screen now.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/config/levels.ts', import.meta.url), 'utf8');
const part = (name) => src.slice(src.indexOf(`export const ${name}`), src.indexOf(';\n', src.indexOf(`export const ${name}`)));
const ids = (t) => [...t.matchAll(/'([^']+)'/g)].map((m) => m[1]);
const first = ids(part('FIRST_ORDER'));
export const ORDER = ids(part('LEVEL_ORDER')); // the built levels of a chapter follow each other, and only later chapters have gaps
export const BUILT = ORDER.length;
export const at = (stage) => ORDER.indexOf(first[stage - 1]) + 1;
