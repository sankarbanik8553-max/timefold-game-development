/** Minimal typed event bus used to decouple systems from the UI. */
export interface GameEvents {
  timeShift: { era: 'present' | 'past' };
  timeShiftBlocked: { reason: string };
  checkpoint: { id: string };
  objective: { text: string };
  toast: { text: string; tone?: 'info' | 'success' | 'warn' };
  puzzleSolved: { id: string };
  levelComplete: { level: number };
  playerRespawn: Record<string, never>;
}

type Handler<T> = (payload: T) => void;

export class EventBus {
  private handlers = new Map<keyof GameEvents, Set<Handler<unknown>>>();

  on<K extends keyof GameEvents>(type: K, fn: Handler<GameEvents[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(fn as Handler<unknown>);
    return () => set!.delete(fn as Handler<unknown>);
  }

  emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]): void {
    this.handlers.get(type)?.forEach((fn) => fn(payload));
  }

  clear(): void {
    this.handlers.clear();
  }
}
