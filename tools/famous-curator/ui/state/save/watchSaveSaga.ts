import {
  actionChannel,
  call,
  delay,
  fork,
  put,
  race,
  select,
  take,
  takeEvery,
} from 'typed-redux-saga';
import type { TraceRootState } from '../../../@types/trace/TraceRootState';
import { annotationFromDoc } from '../../trace/utils/annotationFromDoc';
import { throwUnlessOk } from '../../utils/throwUnlessOk';
import { statusOfDoc } from '../../trace/utils/statusOfDoc';
import { reloadRequested, statusChanged, viewClosed } from '../list/listSlice';
import {
  flushRequested,
  retryRequested,
  saveFailed,
  saveQueued,
  saveWritten,
  writeRequested,
} from './saveSlice';

const DELAY_MS = 400;

/** Waits for the owner's next change to the document; a load is not one. */
function* nextEdit() {
  let { revision } = yield* select((s: TraceRootState) => s.document);
  for (;;) {
    yield* take('*');
    const { document, subject } = yield* select((s: TraceRootState) => s);
    const now = document.revision;
    // A key pressed while the galaxy loads edits nothing that could be saved.
    // True, so a race can tell an edit from its other arms.
    if (now !== revision && now !== 0 && subject.subject) return true;
    revision = now;
  }
}

/** The write the document now asks for. Read at the change: the galaxy may be gone later. */
function* pendingWrite() {
  const { document, subject, list } = yield* select((s: TraceRootState) => s);
  const open = subject.subject!;
  const doc = document.history.now;
  const { recipeDisc } = document.base;
  const status = statusOfDoc(doc);
  // Only on a change, so the list does not render with every edit.
  if (list.subjects.some((s) => s.id === open.id && s.status !== status)) {
    yield* put(statusChanged({ id: open.id, status }));
  }
  const annotation = annotationFromDoc(doc, open, recipeDisc, subject.width, subject.height);
  if (annotation === undefined) return null;
  yield* put(saveQueued());
  return { id: open.id, annotation };
}

/** Writes shortly after each change, or at once on a flush. */
function* delaySaga() {
  for (;;) {
    yield* call(nextEdit);
    let write = yield* call(pendingWrite);
    for (;;) {
      const { edited, dropped } = yield* race({
        edited: call(nextEdit),
        due: delay(DELAY_MS),
        flushed: take([flushRequested, viewClosed]),
        dropped: take(reloadRequested),
      });
      if (dropped) write = null;
      if (!edited) break;
      write = (yield* call(pendingWrite)) ?? write;
    }
    if (write) yield* put(writeRequested(write));
  }
}

/** One write after another, so an older one never lands last. */
function* writeSaga() {
  const writes = yield* actionChannel(writeRequested);
  for (;;) {
    const { payload } = (yield* take(writes)) as ReturnType<typeof writeRequested>;
    const { id, annotation, force } = payload;
    const url = `/api/trace/annotation/${id}`;
    const body = annotation && JSON.stringify(annotation);
    const known = yield* select((s: TraceRootState) => s.save.hashes[id]);
    let conflict = false;
    try {
      const response = yield* call(fetch, url, {
        method: body ? 'PUT' : 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-Annotation-Base': force ? '*' : (known ?? 'none'),
        },
        body,
        // Lets a write outlive the page; browsers refuse it for bodies over 64 KiB.
        keepalive: (body?.length ?? 0) < 60_000,
      });
      conflict = response.status === 409;
      yield* call(throwUnlessOk, response, url);
      const { hash } = (yield* call([response, 'json'])) as { hash: string };
      yield* put(saveWritten({ id, hash }));
    } catch (error) {
      yield* put(saveFailed({ id, annotation, conflict, message: (error as Error).message }));
    }
  }
}

function* retrySaga() {
  const failed = yield* select((s: TraceRootState) => s.save.failed);
  if (!failed) return;
  const { id, annotation, conflict } = failed;
  yield* put(writeRequested({ id, annotation, force: conflict }));
}

export function* watchSaveSaga() {
  yield* takeEvery(retryRequested, retrySaga);
  yield* fork(writeSaga);
  yield* fork(delaySaga);
}
