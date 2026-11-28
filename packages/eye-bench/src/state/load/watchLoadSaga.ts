/**
 * watchLoadSaga — on the Viewport's mount, builds the GPU side (device, the eye slot's renderer)
 * into `resources.gpu`, and the link's environment into `resources.environment`, and reports the outcome. The frame loop starts drawing the moment
 * `resources.gpu` is set; `loadSucceeded` only tells the readout and the shot hook.
 */
import { all, call, getContext, put, select, take } from 'typed-redux-saga';
import type { EyeBenchSagaContext } from '../../../@types/store/EyeBenchSagaContext';
import type { RootState } from '../../../@types/store/RootState';
import { loadBenchEnvironment } from '../../render/loadBenchEnvironment';
import { loadDataManifest } from '../../../../shared/src/services/loading/dataManifest';
import { loadEyeBenchGpu } from '../../render/loadEyeBenchGpu';
import { loadFailed, loadStarted, loadSucceeded } from './loadSlice';
import { viewportMounted } from './viewportMounted';

export function* watchLoadSaga() {
  yield* take(viewportMounted);
  yield* put(loadStarted());
  const resources = yield* getContext<EyeBenchSagaContext['resources']>('resources');
  try {
    if (!resources.canvas) throw new Error('eye bench: the viewport mounted without a canvas');
    // Hashed file names resolve through it, before any eye URL is built.
    yield* call(loadDataManifest);
    const choice = yield* select((s: RootState) => s.params.values.environment);
    const loaded = yield* all({
      gpu: call(loadEyeBenchGpu, resources.canvas),
      environment: call(loadBenchEnvironment, String(choice)),
    });
    resources.environment = loaded.environment;
    resources.gpu = loaded.gpu;
    yield* put(loadSucceeded());
  } catch (error) {
    console.error(error);
    yield* put(loadFailed(error instanceof Error ? error.message : String(error)));
  }
}
