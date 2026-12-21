import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { DYE_REACH_LAYOUTS } from '../layouts/dyeReachLayouts';

/** The footprint: how far the nearest dye is, then a stage written. */
export function dyeReachPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof DYE_REACH_LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [DYE_REACH_LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
