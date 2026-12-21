import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../../shaders/occlusionMask/vertex.wesl?static';
import FRAGMENT from '../../shaders/occlusionMask/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { OCCLUSION_COVERAGE_LAYOUT } from '../labels/occlusionCoverageGroup';

export const OCCLUSION_MASK_EMPTY_LAYOUT = bindGroupLayoutSpec('occlusionMask-bgl', []);

export const occlusionMaskPipeline = specFamily(
  (targetFormat: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'occlusionMask-pipeline',
      layout: [OCCLUSION_MASK_EMPTY_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
      vertex: { module: VERTEX, entryPoint: 'vs' },
      // No blend (a 32-bit float target has none) and no depth: every texel is replaced.
      fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
      primitive: { topology: 'triangle-list' },
    };
  },
);
