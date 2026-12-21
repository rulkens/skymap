import vsCode from '../../shaders/occlusionMask/vertex.wesl?static';
import fsCode from '../../shaders/occlusionMask/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { OCCLUSION_COVERAGE_LAYOUT } from '../labels/occlusionCoverageGroup';

const VERTEX: ShaderSource = { label: 'occlusionMask.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'occlusionMask.fragment', code: fsCode };

export const OCCLUSION_MASK_EMPTY_LAYOUT = bindGroupLayoutSpec('occlusionMask-bgl', []);

export function occlusionMaskPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'occlusionMask-pipeline',
    layout: [OCCLUSION_MASK_EMPTY_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    // No blend (a 32-bit float target has none) and no depth: every texel is replaced.
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
