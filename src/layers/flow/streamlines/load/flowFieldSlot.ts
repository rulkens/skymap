/**
 * flowFieldSlot — factory for the CF4++ velocity flow field's asset slot.
 * Lazy / default-off; the 'ready' transition
 * (`slotReady`) IS "uploaded to the renderer", since this commit returns
 * only after `uploadFlowField` does.
 */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import { flowFieldFetcher } from './flowFieldFetcher';
import type { AssetSlot } from '../../../../../packages/shared/src/@types/loading/AssetSlot';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import type { FlowFieldRenderer } from '../@types/FlowFieldRenderer';
import type { FlowSim } from '../@types/FlowSim';
import { clearFlowField } from '../utils/clearFlowField';
import { uploadFlowField } from '../utils/uploadFlowField';

export function createFlowFieldSlot(
  renderer: FlowFieldRenderer,
  sim: FlowSim,
): AssetSlot<ScalarCube, void> {
  const slot = createAssetSlot({
    name: 'flow',
    fetch: flowFieldFetcher,
    commit: async (cube) => {
      uploadFlowField(renderer, sim, cube);
    },
    onRelease: () => clearFlowField(renderer),
  });
  slot.subscribe((s) => {
    if (s.kind === 'ready') {
      console.log(`[engine] flow: ${s.value.dims.join('x')} velocity cube loaded`);
    }
  });
  return slot;
}
