import VERTEX from '../../../../shaders/occlusionMask/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/occlusionMask/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TargetFormatOptions } from '../../../../../../@types/rendering/TargetFormatOptions';
import { OCCLUSION_COVERAGE_LAYOUT } from '../../../labels/occlusionCoverageGroup';
import { OCCLUSION_MASK_EMPTY_LAYOUT } from '../layouts/occlusionMaskEmptyLayout';

export function occlusionMaskPipeline(opts: TargetFormatOptions): RenderPipelineSpec {
  return {
    label: 'occlusionMask-pipeline',
    layout: [OCCLUSION_MASK_EMPTY_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    // No blend (a 32-bit float target has none) and no depth: every texel is replaced.
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: opts.targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
