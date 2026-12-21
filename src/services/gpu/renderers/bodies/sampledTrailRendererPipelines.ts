import vsCode from '../../shaders/bodies/sampledTrail/vertex.wesl?static';
import fsCode from '../../shaders/bodies/sampledTrail/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { ADDITIVE_BLEND } from '../../lib/blendStates';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

/** One vertex record: posHi (3 floats) then posLo (3 floats). */
export const TRAIL_VERTEX_STRIDE = 24;

/** Size of `TrailUniforms` (`sampledTrail/io.wesl`). */
export const TRAIL_UNIFORM_BYTES = 144;

/** The two attributes of one endpoint record; `firstLocation` is 0 for the
 *  segment's `a` end and 2 for its `b` end (see `sampledTrail/io.wesl`). */
export function endpointAttributes(firstLocation: number): GPUVertexAttribute[] {
  return [
    { shaderLocation: firstLocation, offset: 0, format: 'float32x3' },
    { shaderLocation: firstLocation + 1, offset: 12, format: 'float32x3' },
  ];
}

const VERTEX: ShaderSource = { label: 'sampledTrail.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'sampledTrail.fragment', code: fsCode };

export const SAMPLED_TRAIL_LAYOUT = bindGroupLayoutSpec('sampled-trail-bgl', [
  bufferEntry(0, GPUShaderStage.FRAGMENT, 'uniform'),
  { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
  {
    binding: 2,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: TRAIL_UNIFORM_BYTES },
  },
]);

export function sampledTrailPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'sampled-trail-pipeline',
    layout: [SAMPLED_TRAIL_LAYOUT],
    vertex: {
      module: VERTEX,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: TRAIL_VERTEX_STRIDE,
          stepMode: 'instance',
          attributes: endpointAttributes(0),
        },
        {
          arrayStride: TRAIL_VERTEX_STRIDE,
          stepMode: 'instance',
          attributes: endpointAttributes(2),
        },
      ],
    },
    // No depthStencil: the hdr target has no depth attachment.
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
  };
}
