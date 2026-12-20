/**
 * additiveUpsamplePipelines — the upsample blit's pipeline as data. The blend
 * is additive on colour AND alpha because the offscreen holds a per-fragment
 * sum; any other blend breaks the equivalence with drawing straight into HDR.
 */

import vsCode from '../shaders/additiveUpsample/vertex.wesl?static';
import fsCode from '../shaders/additiveUpsample/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../lib/blendStates';

const VERTEX: ShaderSource = { label: 'additiveUpsample.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'additiveUpsample.fragment', code: fsCode };

export const ADDITIVE_UPSAMPLE_LAYOUT = bindGroupLayoutSpec('additiveUpsample-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
]);

export function additiveUpsamplePipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'additiveUpsample-pipeline',
    layout: [ADDITIVE_UPSAMPLE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
