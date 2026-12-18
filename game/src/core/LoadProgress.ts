/**
 * Weighted loading progress built only from real work.
 *
 * Every task is registered up front with a weight: a file's weight is its
 * size in bytes, a CPU step (building the world, compiling the player) gets a
 * fixed weight in the same unit. Tasks report how much of themselves is done
 * (bytes received / bytes expected, or 0 → 1 for a step), so the overall
 * fraction is the share of all registered work actually finished.
 *
 * The fraction never goes backwards: a task's done share only grows, and a
 * failed task counts as finished (it was given up on and the game falls back).
 */
export type TaskState = 'pending' | 'running' | 'done' | 'failed';

export interface TaskInfo {
  id: string;
  group: string;
  weight: number;
  done: number; // 0..1
  state: TaskState;
}

export class LoadProgress {
  private tasks = new Map<string, TaskInfo>();
  private listeners = new Set<() => void>();

  add(id: string, group: string, weight: number): void {
    if (this.tasks.has(id)) return;
    this.tasks.set(id, { id, group, weight: Math.max(1, weight), done: 0, state: 'pending' });
    this.emit();
  }

  has(id: string): boolean {
    return this.tasks.has(id);
  }

  /** Report partial progress (0..1). Ignored once the task has finished. */
  update(id: string, fraction: number): void {
    const t = this.tasks.get(id);
    if (!t || t.state === 'done' || t.state === 'failed') return;
    const f = Math.min(1, Math.max(0, fraction));
    if (f > t.done || t.state === 'pending') {
      t.done = Math.max(t.done, f);
      t.state = 'running';
      this.emit();
    }
  }

  complete(id: string): void {
    this.finish(id, 'done');
  }

  /** Given up on (timeout, 404…): counts as finished, the game uses its fallback. */
  fail(id: string): void {
    this.finish(id, 'failed');
  }

  private finish(id: string, state: 'done' | 'failed'): void {
    const t = this.tasks.get(id);
    if (!t || t.state === 'done' || t.state === 'failed') return;
    t.done = 1;
    t.state = state;
    this.emit();
  }

  /** Finished share of all registered work, 0..1. */
  get fraction(): number {
    let total = 0;
    let done = 0;
    for (const t of this.tasks.values()) {
      total += t.weight;
      done += t.weight * t.done;
    }
    return total === 0 ? 0 : done / total;
  }

  get allFinished(): boolean {
    for (const t of this.tasks.values()) if (t.state !== 'done' && t.state !== 'failed') return false;
    return this.tasks.size > 0;
  }

  get failed(): TaskInfo[] {
    return [...this.tasks.values()].filter((t) => t.state === 'failed');
  }

  /** Per group: how many tasks are finished out of how many. */
  groupCounts(group: string): { finished: number; total: number } {
    let finished = 0;
    let total = 0;
    for (const t of this.tasks.values()) {
      if (t.group !== group) continue;
      total++;
      if (t.state === 'done' || t.state === 'failed') finished++;
    }
    return { finished, total };
  }

  /** First group (in registration order) that still has unfinished work. */
  get activeGroup(): string | null {
    for (const t of this.tasks.values()) if (t.state !== 'done' && t.state !== 'failed') return t.group;
    return null;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}
