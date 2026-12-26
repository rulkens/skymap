import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/pressure.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { SMOOTH_PRESSURE_LAYOUT } from '../layouts/pressure/smoothPressureLayout';
import { RESTRICT_RESIDUAL_LAYOUT } from '../layouts/pressure/restrictResidualLayout';
import { PROLONG_CORRECTION_LAYOUT } from '../layouts/pressure/prolongCorrectionLayout';

const LAYOUTS = {
  smoothPressure: SMOOTH_PRESSURE_LAYOUT,
  restrictResidual: RESTRICT_RESIDUAL_LAYOUT,
  prolongCorrection: PROLONG_CORRECTION_LAYOUT,
};

/** The multigrid pressure solve's three passes. */
export function bandPressurePipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
