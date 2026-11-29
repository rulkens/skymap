/**
 * watchCellSaga — the first time the cell scene is shown (by the link or the Model choice), once
 * the GPU is up, fetches the baked cell and builds its renderer into `resources.cell`. A checkout
 * without the local-only file ends `missing`, which the page says; anything else that fails ends
 * `error`. Never retried: a new bake is picked up by a reload.
 */
import { call, getContext, put, select, take } from 'typed-redux-saga';
import type { EyeBenchSagaContext } from '../../../@types/store/EyeBenchSagaContext';
import type { RootState } from '../../../@types/store/RootState';
import { fetchCellGlb } from '../../cell/load/fetchCellGlb';
import { parseCellGlb } from '../../cell/load/parseCellGlb';
import { createCellRenderer } from '../../cell/render/createCellRenderer';
import { loadSucceeded } from '../load/loadSlice';
import { setParam } from '../params/paramsSlice';
import { cellFailed, cellLoaded, cellLoadStarted, cellMissing } from './cellSlice';

export function* watchCellSaga() {
  const resources = yield* getContext<EyeBenchSagaContext['resources']>('resources');
  yield* take(loadSucceeded);
  while ((yield* select((s: RootState) => s.params.values.scene)) !== 'cell') {
    yield* take(setParam);
  }
  yield* put(cellLoadStarted());
  try {
    const bytes = yield* call(fetchCellGlb);
    if (bytes === null) {
      yield* put(cellMissing());
      return;
    }
    if (!resources.gpu) throw new Error('eye bench: the cell loaded before the GPU');
    resources.cell = createCellRenderer(resources.gpu.device, parseCellGlb(bytes));
    yield* put(cellLoaded());
  } catch (error) {
    console.error(error);
    yield* put(cellFailed(error instanceof Error ? error.message : String(error)));
  }
}
