import { call, put, race, select, take, takeEvery, takeLatest } from 'typed-redux-saga';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import type { TraceSubjectEntry } from '../../../@types/trace/TraceSubjectEntry';
import { fetchOk } from '../../trace/utils/fetchOk';
import { flushRequested, saveFailed, saveWritten } from '../save/saveSlice';
import {
  activeChanged,
  galaxyRequested,
  listFailed,
  leaveRequested,
  listLoaded,
  reloadRequested,
  stepRequested,
  viewClosed,
  viewOpened,
} from './listSlice';

const KEY = 'curator.trace.galaxy';

function* loadListSaga() {
  // Coming back from the crop view lands on the galaxy that was open.
  const first = /^#trace\/([\w-]+)/.exec(location.hash)?.[1] ?? localStorage.getItem(KEY);
  if (first) yield* put(activeChanged(first));
  let subjects: TraceSubjectEntry[];
  try {
    const response = yield* call(fetchOk, '/api/trace/subjects');
    ({ subjects } = (yield* call([response, 'json'])) as { subjects: TraceSubjectEntry[] });
  } catch (error) {
    yield* put(listFailed((error as Error).message));
    return;
  }
  yield* put(listLoaded(subjects));
  const active = yield* select((s: TraceRootState) => s.list.activeId);
  if (!active && subjects[0]) yield* put(activeChanged(subjects[0].id));
}

/** Writes what is waiting. False after a failed write: that work lives only in this view. */
function* settle() {
  yield* put(flushRequested());
  for (;;) {
    const { waiting, outstanding, failed } = yield* select((s: TraceRootState) => s.save);
    if (!waiting && outstanding === 0) return !failed;
    yield* take([saveWritten, saveFailed]);
  }
}

function* openSaga(action: ReturnType<typeof galaxyRequested | typeof stepRequested>) {
  let id: string | undefined;
  if (galaxyRequested.match(action)) id = action.payload;
  else {
    const { subjects, activeId } = yield* select((s: TraceRootState) => s.list);
    const at = subjects.findIndex((s) => s.id === activeId);
    id = subjects[(at + action.payload + subjects.length) % subjects.length]?.id;
  }
  const open = yield* select((s: TraceRootState) => s.list.activeId);
  if (id === undefined || id === open) return;
  // The write lands before the next read, so coming straight back shows it.
  if (yield* call(settle)) yield* put(activeChanged(id));
}

function* leaveSaga({ payload }: ReturnType<typeof leaveRequested>) {
  if (yield* call(settle)) location.hash = payload;
}

function* reloadSaga() {
  const open = yield* select((s: TraceRootState) => s.list.activeId);
  yield* put(activeChanged(open));
}

function* addressSaga({ payload }: ReturnType<typeof activeChanged>) {
  if (!payload) return;
  history.replaceState(null, '', `#trace/${payload}`);
  localStorage.setItem(KEY, payload);
}

export function* watchListSaga() {
  yield* takeLatest(activeChanged, addressSaga);
  yield* takeEvery(reloadRequested, reloadSaga);
  yield* takeLatest([galaxyRequested, stepRequested], openSaga);
  yield* takeLatest(leaveRequested, leaveSaga);
  yield* takeLatest(viewOpened, function* () {
    yield* race({ loaded: call(loadListSaga), closed: take(viewClosed) });
  });
}
