import { watchListSaga } from '../state/list/watchListSaga';
import { watchSaveSaga } from '../state/save/watchSaveSaga';
import { watchPickSaga } from '../state/selection/watchPickSaga';
import { watchSubjectSaga } from '../state/subject/watchSubjectSaga';
import { watchViewSaga } from '../state/view/watchViewSaga';
import { guardedSaga } from './guardedSaga';

export function* rootSaga() {
  const watchers = [watchSaveSaga, watchListSaga, watchSubjectSaga, watchPickSaga, watchViewSaga];
  for (const watcher of watchers) yield* guardedSaga(watcher);
}
