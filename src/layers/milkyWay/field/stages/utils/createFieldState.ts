import { createAssetSlot } from '../../../../../../packages/shared/src/services/loading/AssetSlot';
import type { GalaxyIsmMap } from '../../../../../@types/galaxy/GalaxyIsmMap';
import type { FieldState } from '../@types/FieldState';
import type { GalaxyIsmMapGridRadius } from '../../ismMap/@types/GalaxyIsmMapGridRadius';
import type { IsmMapFluidRequest } from '../../ismMap/render/@types/IsmMapFluidRequest';
import { runIsmMapFluid } from '../../ismMap/render/jobs/runIsmMapFluid';
import type { IsmMapRenderer } from '../../ismMap/@types/IsmMapRenderer';
import { readbackIsmMap } from '../../ismMap/render/jobs/readbackIsmMap';

/**
 * The field's app facts, empty. The ISM copy is an asset slot used as a plain holder: nothing
 * demands it, the planner loads it when a rebuild lands and releases it when its grid moves. A
 * copy that finds the field off or the load superseded exits as an abort, never a retry.
 */
export function createFieldState(ism: IsmMapRenderer, requestRender: () => void): FieldState {
  return {
    committed: null,
    ledger: { keys: new Map(), tokens: new Map() },
    active: false,
    bake: { running: false, failed: false, abort: null },
    ismMap: createAssetSlot<null, IsmMapFluidRequest>({
      name: 'galaxy:ismMap',
      fetch: (request, signal) => runIsmMapFluid(ism, request, signal),
      // The landing is the map the field samples, and a still scene would never draw it.
      commit: async () => requestRender(),
      retry: () => 'give-up',
    }),
    grain: { contrast: null, running: false, abort: null },
    ismCopy: createAssetSlot<GalaxyIsmMap, GalaxyIsmMapGridRadius>({
      name: 'galaxy:ismMapCopy',
      fetch: async (grid, signal) => {
        const map = await readbackIsmMap(ism, grid, signal);
        if (map === null)
          throw Object.assign(new Error('ISM copy dropped'), { name: 'AbortError' });
        return map;
      },
      // The landing is what `invMeanNorm` is computed from, which the shader reads.
      commit: async () => requestRender(),
      retry: () => 'give-up',
    }),
    youngMean: null,
  };
}
