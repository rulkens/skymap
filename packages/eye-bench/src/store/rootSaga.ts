/** rootSaga — composes the bench's watcher sagas. */
import { all } from 'typed-redux-saga';
import { watchCellSaga } from '../state/cell/watchCellSaga';
import { watchFoldsSaga } from '../state/folds/watchFoldsSaga';
import { watchEnvironmentSaga } from '../state/load/watchEnvironmentSaga';
import { watchLoadSaga } from '../state/load/watchLoadSaga';
import { watchUrlSyncSaga } from '../state/url/watchUrlSyncSaga';

export function* mainSaga() {
  yield* all([
    watchLoadSaga(),
    watchEnvironmentSaga(),
    watchUrlSyncSaga(),
    watchFoldsSaga(),
    watchCellSaga(),
  ]);
}
