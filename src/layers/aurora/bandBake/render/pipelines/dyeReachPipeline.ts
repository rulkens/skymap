import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/dyeReach.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { SEED_REACH_LAYOUT } from '../layouts/dyeReach/seedReachLayout';
import { FLOOD_REACH_LAYOUT } from '../layouts/dyeReach/floodReachLayout';
import { WRITE_STAGE_LAYOUT } from '../layouts/dyeReach/writeStageLayout';

const LAYOUTS = {
  seedReach: SEED_REACH_LAYOUT,
  floodReach: FLOOD_REACH_LAYOUT,
  writeStage: WRITE_STAGE_LAYOUT,
};

/** The footprint: how far the nearest dye is, then a stage written. */
export function dyeReachPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
