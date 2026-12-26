import type { History } from '../../@types/history/History';

export function redoHistory<T>(history: History<T>): History<T> {
  const { past, now, future } = history;
  if (future.length === 0) return history;
  return { past: [...past, now], now: future[0]!, future: future.slice(1), step: null };
}
