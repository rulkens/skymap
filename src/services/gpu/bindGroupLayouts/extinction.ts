import { bindGroupLayoutOf } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutOf';
import VERTEX from '../shaders/starCatalog/vertex.wesl?static';
import FRAGMENT from '../shaders/starCatalog/fragment.wesl?static';

// Pipelines whose shaders read it at a different stage share this one layout (a group is valid
// only where the entries are equal), so every entry is visible to both stages.
const STAGES = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;

/**
 * The dust's extinction group: the τ row (binding 0) and the law's kRgb (binding 1). It sits at
 * `@group(3)` of the survey stars, `@group(1)` of the seeded stars and of the extincted upsample;
 * the layout is taken from the survey's declaration.
 */
export const EXTINCTION_LAYOUT = bindGroupLayoutOf([VERTEX, FRAGMENT], 3, {
  extinctionRow: { visibility: STAGES },
  extinctionKRgb: { visibility: STAGES },
});
