/** starAggregateUpsamplePipelines — the fullscreen additive upsample of the low-res aggregate haze, as data. */

import vsCode from '../../../../services/gpu/shaders/starAggregateUpsample/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/starAggregateUpsample/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../../../services/gpu/lib/blendStates';

const VERTEX: ShaderSource = { label: 'starAggregateUpsample.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'starAggregateUpsample.fragment', code: fsCode };

export const STAR_AGGREGATE_UPSAMPLE_LAYOUT = bindGroupLayoutSpec('starAggregateUpsample-bgl', [
  { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
]);

export function starAggregateUpsamplePipeline(hdrFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'starAggregateUpsample-pipeline',
    layout: [STAR_AGGREGATE_UPSAMPLE_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Additive blend for BOTH colour and alpha — matches the aggregate
      // stream's blend byte-for-byte. Module header explains why it is
      // load-bearing.
      targets: [{ format: hdrFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
