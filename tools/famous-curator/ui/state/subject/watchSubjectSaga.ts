import { call, cancelled, getContext, put, takeLatest } from 'typed-redux-saga';
import type { TraceResources } from '../../../@types/trace/TraceResources';
import type { TraceSubject } from '../../../@types/trace/TraceSubject';
import { discForImage } from '../../trace/utils/discForImage';
import { docFromSubject } from '../../trace/utils/docFromSubject';
import { fetchOk } from '../../trace/utils/fetchOk';
import { loadTraceImages } from '../../trace/utils/loadTraceImages';
import { activeChanged, viewClosed } from '../list/listSlice';
import { galaxyLoaded, subjectCleared, subjectFailed } from './subjectSlice';

/** Loads the open galaxy, dropping the one before; both stay empty meanwhile, so none draws stale. */
function* loadSaga(action: ReturnType<typeof activeChanged | typeof viewClosed>) {
  const resources = yield* getContext<TraceResources>('resources');
  if (resources.images) URL.revokeObjectURL(resources.images.photoUrl);
  resources.images = null;
  yield* put(subjectCleared());
  if (!activeChanged.match(action) || !action.payload) return;
  let pixels: ReturnType<typeof loadTraceImages> | undefined;
  try {
    const response = yield* call(fetchOk, `/api/trace/subjects/${action.payload}`);
    const subject = (yield* call([response, 'json'])) as TraceSubject;
    if (subject.annotationError) {
      const why = subject.annotationError;
      throw new Error(`${subject.id}.json cannot be read, so nothing is saved over it: ${why}`);
    }
    pixels = loadTraceImages(subject);
    const images = yield* call(() => pixels!);
    resources.images = images;
    const { width, height } = images;
    const { disc, authoredWidth } = subject.photo;
    const recipeDisc = disc ? discForImage(disc, authoredWidth, width) : null;
    const traceCurves = subject.trace?.arms ?? [];
    yield* put(
      galaxyLoaded({
        subject,
        width,
        height,
        doc: docFromSubject(subject, width, recipeDisc, traceCurves),
        base: { traceCurves, tracedCentre: subject.trace?.centre ?? [], recipeDisc },
      }),
    );
  } catch (error) {
    yield* put(subjectFailed((error as Error).message));
  } finally {
    if (yield* cancelled()) {
      void pixels?.then((images) => URL.revokeObjectURL(images.photoUrl)).catch(() => {});
    }
  }
}

export function* watchSubjectSaga() {
  yield* takeLatest([activeChanged, viewClosed], loadSaga);
}
