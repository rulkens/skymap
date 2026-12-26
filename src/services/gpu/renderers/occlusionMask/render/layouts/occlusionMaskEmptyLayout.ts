import type { NamedBindGroupLayout } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/NamedBindGroupLayout';
import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';

// The shader owns no group-0 bindings, so `bindGroupLayoutOf` has no group to read (it rejects a group the shader lacks, which catches a typo'd number); a pipeline layout's every group must still be bound.
export const OCCLUSION_MASK_EMPTY_LAYOUT: NamedBindGroupLayout<{}> = {
  ...bindGroupLayoutSpec('occlusionMask-bgl', []),
  vars: {},
  order: [],
};
