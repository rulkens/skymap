import type { History } from '../../@types/history/History';

export function undoHistory<T>(history: History<T>): History<T> {
  const { past, now, future } = history;
  if (past.length === 0) return history;
  return {
    past: past.slice(0, -1),
    now: past[past.length - 1]!,
    future: [now, ...future],
    step: null,
  };
}
