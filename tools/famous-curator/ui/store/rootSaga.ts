import { all } from 'typed-redux-saga';
import { watchListSaga } from '../state/list/watchListSaga';
import { watchSaveSaga } from '../state/save/watchSaveSaga';
import { watchPickSaga } from '../state/selection/watchPickSaga';
import { watchSubjectSaga } from '../state/subject/watchSubjectSaga';
import { watchViewSaga } from '../state/view/watchViewSaga';

export function* rootSaga() {
  yield* all([
    watchSaveSaga(),
    watchListSaga(),
    watchSubjectSaga(),
    watchPickSaga(),
    watchViewSaga(),
  ]);
}
