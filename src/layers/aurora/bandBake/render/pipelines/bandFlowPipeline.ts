import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { BAND_FLOW_LAYOUTS } from '../layouts/bandFlowLayouts';

/** A grid's flow: seeded, carried, made divergence-free, spread to the fine grid. */
export function bandFlowPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof BAND_FLOW_LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [BAND_FLOW_LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
