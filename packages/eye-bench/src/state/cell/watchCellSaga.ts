/**
 * watchCellSaga — once the GPU is up, the first time a view shows a baked cell file (the cell scene,
 * or the eye's Cells row, by the link or the panel) fetches it and builds its renderer into
 * `resources.cells`. A checkout without the local-only file ends `missing`, which the page says;
 * anything else that fails ends `error`. One watcher per file, never retried: a new bake is picked
 * up by a reload. Once built, a renderer waits for the Chromatin row to fetch the chromatin cube.
 */
import { all, call, getContext, put, select, take } from 'typed-redux-saga';
import type { CellAssetId } from '../../../@types/cell/CellAssetId';
import type { CellRenderer } from '../../../@types/cell/CellRenderer';
import type { EyeBenchSagaContext } from '../../../@types/store/EyeBenchSagaContext';
import type { RootState } from '../../../@types/store/RootState';
import { CELL_ASSETS } from '../../cell/data/cellAssets.constant';
import { fetchCellGlb } from '../../cell/load/fetchCellGlb';
import { parseCellGlb } from '../../cell/load/parseCellGlb';
import { createCellRenderer } from '../../cell/render/createCellRenderer';
import {
  CHROMATIN_CUBE_BAKE_SCRIPT,
  CHROMATIN_CUBE_PATH,
} from '../../chromatin/data/chromatinCube.constants';
import { parseChromatinCube } from '../../chromatin/load/parseChromatinCube';
import { shownCellAsset } from '../../params/utils/shownCellAsset';
import { loadSucceeded } from '../load/loadSlice';
import { flewTo, setParam } from '../params/paramsSlice';
import { cellFailed, cellLoaded, cellLoadStarted, cellMissing } from './cellSlice';

function* watchCellAsset(id: CellAssetId) {
  const resources = yield* getContext<EyeBenchSagaContext['resources']>('resources');
  const shown = (s: RootState) => shownCellAsset(s.params.values) === id;
  // A flight to the ganglion cell turns the Cells row on as it starts.
  while (!(yield* select(shown))) yield* take([setParam, flewTo]);
  yield* put(cellLoadStarted(id));
  try {
    const { path, parts, placement } = CELL_ASSETS[id];
    const bytes = yield* call(fetchCellGlb, path);
    if (bytes === null) {
      yield* put(cellMissing(id));
      return;
    }
    if (!resources.gpu) throw new Error('eye bench: a cell loaded before the GPU');
    const geometry = parseCellGlb(bytes, parts);
    const renderer = createCellRenderer(resources.gpu.device, geometry, parts, placement);
    resources.cells[id] = renderer;
    yield* put(cellLoaded(id));
    yield* call(fillWithChromatin, renderer);
  } catch (error) {
    console.error(error);
    yield* put(cellFailed({ id, error: error instanceof Error ? error.message : String(error) }));
  }
}

/** The first time Chromatin is on, fetches the chromatin cube and hands it to `renderer`; a
 * checkout without the local-only file only says so in the console (its nucleus shows empty). */
function* fillWithChromatin(renderer: CellRenderer) {
  while (!(yield* select((s: RootState) => s.params.values.chromatin === true))) {
    yield* take(setParam);
  }
  const bytes = yield* call(fetchCellGlb, CHROMATIN_CUBE_PATH);
  if (bytes === null) {
    console.warn(
      `eye bench: no ${CHROMATIN_CUBE_PATH}; bake it with ${CHROMATIN_CUBE_BAKE_SCRIPT}`,
    );
    return;
  }
  renderer.setChromatin(parseChromatinCube(bytes));
}

export function* watchCellSaga() {
  yield* take(loadSucceeded);
  yield* all((Object.keys(CELL_ASSETS) as CellAssetId[]).map((id) => call(watchCellAsset, id)));
}
