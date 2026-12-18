/**
 * Reusable ordered-activation puzzle (spec §14: ancient switches, echo-based
 * clues, multi-stage puzzles).
 *
 * The player must activate a set of switches in a fixed order. The order is
 * never guessed: levels show it through Echo Sight clues. A wrong switch resets
 * progress with clear feedback; once solved the puzzle stays solved.
 */
export type SequenceOutcome = 'progress' | 'wrong' | 'solved' | 'already-lit' | 'already-solved' | 'unknown';

export class SequencePuzzle {
  private progress = 0;
  solved = false;
  mistakes = 0;

  constructor(readonly id: string, readonly order: readonly string[]) {
    if (order.length === 0) throw new Error(`SequencePuzzle ${id}: empty order`);
    if (new Set(order).size !== order.length) throw new Error(`SequencePuzzle ${id}: duplicate switch in order`);
  }

  /** Switch ids lit so far (in activation order). */
  get lit(): string[] {
    return this.solved ? [...this.order] : this.order.slice(0, this.progress);
  }

  isLit(switchId: string): boolean {
    return this.lit.includes(switchId);
  }

  activate(switchId: string): SequenceOutcome {
    if (this.solved) return 'already-solved';
    const idx = this.order.indexOf(switchId);
    if (idx < 0) return 'unknown';
    if (idx < this.progress) return 'already-lit';
    if (idx !== this.progress) {
      this.progress = 0;
      this.mistakes++;
      return 'wrong';
    }
    this.progress++;
    if (this.progress === this.order.length) {
      this.solved = true;
      return 'solved';
    }
    return 'progress';
  }

  reset(): void {
    if (!this.solved) this.progress = 0;
  }

  /** Restore a saved state (e.g. resuming at a checkpoint after solving). */
  restore(solved: boolean): void {
    this.solved = solved;
    this.progress = solved ? this.order.length : 0;
  }
}
