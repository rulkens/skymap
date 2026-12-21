/**
 * blackHoleLensingPipelines — the lens pass's pipeline as data.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import vsCode from '../../../../services/gpu/shaders/bodies/blackHoleLensing/vertex.wesl?static';
import fsCode from '../../../../services/gpu/shaders/bodies/blackHoleLensing/fragment.wesl?static';
import { PREMULTIPLIED_OVER_BLEND } from '../../../../services/gpu/lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'blackHoleLensing.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'blackHoleLensing.fragment', code: fsCode };

export const BLACK_HOLE_LENSING_LAYOUT = bindGroupLayoutSpec('black-hole-lensing-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  {
    // r32float is not sampler-filterable by default; 'unfilterable-float' matches the
    // fragment's textureLoad-only access.
    binding: 1,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'unfilterable-float' },
  },
  {
    binding: 2,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
  { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
]);

export function blackHoleLensingPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'black-hole-lensing-pipeline',
    layout: [BLACK_HOLE_LENSING_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
    // NO depthStencil: the hdr target has no depth attachment.
  };
}
