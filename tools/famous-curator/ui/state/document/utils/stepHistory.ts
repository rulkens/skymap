import { original, type Draft } from '@reduxjs/toolkit';
import type { undoHistory } from '../../../../../../src/utils/history/undoHistory';
import type { TraceDoc } from '../../../../@types/trace/TraceDoc';
import type { TraceState } from '../../../../@types/trace/TraceState';

/** One step back or forward through the undo history, which is itself a change to save. */
export function stepHistory(
  draft: Draft<TraceState>,
  move: typeof undoHistory<TraceDoc>,
): TraceState | void {
  const state = original(draft)!;
  const history = move(state.history);
  if (history === state.history) return;
  return { ...state, history, stroke: null, revision: state.revision + 1 };
}
