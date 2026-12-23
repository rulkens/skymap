import type { TraceAction } from '../../../@types/trace/TraceAction';
import type { TraceDoc } from '../../../@types/trace/TraceDoc';
import type { TraceState } from '../../../@types/trace/TraceState';
import { pushHistory } from '../../../../../src/utils/history/pushHistory';
import { redoHistory } from '../../../../../src/utils/history/redoHistory';
import { startHistory } from '../../../../../src/utils/history/startHistory';
import { undoHistory } from '../../../../../src/utils/history/undoHistory';

export const EMPTY_TRACE_STATE: TraceState = {
  history: startHistory<TraceDoc>({ alignment: { rotationDeg: 0, scale: 1 }, drawnDisc: null }),
  stroke: null,
  revision: 0,
};

export function traceReducer(state: TraceState, action: TraceAction): TraceState {
  const { history, revision } = state;
  switch (action.type) {
    case 'load':
      return { ...EMPTY_TRACE_STATE, history: startHistory(action.doc) };
    case 'edit': {
      const doc = action.edit(history.now);
      if (doc === history.now) return state;
      return {
        // An edit outside a stroke is its own undo step: no other shares its name.
        history: pushHistory(history, doc, action.stroke ?? `#${revision}`),
        stroke: action.stroke ?? null,
        revision: revision + 1,
      };
    }
    case 'endStroke':
      return { ...state, history: { ...history, step: null }, stroke: null };
    case 'undo':
    case 'redo': {
      const next = action.type === 'undo' ? undoHistory(history) : redoHistory(history);
      return next === history ? state : { history: next, stroke: null, revision: revision + 1 };
    }
  }
}
