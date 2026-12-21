import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { BAND_PRESSURE_LAYOUTS } from '../layouts/bandPressureLayouts';

/** The multigrid pressure solve's three passes. */
export function bandPressurePipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof BAND_PRESSURE_LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [BAND_PRESSURE_LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
