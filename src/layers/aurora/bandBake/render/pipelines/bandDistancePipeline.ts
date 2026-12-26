import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/distance.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { SEED_NEAREST_LAYOUT } from '../layouts/distance/seedNearestLayout';
import { FLOOD_NEAREST_LAYOUT } from '../layouts/distance/floodNearestLayout';
import { MEASURE_LINES_LAYOUT } from '../layouts/distance/measureLinesLayout';

const LAYOUTS = {
  seedNearest: SEED_NEAREST_LAYOUT,
  floodNearest: FLOOD_NEAREST_LAYOUT,
  measureLines: MEASURE_LINES_LAYOUT,
};

/** A stage of the distance field, from the line points. */
export function bandDistancePipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
