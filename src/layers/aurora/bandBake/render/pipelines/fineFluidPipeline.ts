import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/fineFluid.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { SEED_DYE_LAYOUT } from '../layouts/fineFluid/seedDyeLayout';
import { SEED_SHEAR_LAYOUT } from '../layouts/fineFluid/seedShearLayout';
import { CARRIER_OF_LAYOUT } from '../layouts/fineFluid/carrierOfLayout';
import { CARRY_VELOCITY_LAYOUT } from '../layouts/fineFluid/carryVelocityLayout';
import { RETURN_VELOCITY_LAYOUT } from '../layouts/fineFluid/returnVelocityLayout';
import { CORRECT_VELOCITY_LAYOUT } from '../layouts/fineFluid/correctVelocityLayout';
import { CARRY_DYE_LAYOUT } from '../layouts/fineFluid/carryDyeLayout';
import { RETURN_DYE_LAYOUT } from '../layouts/fineFluid/returnDyeLayout';
import { CORRECT_DYE_LAYOUT } from '../layouts/fineFluid/correctDyeLayout';
import { ADVECT_POINTS_LAYOUT } from '../layouts/fineFluid/advectPointsLayout';
import { KEEP_STAGE_LAYOUT } from '../layouts/fineFluid/keepStageLayout';

const LAYOUTS = {
  seedDye: SEED_DYE_LAYOUT,
  seedShear: SEED_SHEAR_LAYOUT,
  carrierOf: CARRIER_OF_LAYOUT,
  carryVelocity: CARRY_VELOCITY_LAYOUT,
  returnVelocity: RETURN_VELOCITY_LAYOUT,
  correctVelocity: CORRECT_VELOCITY_LAYOUT,
  carryDye: CARRY_DYE_LAYOUT,
  returnDye: RETURN_DYE_LAYOUT,
  correctDye: CORRECT_DYE_LAYOUT,
  advectPoints: ADVECT_POINTS_LAYOUT,
  keepStage: KEEP_STAGE_LAYOUT,
};

/** The fine fluid: its seeds, a MacCormack step of velocity, dye and points, a kept stage. */
export function fineFluidPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
