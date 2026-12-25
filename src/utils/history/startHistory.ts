import type { History } from '../../@types/history/History';

export function startHistory<T>(now: T): History<T> {
  return { past: [], now, future: [], step: null };
}
