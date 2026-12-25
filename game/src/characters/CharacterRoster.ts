import { stageNumber } from '../config/levels';
import { CHARACTERS, CHARACTER_ORDER, DEFAULT_CHARACTER, SWITCH_RULES, type CharacterId } from '../config/characters';

export type SwitchResult =
  | { ok: true; free: boolean }
  | { ok: false; reason: string };

/**
 * Character switching rules (spec §8), engine-independent:
 *  1. Maximum three switches per level.
 *  2. Switching only at checkpoints.
 *  3. Only unlocked characters can be selected.
 *  4. Puzzle progress is preserved (the roster never touches level state).
 *  7. Aaron is always the fallback: returning to Aaron at a checkpoint is
 *     always allowed and never uses one of the three switches, so a player can
 *     never be stranded with a character who cannot solve the mandatory route.
 */
export class CharacterRoster {
  active: CharacterId = DEFAULT_CHARACTER;
  switchesUsed = 0;
  readonly unlocked: Set<CharacterId>;

  constructor(unlocked: Iterable<CharacterId>, readonly maxSwitches: number = SWITCH_RULES.maxSwitchesPerLevel) {
    this.unlocked = new Set(unlocked);
    this.unlocked.add(DEFAULT_CHARACTER);
  }

  get switchesLeft(): number {
    return Math.max(0, this.maxSwitches - this.switchesUsed);
  }

  isUnlocked(id: CharacterId): boolean {
    return this.unlocked.has(id);
  }

  /** Unlocked characters in display order. */
  get available(): CharacterId[] {
    return CHARACTER_ORDER.filter((c) => this.unlocked.has(c));
  }

  canSwitch(to: CharacterId, atCheckpoint: boolean): SwitchResult {
    if (to === this.active) return { ok: false, reason: `${CHARACTERS[to].name} is already active.` };
    if (!this.unlocked.has(to)) {
      const c = CHARACTERS[to];
      return { ok: false, reason: `${c.name} joins at Level ${stageNumber(c.unlockLevel)} (${c.unlockRegion}).` };
    }
    if (SWITCH_RULES.checkpointOnly && !atCheckpoint) return { ok: false, reason: 'Switch characters at a checkpoint waystone.' };
    if (to === DEFAULT_CHARACTER) return { ok: true, free: true };
    if (this.switchesLeft <= 0) {
      return { ok: false, reason: `No switches left in this level (${this.maxSwitches}/${this.maxSwitches} used). You can always return to Aaron.` };
    }
    return { ok: true, free: false };
  }

  switchTo(to: CharacterId, atCheckpoint: boolean): SwitchResult {
    const r = this.canSwitch(to, atCheckpoint);
    if (!r.ok) return r;
    if (!r.free) this.switchesUsed++;
    this.active = to;
    return r;
  }

  /** Recruit a character (permanently, or for a preview session — the caller decides what to save). */
  recruit(id: CharacterId): boolean {
    if (this.unlocked.has(id)) return false;
    this.unlocked.add(id);
    return true;
  }

  /** New level (or New Game): Aaron leads and the switch budget refills. */
  startLevel(): void {
    this.active = DEFAULT_CHARACTER;
    this.switchesUsed = 0;
  }

  /** Repair an impossible state (e.g. a save that names a locked character). */
  ensureValid(): void {
    if (!this.unlocked.has(this.active)) this.active = DEFAULT_CHARACTER;
    this.switchesUsed = Math.min(Math.max(0, Math.floor(this.switchesUsed)), this.maxSwitches);
  }
}

/**
 * Recruitment placement check (spec §7, §8): a character may only be recruited
 * in the level the story assigns (Aerin L3, Kael L6, Nyra L10). Development
 * preview levels have no level number and may only lend characters.
 */
export function recruitmentProblem(stage: number | undefined, id: CharacterId, preview: boolean): string | null {
  const c = CHARACTERS[id];
  if (id === DEFAULT_CHARACTER) return 'Aaron is never recruited — he is available from the start.';
  if (stage === undefined) return preview ? null : `${c.name}: recruitment outside a numbered level must be marked preview.`;
  if (preview) return `${c.name}: preview recruitment is only allowed in unnumbered preview levels.`;
  if (c.unlockLevel !== stage) return `${c.name} must be recruited at stage ${c.unlockLevel}, not stage ${stage}.`;
  return null;
}
