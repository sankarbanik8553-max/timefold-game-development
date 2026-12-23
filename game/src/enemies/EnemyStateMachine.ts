import type { EnemyStateId } from './EnemyConfig';

/**
 * Allowed transitions. Anything not listed is a bug and is refused, so the AI can't
 * skip its telegraph (e.g. patrol → attack) or come back from 'defeated'.
 * 'stagger' and 'defeated' are reachable from every living state (taking a hit).
 */
const NEXT: Record<EnemyStateId, readonly EnemyStateId[]> = {
  idle: ['patrol', 'detect'],
  patrol: ['idle', 'detect'],
  detect: ['chase', 'patrol'],
  chase: ['prepareAttack', 'patrol', 'idle'],
  prepareAttack: ['attack'],
  attack: ['recover'],
  recover: ['chase', 'patrol'],
  stagger: ['chase', 'patrol'],
  defeated: [],
};

export class EnemyStateMachine {
  private _state: EnemyStateId = 'idle';
  /** Seconds spent in the current state. */
  elapsed = 0;

  get state(): EnemyStateId {
    return this._state;
  }

  static canGo(from: EnemyStateId, to: EnemyStateId): boolean {
    if (from === 'defeated') return false;
    if (to === 'stagger' || to === 'defeated') return true;
    return NEXT[from].includes(to);
  }

  /** Change state; returns false (and stays) if the transition is not allowed. */
  go(to: EnemyStateId): boolean {
    if (to === this._state && to !== 'stagger') return true;
    if (!EnemyStateMachine.canGo(this._state, to)) return false;
    this._state = to;
    this.elapsed = 0;
    return true;
  }

  tick(dt: number): void {
    this.elapsed += dt;
  }

  reset(): void {
    this._state = 'idle';
    this.elapsed = 0;
  }
}
