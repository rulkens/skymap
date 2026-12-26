import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import SHADER from '../../../../../services/gpu/shaders/aurora/bandBake/flow.wesl?static';
import type { BandBakeEntryOptions } from '../../@types/BandBakeEntryOptions';
import { SEED_FLOW_LAYOUT } from '../layouts/flow/seedFlowLayout';
import { ADVECT_FLOW_LAYOUT } from '../layouts/flow/advectFlowLayout';
import { DIVERGENCE_OF_LAYOUT } from '../layouts/flow/divergenceOfLayout';
import { PROJECT_FLOW_LAYOUT } from '../layouts/flow/projectFlowLayout';
import { SPREAD_FLOW_LAYOUT } from '../layouts/flow/spreadFlowLayout';

const LAYOUTS = {
  seedFlow: SEED_FLOW_LAYOUT,
  advectFlow: ADVECT_FLOW_LAYOUT,
  divergenceOf: DIVERGENCE_OF_LAYOUT,
  projectFlow: PROJECT_FLOW_LAYOUT,
  spreadFlow: SPREAD_FLOW_LAYOUT,
};

/** A grid's flow: seeded, carried, made divergence-free, spread to the fine grid. */
export function bandFlowPipeline({
  entry,
}: BandBakeEntryOptions<keyof typeof LAYOUTS>): ComputePipelineSpec {
  return {
    label: `aurora-band-${entry}`,
    layout: [LAYOUTS[entry]],
    compute: { module: SHADER, entryPoint: entry },
  };
}
