import { PLAYER_TUNING } from '../config/physics';
import { createMoveState, resolveContacts, stepMovement, type MoveState } from '../player/movement';

/**
 * TEST ROOM ONLY (docs/PROTOTYPE_MOVEMENT.md). Three Paths and Sky Moves as pure logic: no
 * Three.js and no Rapier, so every move is tested without a browser. Running and jumping are the
 * game's own (`player/movement.ts`); this file adds the depth paths, the wall, the ledge, the
 * air dash and the glide around them.
 */

/** The three paths, by depth: 0 far, 1 middle, 2 near. */
export const LANES = [-2.4, 0, 2.4] as const;
/** Two bodies on neighbouring paths never touch. */
export const SAME_PATH = 1;
export const laneOf = (z: number): number => (z < -1.2 ? 0 : z > 1.2 ? 2 : 1);

export const SKY = {
  laneSpeed: 11,
  dashSpeed: 16, dashTime: 0.2,
  glideTime: 1.1, glideFall: 2.2, glideSpeed: 7.2, glideHold: 0.55,
  wallUpTime: 0.62, wallUpSpeed: 7.6, slideFall: 3,
  sideTime: 1.5, sideSpeed: 7.6,
  reach: 1.75, hang: 1.5, climbTime: 0.3,
  kickX: 7, kickY: 10.4,
} as const;

export const HALF = { x: PLAYER_TUNING.capsuleRadius, y: PLAYER_TUNING.capsuleHalfHeight + PLAYER_TUNING.capsuleRadius, z: 0.3 };

export interface Box3 { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; climb: boolean; id: string }
/** Rune wall behind the far path, for running along it. */
export interface Panel { x0: number; x1: number; y0: number; y1: number }
export interface MoveWorld { boxes: readonly Box3[]; panels: readonly Panel[]; gravity: number }

export type Power = 'wall' | 'dash' | 'glide' | 'fold';
export type Mode = 'free' | 'up' | 'slide' | 'side' | 'hang' | 'climb' | 'dash' | 'glide';
export type MoveEvent = 'jump' | 'land' | 'lane' | 'laneBlocked' | 'wallUp' | 'wallSide' | 'kick' | 'grab' | 'climb' | 'dash' | 'glide';

export interface SkyInput { x: number; y: number; jump: boolean; jumpHeld: boolean }

export interface Body {
  x: number; y: number; z: number;
  lane: number;
  facing: number;
  mode: Mode;
  move: MoveState;
  /** Seconds in the present mode. */
  t: number;
  /** What the player stands on or hangs from ('' in the air). */
  support: string;
  /** Wall touched this step: which box, and on which side of the player. */
  wall: { box: Box3; dir: number } | null;
  dashLeft: boolean;
  glideLeft: number;
  /** Walls already run up since the last landing (−1 left side, 1 right side). */
  usedUp: number[];
  usedSide: boolean;
  held: number;
  noGrab: number;
  laneArmed: boolean;
  from: { x: number; y: number };
}

export function createBody(x: number, y: number, z = 0): Body {
  return {
    x, y, z, lane: laneOf(z), facing: 1, mode: 'free', move: createMoveState(), t: 0, support: '', wall: null,
    dashLeft: true, glideLeft: SKY.glideTime, usedUp: [], usedSide: false, held: 0, noGrab: 0, laneArmed: true, from: { x: 0, y: 0 },
  };
}

const SKIN = 0.001;
const STEP = 0.28;

const hits = (b: Box3, x: number, y: number, z: number, lift = 0): boolean =>
  x + HALF.x > b.x0 + SKIN && x - HALF.x < b.x1 - SKIN && y + HALF.y > b.y0 + SKIN && y - HALF.y + lift < b.y1 - SKIN && z + HALF.z > b.z0 + SKIN && z - HALF.z < b.z1 - SKIN;

/** Is there room for the body here? */
export const fits = (w: MoveWorld, x: number, y: number, z: number, lift = 0.05): boolean => !w.boxes.some((b) => hits(b, x, y, z, lift));

function groundBelow(s: Body, w: MoveWorld, within: number): boolean {
  const feet = s.y - HALF.y;
  return w.boxes.some((b) => b.y1 <= feet + 0.05 && b.y1 >= feet - within && s.x + HALF.x > b.x0 && s.x - HALF.x < b.x1 && s.z + HALF.z > b.z0 && s.z - HALF.z < b.z1);
}

function go(s: Body, mode: Mode): void { s.mode = mode; s.t = 0; }

function moveX(s: Body, dx: number, w: MoveWorld): void {
  s.wall = null;
  let x = s.x + dx;
  for (const b of w.boxes) {
    if (!hits(b, x, s.y, s.z)) continue;
    const top = b.y1 - (s.y - HALF.y);
    if (s.move.grounded && top <= STEP && fits(w, x, b.y1 + HALF.y, s.z)) { s.y = b.y1 + HALF.y; continue; }
    const dir = Math.sign(dx) || (s.x < (b.x0 + b.x1) / 2 ? 1 : -1);
    x = dir > 0 ? b.x0 - HALF.x : b.x1 + HALF.x;
    s.wall = { box: b, dir };
  }
  s.x = x;
}

function moveZ(s: Body, dt: number, w: MoveWorld): void {
  const d = LANES[s.lane] - s.z;
  if (Math.abs(d) < 0.002) { s.z = LANES[s.lane]; return; }
  const v = Math.min(SKY.laneSpeed, 1.5 + Math.abs(d) * 14);
  const z = s.z + Math.sign(d) * Math.min(Math.abs(d), v * dt);
  if (fits(w, s.x, s.y, z)) s.z = z;
  else {
    // something slid into the way: back to the path the body is still on, never stuck between two
    const back = laneOf(s.z);
    s.lane = back === s.lane ? Math.max(0, Math.min(2, s.lane - Math.sign(d))) : back;
  }
}

/** Returns the ground landed on. */
function moveY(s: Body, dy: number, w: MoveWorld): { ground: Box3 | null; ceiling: boolean } {
  let y = s.y + dy;
  let ground: Box3 | null = null, ceiling = false;
  for (const b of w.boxes) {
    if (!hits(b, s.x, y, s.z)) continue;
    if (dy <= 0) { y = b.y1 + HALF.y; ground = b; } else { y = b.y0 - HALF.y; ceiling = true; }
  }
  s.y = y;
  return { ground, ceiling };
}

function rest(s: Body): void {
  s.dashLeft = true; s.glideLeft = SKY.glideTime; s.usedUp = []; s.usedSide = false;
}

function ledge(s: Body, w: MoveWorld): boolean {
  const wall = s.wall;
  if (!wall || !wall.box.climb || s.noGrab > 0 || s.move.vy > 4.5) return false;
  const top = wall.box.y1 - (s.y - HALF.y);
  if (top < 0.3 || top > SKY.reach) return false;
  if (!fits(w, s.x + wall.dir * 0.66, wall.box.y1 + HALF.y, s.z)) return false;
  const y = wall.box.y1 - SKY.hang + HALF.y;
  if (!fits(w, s.x, y, s.z)) return false;
  s.y = y;
  s.move.vx = s.move.vy = 0;
  s.support = wall.box.id;
  rest(s);
  go(s, 'hang');
  return true;
}

/** One fixed step. */
export function stepBody(s: Body, inp: SkyInput, dt: number, w: MoveWorld, has: (p: Power) => boolean): MoveEvent[] {
  const ev: MoveEvent[] = [];
  s.t += dt;
  s.held = inp.jumpHeld ? s.held + dt : 0;
  s.noGrab = Math.max(0, s.noGrab - dt);
  const m = s.move;
  const dir = Math.abs(inp.x) > 0.15 ? Math.sign(inp.x) : 0;

  // ---- hanging from a ledge and climbing over it
  if (s.mode === 'hang') {
    const w0 = s.facing;
    if (inp.y < -0.55 || (dir === -w0 && s.t > 0.1)) { s.support = ''; s.noGrab = 0.35; s.wall = null; go(s, 'free'); return ev; }
    if (inp.jump || inp.y > 0.55 || (dir === w0 && s.t > 0.1)) { s.from = { x: s.x, y: s.y }; go(s, 'climb'); s.laneArmed = false; ev.push('climb'); }
    return ev;
  }
  if (s.mode === 'climb') {
    const k = Math.min(1, s.t / SKY.climbTime);
    s.y = s.from.y + SKY.hang * Math.min(1, k * 1.5);
    s.x = s.from.x + s.facing * 0.66 * Math.max(0, (k - 0.5) * 2);
    if (k >= 1) { go(s, 'free'); m.grounded = true; m.vy = 0; m.vx = s.facing * 3; }
    return ev;
  }

  // ---- the three paths: one push up or down is one path. On a stick the push must point more up
  // than sideways, so a thumb that runs a little askew does not change path.
  if (Math.abs(inp.y) < 0.35) s.laneArmed = true;
  else if (Math.abs(inp.y) >= 0.6 && Math.abs(inp.y) > Math.abs(inp.x) * 0.9 && s.laneArmed && s.mode !== 'up' && s.mode !== 'slide') {
    s.laneArmed = false;
    const to = s.lane - Math.sign(inp.y);
    if (to >= 0 && to <= 2) {
      if (fits(w, s.x, s.y, LANES[to]) && fits(w, s.x, s.y, (LANES[to] + s.z) / 2)) { s.lane = to; ev.push('lane'); }
      else ev.push('laneBlocked');
    }
  }
  moveZ(s, dt, w);

  // ---- jump in the air: kick off the wall, or dash
  let jump = inp.jump;
  if (jump && !m.grounded && m.coyote <= 0) {
    if (s.mode === 'up' || s.mode === 'slide') {
      const side = s.wall?.dir ?? s.facing;
      s.facing = -side;
      m.vx = -side * SKY.kickX; m.vy = SKY.kickY;
      s.dashLeft = true; s.noGrab = 0.2; s.wall = null; s.usedUp = [side];
      jump = false;
      go(s, 'free');
      ev.push('kick');
    } else if (s.mode === 'side') {
      m.vy = 9.6; s.dashLeft = true; jump = false;
      go(s, 'free');
      ev.push('kick');
    } else if (has('dash') && s.dashLeft && s.mode !== 'dash' && !(m.vy < 0 && groundBelow(s, w, 0.9))) {
      if (dir) s.facing = dir;
      s.dashLeft = false; jump = false;
      go(s, 'dash');
      ev.push('dash');
    }
  }

  const wasGrounded = m.grounded;
  if (s.mode === 'dash') {
    m.vx = s.facing * SKY.dashSpeed; m.vy = 0;
    if (s.t >= SKY.dashTime) { m.vx = s.facing * SKY.glideSpeed; go(s, 'free'); }
  } else if (s.mode === 'side') {
    const p = w.panels.find((q) => s.x > q.x0 && s.x < q.x1 && s.y > q.y0 && s.y < q.y1);
    if (!p || dir !== s.facing || s.t > SKY.sideTime || s.lane !== 0) go(s, 'free');
    else { m.vx = s.facing * SKY.sideSpeed; m.vy = 2.4 - 4.8 * (s.t / SKY.sideTime); }
  } else if (s.mode === 'up') {
    if (dir !== s.facing || s.t > SKY.wallUpTime) go(s, dir === s.facing ? 'slide' : 'free');
    else { m.vx = s.facing * 2; m.vy = SKY.wallUpSpeed * (1 - 0.65 * (s.t / SKY.wallUpTime)); }
  }
  if (s.mode === 'free' || s.mode === 'glide' || s.mode === 'slide') {
    const g = w.gravity;
    const tuning = g === 1 ? PLAYER_TUNING : ({ ...PLAYER_TUNING, gravity: PLAYER_TUNING.gravity * g } as unknown as typeof PLAYER_TUNING);
    const fast = !m.grounded && Math.abs(m.vx) > PLAYER_TUNING.runSpeed && dir === Math.sign(m.vx) ? m.vx : 0;
    if (stepMovement(m, { x: inp.x, jumpPressed: jump, jumpHeld: inp.jumpHeld }, dt, tuning)) ev.push('jump');
    if (fast) m.vx = Math.sign(fast) * Math.max(PLAYER_TUNING.runSpeed, Math.abs(fast) - 3 * dt); // speed won in the air is kept for a while
    if (dir && s.mode !== 'slide') s.facing = dir;
    if (s.mode === 'slide') {
      if (dir !== s.facing) go(s, 'free');
      else m.vy = Math.max(m.vy, -SKY.slideFall);
    }
    // the scarf opens while jump is held and the fall has begun
    const may = has('glide') && inp.jumpHeld && !m.grounded && m.vy < -1 && s.held > SKY.glideHold && s.glideLeft > 0 && s.mode !== 'slide';
    if (may && s.mode !== 'glide') { go(s, 'glide'); ev.push('glide'); }
    if (s.mode === 'glide') {
      if (!may) go(s, 'free');
      else {
        s.glideLeft -= dt;
        m.vy = Math.max(m.vy, -SKY.glideFall);
        if (dir) m.vx = dir * Math.max(Math.abs(m.vx), SKY.glideSpeed);
      }
    }
  }

  moveX(s, m.vx * dt, w);
  const wall = s.wall as Body['wall'];
  const rising = m.vy;
  const r = moveY(s, m.vy * dt, w);
  resolveContacts(m, r.ground !== null && m.vy <= 0, r.ceiling);
  s.support = m.grounded && r.ground ? r.ground.id : '';
  if (m.grounded) {
    if (!wasGrounded) { ev.push('land'); }
    if (s.mode !== 'free') go(s, 'free');
    rest(s);
  }

  if (wall) {
    if (s.mode === 'dash') go(s, 'free');
    const toward = dir === wall.dir;
    if (!m.grounded && toward && has('wall')) {
      s.facing = wall.dir;
      if (ledge(s, w)) { ev.push('grab'); return ev; }
      const tall = wall.box.climb && wall.box.y1 > s.y - HALF.y + 1;
      if (tall && s.mode !== 'up' && !s.usedUp.includes(wall.dir) && rising > -9) {
        s.usedUp.push(wall.dir); go(s, 'up'); ev.push('wallUp');
      } else if (tall && s.mode !== 'up' && m.vy < 0) { if (s.mode !== 'slide') go(s, 'slide'); }
    }
    if (s.mode !== 'up') m.vx = 0;
  } else if (s.mode === 'up' || s.mode === 'slide') go(s, 'free');

  if (!m.grounded && has('wall') && !s.usedSide && s.lane === 0 && Math.abs(s.z - LANES[0]) < 0.5 && dir && Math.abs(m.vx) > 3
    && Math.sign(m.vx) === dir && (s.mode === 'free' || s.mode === 'glide') && w.panels.some((q) => s.x > q.x0 && s.x < q.x1 && s.y > q.y0 && s.y < q.y1)) {
    s.usedSide = true; s.facing = dir; go(s, 'side'); ev.push('wallSide');
  }
  return ev;
}
