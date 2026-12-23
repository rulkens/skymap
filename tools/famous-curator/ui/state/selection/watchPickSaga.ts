import { put, select, takeEvery } from 'typed-redux-saga';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { curvesJoined, parentSet } from '../document/documentSlice';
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

export function* watchPickSaga() {
  yield* takeEvery(curvePicked, pickSaga);
}
