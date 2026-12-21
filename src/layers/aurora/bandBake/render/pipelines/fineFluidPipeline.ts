import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { FINE_FLUID_LAYOUTS } from '../layouts/fineFluidLayouts';

/** The fine fluid: its seeds, a MacCormack step of velocity, dye and points, a kept stage. */
export function fineFluidPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof FINE_FLUID_LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [FINE_FLUID_LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
