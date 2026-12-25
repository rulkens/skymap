import type { History } from '../../@types/history/History';

const PAST_KEPT = 100;

/**
 * `history` with `now` as its value. A push of the same `step` as the last replaces it, so a drag
 * of many values undoes at once.
 */
export function pushHistory<T>(history: History<T>, now: T, step: string): History<T> {
  const past =
    step === history.step ? history.past : [...history.past, history.now].slice(-PAST_KEPT);
  return { past, now, future: [], step };
}
