import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { BAND_DISTANCE_LAYOUTS } from '../layouts/bandDistanceLayouts';

/** A stage of the distance field, from the line points. */
export function bandDistancePipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof BAND_DISTANCE_LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [BAND_DISTANCE_LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
