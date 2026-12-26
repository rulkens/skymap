import { put, select, takeEvery } from 'typed-redux-saga';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { curvesJoined, parentSet, redone, undone } from '../document/documentSlice';
import { selectCentre } from '../document/selectCentre';
import { selectCurves } from '../document/selectCurves';
import { curvePicked, selectionChanged } from './selectionSlice';

function* pickSaga({ payload: index }: ReturnType<typeof curvePicked>) {
  const { curve: from, pending } = yield* select((s: TraceRootState) => s.selection);
  if (!pending || from === null || from === index) {
    yield* put(selectionChanged({ curve: index, node: null, ellipse: null, pending: null }));
    return;
  }
  yield* put(
    pending === 'join'
      ? curvesJoined({ held: from, hit: index })
      : parentSet({ curve: from, parent: index }),
  );
  // Joining removes `index`, so a later curve moves down one.
  const curve = pending === 'join' && index < from ? from - 1 : from;
  yield* put(selectionChanged({ pending: null, curve }));
}

/** A step through history can take away what is selected, and what a pick was waiting on. */
function* reselectSaga() {
  const state = yield* select((s: TraceRootState) => s);
  const { curve, node, ellipse } = state.selection;
  const held = curve === null ? undefined : selectCurves(state)[curve];
  yield* put(
    selectionChanged({
      pending: null,
      curve: held ? curve : null,
      node: held && node !== null && held.nodes[node] ? node : null,
      ellipse: ellipse !== null && selectCentre(state)[ellipse] ? ellipse : null,
    }),
  );
}

export function* watchPickSaga() {
  yield* takeEvery([undone, redone], reselectSaga);
  yield* takeEvery(curvePicked, pickSaga);
}
