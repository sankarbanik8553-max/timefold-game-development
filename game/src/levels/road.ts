import type { BlockDef, DecorDef, DoorDef, LevelDef, MoverDef, TriggerDef, UnstableDef } from './LevelData';
import type { Lane } from '../config/road';
import type { EncounterDef } from './data/encounters';

/**
 * The long road (LEVEL_DESIGN · Roads). Every level's last stretch, between its final puzzle and
 * its goal, is a road made of pieces laid end to end: crossings (jumps, stones, moving slabs,
 * bridges of one age, climbs) and fights that seal the way until every enemy is beaten.
 *
 * `layRoad` cuts the level open at `at`, moves what lies beyond (goal, end wall…) further out and
 * puts the pieces in between, so the hand-made puzzles before it stay exactly as they were.
 */
export interface RoadFight {
  kind: 'fight';
  id: string;
  name: string;
  objective: string;
  /** Enemy ids, in the order they come. */
  enemies: string[];
  /** How many are out at once. */
  together: number;
  /** A control post in the middle (fights with machines). */
  post?: boolean;
  /** A street bell in the middle (fights with creatures that hunt by ear). */
  bell?: boolean;
  hint?: { keyboard: string; touch: string };
}
export type RoadPiece =
  | { kind: 'walk'; w: number }
  | { kind: 'gap' } | { kind: 'stones' } | { kind: 'mover' } | { kind: 'steps' }
  /** From Level 14: stones over a chasm that lead from path to path; walls that leave one path open. */
  | { kind: 'paths' } | { kind: 'walls' }
  /** From Level 20: packed snow that falls under him. Run. */
  | { kind: 'thin' }
  /** A bridge that stands in one age only. */
  | { kind: 'bridge'; in: 'past' | 'present' }
  | RoadFight;

export interface RoadDef {
  level: number;
  levelId: string;
  /** Where the level is cut open; must be flat, empty ground. */
  at: number;
  /** Height of that ground. */
  top: number;
  look: 'forest' | 'ruins' | 'canyon' | 'city' | 'cavern' | 'village' | 'peaks';
  pieces: RoadPiece[];
}

const WIDTH = { gap: 10, stones: 17, mover: 14, steps: 14, bridge: 13, paths: 21, walls: 17, thin: 18, fight: 25 } as const;
export const pieceWidth = (p: RoadPiece): number => (p.kind === 'walk' ? p.w : WIDTH[p.kind]);
export const roadLength = (r: RoadDef): number => r.pieces.reduce((n, p) => n + pieceWidth(p), 0);
/** Each piece with the x where it starts. */
export function placed(r: RoadDef): { piece: RoadPiece; x: number }[] {
  let x = r.at;
  return r.pieces.map((piece) => { const at = x; x += pieceWidth(piece); return { piece, x: at }; });
}

/** The paths piece: which paths each stone reaches over. He changes path where a stone reaches over two. */
export const PATH_STONES: Lane[][] = [[1], [0, 1], [0], [0, 1], [1, 2], [2], [1, 2]];
export const PATH_STONE = 2.4;
/** The walls piece: the paths each wall closes. */
export const PATH_WALLS: Lane[][] = [[0, 1], [1, 2], [0, 1]];

export const sealId = (encounter: string): string => `seal:${encounter}`;
/** The wall of light that closes a fight's way out. Too tall to jump. */
export const sealDoor = (encounter: string, x: number, top: number): DoorDef => ({ id: sealId(encounter), x, y: top + 8, w: 0.5, h: 16, style: 'seal' });

export function roadEncounters(r: RoadDef): EncounterDef[] {
  return placed(r).flatMap(({ piece: p, x }) => {
    if (p.kind !== 'fight') return [];
    const minX = x + 3;
    const maxX = x + WIDTH.fight - 1.4;
    return [{
      id: p.id, level: r.level, levelId: r.levelId, name: p.name,
      trigger: { x: (x + 5 + maxX) / 2, y: r.top + 3, w: maxX - x - 5, h: 8 },
      arena: { minX, maxX, groundY: r.top },
      // one behind the other, so they come at the player in a line and hold the road
      spawns: p.enemies.map((enemy, i) => ({ enemy, x: maxX - 2 - (i % 3) * 3.5, y: r.top, delay: 0.3 + i * 0.8 })),
      maxActive: p.together,
      difficulty: 'standard',
      required: true,
      objective: p.objective,
      completion: 'defeatAll',
      reward: { kind: 'none' },
      leaveDistance: 4,
      ...(p.post ? { post: { id: `${p.id}-post`, x: x + 12, y: r.top, duration: 6, recharge: 6 } } : {}),
      ...(p.bell ? { post: { id: `${p.id}-bell`, kind: 'bell' as const, x: x + 12, y: r.top, duration: 5, recharge: 7 } } : {}),
      ...(p.hint ? { hint: p.hint } : {}),
    } satisfies EncounterDef];
  });
}

const SCENERY: Record<RoadDef['look'], DecorDef['kind'][]> = {
  forest: ['pillar', 'mushrooms', 'statue', 'rock', 'brokenPillar', 'mushrooms'],
  ruins: ['pillar', 'brokenPillar', 'statue', 'arch', 'rock'],
  canyon: ['crystals', 'pillar', 'crystals', 'statue', 'rock'],
  city: ['lampPost', 'machine', 'gear', 'lampPost', 'brokenPillar'],
  village: ['house', 'lampPost', 'brokenPillar', 'house', 'statue'],
  peaks: ['flag', 'rock', 'brokenPillar', 'tent', 'pillar', 'rock'],
  cavern: ['stalagmite', 'crystals', 'inscription', 'stalagmite', 'brokenPillar'],
};

/** Everything the road itself is made of. */
function build(r: RoadDef, ground: BlockDef): { blocks: BlockDef[]; triggers: TriggerDef[]; decor: DecorDef[]; doors: DoorDef[]; movers: MoverDef[]; unstables: UnstableDef[] } {
  const out = { blocks: [] as BlockDef[], triggers: [] as TriggerDef[], decor: [] as DecorDef[], doors: [] as DoorDef[], movers: [] as MoverDef[], unstables: [] as UnstableDef[] };
  const { top } = r;
  let from: number | null = null; // where the current unbroken floor began
  const floor = (a: number, b: number) => out.blocks.push({ x: (a + b) / 2, y: ground.y, w: b - a, h: ground.h, style: ground.style });
  const open = (x: number) => { from ??= x; };
  const close = (x: number) => { if (from !== null && x > from) floor(from, x); from = null; };
  const slab = (a: number, w: number, up: number, h = 0.6) => out.blocks.push({ x: a + w / 2, y: top + up - h / 2, w, h, style: 'ruinStone' });
  const waystone = (x: number, n: number) => out.triggers.push({ id: `cp-road-${n}`, kind: 'checkpoint', x, y: top + 1, w: 1.6, h: 3 });
  const scenery = SCENERY[r.look];
  let k = 0;
  const scene = (x: number) => { const kind = scenery[k++ % scenery.length];
    if (kind === 'house') { for (const presence of ['past', 'present'] as const) out.decor.push({ kind, x, y: top, z: -4.4, presence }); return; }
    out.decor.push({ kind, x, y: top, z: kind === 'mushrooms' ? 1.3 : kind === 'arch' ? -3 : -2.5 }); };

  placed(r).forEach(({ piece: p, x }, n) => {
    open(x);
    switch (p.kind) {
      case 'walk':
        for (let d = 3; d < p.w - 1; d += 6) scene(x + d);
        break;
      case 'gap':
        close(x + 3.4);
        open(x + 6.6);
        scene(x + 8.5);
        break;
      case 'stones': {
        close(x + 1.8);
        [0, 0.6, 0].forEach((up, i) => slab(x + 1.8 + 2 + i * 3.8, 1.8, up));
        open(x + 15.2);
        break;
      }
      case 'mover':
        waystone(x + 0.2, n);
        close(x + 1);
        out.movers.push({ id: `road-mover-${n}`, x: x + 3.1, y: top - 0.125, w: 3, h: 0.25, dx: 7.8, dy: 0, period: 7 });
        open(x + 13);
        break;
      case 'bridge': {
        waystone(x + 0.6, n);
        close(x + 2);
        const other = p.in === 'past' ? 'present' : 'past';
        out.blocks.push({ id: `road-bridge-${n}`, x: x + 6.5, y: top - 0.2, w: 9.4, h: 0.4, style: 'bridge', presence: p.in });
        for (const sx of [x + 2.4, x + 10.6]) out.blocks.push({ x: sx, y: top - 0.2, w: 0.8, h: 0.4, style: 'bridge', presence: other });
        out.triggers.push({
          id: `hint-road-bridge-${n}`, kind: 'hint', era: other, x: x + 1.2, y: top + 1, w: 1.2, h: 3,
          text: `This bridge stands only in the ${p.in === 'past' ? 'Past' : 'Present'}. Press T to shift.`,
          touchText: `This bridge stands only in the ${p.in === 'past' ? 'Past' : 'Present'}. Tap the time button to shift.`,
        });
        open(x + 11);
        break;
      }
      case 'paths':
        waystone(x + 0.6, n);
        close(x + 2);
        PATH_STONES.forEach((lanes, i) => out.blocks.push({ x: x + 2 + PATH_STONE * (i + 0.5), y: top - 0.3, w: PATH_STONE, h: 0.6, style: 'ruinStone', lanes }));
        open(x + 2 + PATH_STONE * PATH_STONES.length);
        break;
      case 'walls':
        for (const [i, lanes] of PATH_WALLS.entries()) out.blocks.push({ x: x + 4 + i * 4.5, y: top + 1.6, w: 1.1, h: 3.2, style: 'ruinStone', lanes });
        break;
      case 'thin':
        waystone(x + 0.6, n);
        close(x + 2);
        for (let i = 0; i < 4; i++) out.unstables.push({ id: `road-snow-${n}-${i}`, x: x + 2 + 3.5 * (i + 0.5), y: top - 0.25, w: 3.44, h: 0.5, crumbles: {} });
        open(x + 16);
        break;
      case 'steps':
        slab(x + 2, 2.4, 1.1, 1.1);
        slab(x + 4.4, 3, 2.2, 2.2);
        slab(x + 7.4, 2.4, 3.3, 3.3);
        slab(x + 9.8, 1.8, 1.6, 1.6);
        break;
      case 'fight':
        waystone(x + 1.4, n);
        for (const d of [4, 10, 16, 21]) scene(x + d);
        out.doors.push(sealDoor(p.id, x + WIDTH.fight - 0.8, top));
        out.triggers.push({
          id: `hint-seal-${n}`, kind: 'hint', era: 'past', x: x + WIDTH.fight - 3, y: top + 1, w: 2.4, h: 3,
          text: 'The seal is tied to what guards this road in the Present. Shift back (T) and defeat them.',
          touchText: 'The seal is tied to what guards this road in the Present. Shift back and defeat them.',
        });
        break;
    }
  });
  close(r.at + roadLength(r));
  return out;
}

/** The level with its road laid. */
export function layRoad(def: LevelDef, r: RoadDef): LevelDef {
  if (def.id !== r.levelId) throw new Error(`road ${r.levelId} laid in ${def.id}`);
  const by = roadLength(r);
  const far = <T extends { x: number }>(list: readonly T[] | undefined): T[] => (list ?? []).map((o) => (o.x >= r.at ? { ...o, x: o.x + by } : o));
  const spans = def.blocks.filter((b) => b.x - b.w / 2 < r.at && b.x + b.w / 2 > r.at);
  if (spans.length !== 1 || Math.abs(spans[0].y + spans[0].h / 2 - r.top) > 1e-6) throw new Error(`${def.id}: a road needs one flat floor at x ${r.at}`);
  const ground = spans[0];
  const [x0, x1] = [ground.x - ground.w / 2, ground.x + ground.w / 2];
  const road = build(r, ground);
  return {
    ...def,
    bounds: { minX: def.bounds.minX, maxX: def.bounds.maxX + by },
    blocks: [
      ...far(def.blocks.filter((b) => b !== ground)),
      { ...ground, x: (x0 + r.at) / 2, w: r.at - x0 },
      ...road.blocks,
      { ...ground, id: undefined, x: (r.at + x1) / 2 + by, w: x1 - r.at },
    ],
    triggers: [...far(def.triggers), ...road.triggers],
    decor: [...far(def.decor), ...road.decor],
    interactables: far(def.interactables),
    doors: [...far(def.doors), ...road.doors],
    echoes: far(def.echoes),
    collectibles: far(def.collectibles),
    movers: [...far(def.movers), ...road.movers],
    unstables: [...far(def.unstables), ...road.unstables],
  };
}
