import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// The shader owns no group-0 bindings, but a pipeline layout's every group must be bound.
export const OCCLUSION_MASK_EMPTY_LAYOUT = bindGroupLayoutSpec('occlusionMask-bgl', []);
