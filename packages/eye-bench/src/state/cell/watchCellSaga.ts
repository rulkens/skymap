/**
 * watchCellSaga — once the GPU is up, the first time a view shows a baked cell file (the eye's
 * Cells row, by the link or the panel) fetches it and builds its renderer into
 * `resources.cells`, its labels' anchors and sight-line trees into the label host. A checkout
 * without the local-only file ends `missing`, which the page says; anything else that fails ends
 * `error` (the chromatin and neighbour loads fail only to a console warning). One watcher per file, never retried: a new bake is picked
 * up by a reload. Once built, a renderer waits for the Chromatin row to fetch the chromatin cube,
 * and for the Neighbours row to fetch its neighbour cells.
 */
import { all, call, getContext, put, select, take } from 'typed-redux-saga';
import type { CellAssetId } from '../../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellRenderer } from '../../../../../src/layers/retinalCells/chain/@types/CellRenderer';
import type { EyeBenchSagaContext } from '../../../@types/store/EyeBenchSagaContext';
import type { RootState } from '../../../@types/store/RootState';
import { buildCellLabelSet } from '../../anatomy/utils/buildCellLabelSet';
import { CELL_ASSETS } from '../../../../../src/layers/retinalCells/chain/data/cellAssets.constant';
import {
  NEIGHBOUR_PARTS,
  NEIGHBOURS_BAKE_SCRIPT,
  NEIGHBOURS_GLB_PATH,
} from '../../../../../src/layers/retinalCells/neighbours/data/neighbourParts.constants';
import { fetchCellGlb } from '../../../../../src/layers/retinalCells/chain/load/fetchCellGlb';
import { parseCellGlb } from '../../../../../src/layers/retinalCells/chain/load/parseCellGlb';
import { parseCellSynapses } from '../../../../../src/layers/retinalCells/chain/load/parseCellSynapses';
import { createCellRenderer } from '../../../../../src/layers/retinalCells/chain/render/createCellRenderer';
import {
  CHROMATIN_CUBE_BAKE_SCRIPT,
  CHROMATIN_CUBE_PATH,
} from '../../../../../src/layers/retinalCells/chromatin/data/chromatinCube.constants';
import { parseChromatinCube } from '../../../../../src/layers/retinalCells/chromatin/load/parseChromatinCube';
import { BENCH_RENDERER_OPTIONS } from '../../data/eyeBench.constants';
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
    const { path, parts, placement, synapsesPath } = CELL_ASSETS[id];
    const bytes = yield* call(fetchCellGlb, path);
    if (bytes === null) {
      yield* put(cellMissing(id));
      return;
    }
    if (!resources.gpu) throw new Error('eye bench: a cell loaded before the GPU');
    // The sidecar's synapse points; without it the parts that carry synapses stay plain.
    const sidecar = synapsesPath === undefined ? null : yield* call(fetchCellGlb, synapsesPath);
    const geometry = parseCellGlb(bytes, parts);
    const synapses = sidecar === null ? undefined : parseCellSynapses(sidecar);
    const renderer = createCellRenderer(
      resources.gpu.device,
      BENCH_RENDERER_OPTIONS,
      geometry,
      parts,
      placement,
      synapses,
    );
    resources.gpu.labels.setCell(id, buildCellLabelSet(geometry, id));
    resources.cells[id] = renderer;
    // Neighbours on from the start load before the chain counts as loaded, so a shot waits for them.
    const withNeighbours = yield* select(neighboursOn);
    if (withNeighbours) yield* call(addNeighbours, renderer);
    yield* put(cellLoaded(id));
    yield* all([
      call(fillWithChromatin, renderer),
      ...(withNeighbours ? [] : [call(addNeighbours, renderer)]),
    ]);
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
  try {
    const bytes = yield* call(fetchCellGlb, CHROMATIN_CUBE_PATH);
    if (bytes === null) {
      console.warn(
        `eye bench: no ${CHROMATIN_CUBE_PATH}; bake it with ${CHROMATIN_CUBE_BAKE_SCRIPT}`,
      );
      return;
    }
    renderer.setChromatin(parseChromatinCube(bytes));
  } catch (error) {
    // The cell drew fine, so its status stays `ready`; only the nucleus fill is absent.
    console.warn('eye bench: the chromatin cube did not load', error);
  }
}

const neighboursOn = (s: RootState): boolean => s.params.values.neighbours === true;

/** The first time Neighbours is on, fetches the chain's neighbour cells and hands them to `renderer`;
 * a checkout without the local-only file only says so in the console. */
function* addNeighbours(renderer: CellRenderer) {
  while (!(yield* select(neighboursOn))) yield* take(setParam);
  try {
    const bytes = yield* call(fetchCellGlb, NEIGHBOURS_GLB_PATH);
    if (bytes === null) {
      console.warn(`eye bench: no ${NEIGHBOURS_GLB_PATH}; bake it with ${NEIGHBOURS_BAKE_SCRIPT}`);
      return;
    }
    renderer.setNeighbours(parseCellGlb(bytes, NEIGHBOUR_PARTS), NEIGHBOUR_PARTS);
  } catch (error) {
    // The cell drew fine, so its status stays `ready`; only the neighbours are absent.
    console.warn('eye bench: the neighbour cells did not load', error);
  }
}

export function* watchCellSaga() {
  yield* take(loadSucceeded);
  yield* all((Object.keys(CELL_ASSETS) as CellAssetId[]).map((id) => call(watchCellAsset, id)));
}
