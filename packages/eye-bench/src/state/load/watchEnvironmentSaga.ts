/**
 * watchEnvironmentSaga — loads the environment a changed light choice names into
 * `resources.environment`, on demand and only the latest choice; the frame loop hands it to the
 * renderer, which uploads it and frees the one before. The link's first choice is loaded by
 * watchLoadSaga, so the shot hook's `ready` waits for it.
 */
import { call, getContext, put, select, takeLatest } from 'typed-redux-saga';
import type { EyeBenchSagaContext } from '../../../@types/store/EyeBenchSagaContext';
import type { RootState } from '../../../@types/store/RootState';
import { loadBenchEnvironment } from '../../render/loadBenchEnvironment';
import { setParam } from '../params/paramsSlice';
import { loadFailed } from './loadSlice';

export function* watchEnvironmentSaga() {
  const resources = yield* getContext<EyeBenchSagaContext['resources']>('resources');
  yield* takeLatest(
    (action: unknown) => setParam.match(action) && action.payload.id === 'environment',
    function* () {
      // The stored value, not the action's: the slice refuses a value that is no option.
      const choice = yield* select((s: RootState) => s.params.values.environment);
      try {
        resources.environment = yield* call(loadBenchEnvironment, String(choice));
      } catch (error) {
        console.error(error);
        resources.environment = null;
        yield* put(loadFailed(error instanceof Error ? error.message : String(error)));
      }
    },
  );
}
