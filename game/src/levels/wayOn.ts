import type { LevelDef } from './LevelData';
import { prismHead } from './LevelData';

/**
 * Where the current step of a level is done: the thing that moves the objective on.
 * Every level already names those things (an altar, a stone, a stretch of road), so the marker needs no data of its own.
 */
export function nextPlace(def: LevelDef, objective: number, done: (id: string) => boolean): { x: number; y: number } {
  const all: { o: number; x: number; y: number }[] = [];
  const add = (o: number | undefined, x: number, y: number) => { if (o !== undefined && o > objective) all.push({ o, x, y }); };
  for (const t of def.triggers) if (t.kind === 'checkpoint' || t.kind === 'objective') add(t.objective, t.x, t.y + 0.6);
  for (const i of def.interactables ?? []) if (!done(i.id)) add(i.objective, i.x, i.y + 1.9);
  for (const p of def.puzzles ?? []) {
    if (done(p.id)) continue;
    // which stone comes first is the riddle: the marker shows the door they open
    const d = (def.doors ?? []).find((o) => o.id === p.opens);
    if (d) add(p.objective, d.x, d.y + d.h / 2 + 0.6);
  }
  for (const b of def.beams ?? []) {
    if (done(b.id)) continue;
    const first = (def.interactables ?? []).find((i) => i.id === b.route.find((r) => (def.interactables ?? []).some((k) => k.id === r)));
    const at = first ? prismHead(first) : b.receiver;
    add(b.objective, at.x, at.y + 0.5);
  }
  const next = all.sort((a, b) => a.o - b.o || a.x - b.x)[0];
  if (next) return { x: next.x, y: next.y };
  const goal = def.triggers.find((t) => t.kind === 'goal');
  return goal ? { x: goal.x, y: goal.y + 1.6 } : { x: def.bounds.maxX, y: 2 };
}
